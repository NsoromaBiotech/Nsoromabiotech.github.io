import json
import uuid
from datetime import timedelta
from unittest.mock import patch

from django.conf import settings
from django.core import mail
from django.test import TestCase, override_settings
from django.utils import timezone

from .models import Delivery, Enquiry, Subscriber
from .services import deliver_pending, token_for

ORIGIN = "https://nsoromabiotech.github.io"


@override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend", MAIL_INLINE_DELIVERY=True,
                   PUBLIC_SITE_URL=ORIGIN, API_ALLOWED_ORIGINS=[ORIGIN], API_IP_LIMIT=50, API_EMAIL_LIMIT=10,
                   DEFAULT_FROM_EMAIL="Nsoroma Biotech <justiceoheneamofa@gmail.com>", NOTIFY_EMAIL="justiceoheneamofa@gmail.com")
class MailingTests(TestCase):
    def request(self, path, data, key=None, origin=ORIGIN):
        return self.client.post(path, json.dumps(data), content_type="application/json", HTTP_ORIGIN=origin, HTTP_IDEMPOTENCY_KEY=str(key or uuid.uuid4()))

    def enquiry(self, **changes):
        return {"kind": "quote", "name": "Test Researcher", "email": "researcher@example.org", "organisation": "Example laboratory",
                "interests": ["bioinformatics"], "message": "Please discuss a reproducible research analysis with our laboratory team.", "consent": True, **changes}

    def interest(self, **changes):
        return {"name": "Test Researcher", "email": "researcher@example.org", "interests": ["genoflow"], "consent": True, **changes}

    def test_enquiry_saves_and_sends_two_branded_messages(self):
        response = self.request("/api/enquiries/", self.enquiry())
        self.assertEqual(response.status_code, 202)
        self.assertEqual(response.json()["email_status"], "sent")
        self.assertEqual(Enquiry.objects.count(), 1)
        self.assertEqual(len(mail.outbox), 2)
        self.assertTrue(all(m.from_email.startswith("Nsoroma Biotech") for m in mail.outbox))
        owner = next(m for m in mail.outbox if m.to == [settings.NOTIFY_EMAIL])
        self.assertEqual(owner.reply_to, ["researcher@example.org"])
        self.assertIn("Example laboratory", owner.body)
        self.assertTrue(all(m.alternatives for m in mail.outbox))

    def test_all_request_types_notify_owner(self):
        future = timezone.now() + timedelta(days=3)
        for kind in ("quote", "chat", "meeting", "general"):
            data = self.enquiry(kind=kind)
            if kind == "meeting":
                data.update(preferred_date=future.date().isoformat(), preferred_time="14:00", timezone="Africa/Accra")
            self.assertEqual(self.request("/api/enquiries/", data).status_code, 202)
        self.assertEqual(Enquiry.objects.count(), 4)
        self.assertEqual(len(mail.outbox), 8)
        receipt = next(m for m in mail.outbox if "meeting request, not a confirmed appointment" in m.body)
        self.assertIn("meeting details separately", receipt.body)

    def test_missing_meeting_time_is_rejected(self):
        r = self.request("/api/enquiries/", self.enquiry(kind="meeting"))
        self.assertEqual(r.status_code, 400)
        self.assertIn("preferred_time", r.json()["fields"])
        self.assertFalse(Enquiry.objects.exists())

    def test_past_meeting_is_rejected(self):
        yesterday = (timezone.now() - timedelta(days=1)).date().isoformat()
        r = self.request("/api/enquiries/", self.enquiry(kind="meeting", preferred_date=yesterday, preferred_time="10:00", timezone="Africa/Accra"))
        self.assertEqual(r.status_code, 400)

    def test_invalid_timezone_is_rejected(self):
        self.assertEqual(self.request("/api/enquiries/", self.enquiry(timezone="Invalid/Zone")).status_code, 400)

    def test_consent_is_required(self):
        self.assertEqual(self.request("/api/enquiries/", self.enquiry(consent=False)).status_code, 400)
        self.assertEqual(self.request("/api/interests/", self.interest(consent=False)).status_code, 400)
        self.assertFalse(Delivery.objects.exists())

    def test_invalid_email_and_header_injection_are_rejected(self):
        self.assertEqual(self.request("/api/enquiries/", self.enquiry(email="person@example.org\r\nBcc:another@example.org")).status_code, 400)
        self.assertEqual(self.request("/api/enquiries/", self.enquiry(name="Person\nInjected")).status_code, 400)

    def test_honeypot_does_not_send(self):
        self.assertEqual(self.request("/api/enquiries/", self.enquiry(_gotcha="bot")).status_code, 202)
        self.assertEqual(self.request("/api/interests/", self.interest(_gotcha="bot")).status_code, 202)
        self.assertFalse(Enquiry.objects.exists())
        self.assertFalse(Subscriber.objects.exists())
        self.assertFalse(Delivery.objects.exists())

    def test_retry_does_not_duplicate_enquiry_or_emails(self):
        key = uuid.uuid4()
        first = self.request("/api/enquiries/", self.enquiry(), key)
        second = self.request("/api/enquiries/", self.enquiry(), key)
        self.assertEqual(first.json()["reference"], second.json()["reference"])
        self.assertEqual(Enquiry.objects.count(), 1)
        self.assertEqual(len(mail.outbox), 2)

    def test_idempotency_key_cannot_be_reused_for_another_email(self):
        key = uuid.uuid4()
        self.request("/api/enquiries/", self.enquiry(), key)
        self.assertEqual(self.request("/api/enquiries/", self.enquiry(email="other@example.org"), key).status_code, 409)

    def test_wrong_origin_is_rejected(self):
        self.assertEqual(self.request("/api/enquiries/", self.enquiry(), origin="https://untrusted.example").status_code, 403)
        self.assertEqual(self.request("/api/interests/", self.interest(), origin="").status_code, 403)
        self.assertFalse(Delivery.objects.exists())

    def test_allowed_cors_preflight(self):
        response = self.client.options("/api/enquiries/", HTTP_ORIGIN=ORIGIN)
        self.assertEqual(response.status_code, 204)
        self.assertEqual(response.headers["Access-Control-Allow-Origin"], ORIGIN)
        self.assertNotIn("Access-Control-Allow-Credentials", response.headers)

    def test_smtp_failure_keeps_request_and_jobs_for_retry(self):
        with patch("mailing.services.EmailMultiAlternatives.send", side_effect=OSError("simulated outage")):
            response = self.request("/api/enquiries/", self.enquiry())
        self.assertEqual(response.status_code, 202)
        self.assertEqual(response.json()["email_status"], "queued")
        self.assertEqual(Enquiry.objects.count(), 1)
        self.assertEqual(Delivery.objects.filter(status="pending").count(), 2)
        self.assertTrue(all(d.last_error == "OSError" for d in Delivery.objects.all()))
        Delivery.objects.update(next_attempt=timezone.now())
        self.assertEqual(deliver_pending(), 2)
        self.assertEqual(Delivery.objects.filter(status="sent").count(), 2)
        self.assertEqual(deliver_pending(), 0)

    @override_settings(MAIL_MAX_ATTEMPTS=1)
    def test_exhausted_mail_attempts_are_visible(self):
        with patch("mailing.services.EmailMultiAlternatives.send", side_effect=OSError()):
            self.request("/api/enquiries/", self.enquiry())
        self.assertEqual(Delivery.objects.filter(status="failed").count(), 2)

    def test_registration_sends_welcome_and_owner_notification(self):
        response = self.request("/api/interests/", self.interest())
        self.assertEqual(response.status_code, 202)
        self.assertEqual(Subscriber.objects.get().status, "pending")
        self.assertEqual(len(mail.outbox), 2)
        welcome = next(m for m in mail.outbox if m.to == ["researcher@example.org"])
        self.assertIn("Welcome to Nsoroma", welcome.subject)
        self.assertIn("#confirm=", welcome.body)
        self.assertIn("#unsubscribe=", welcome.body)
        self.assertIn("does not create a product account", welcome.body)

    def test_repeated_registration_does_not_resend_or_overwrite(self):
        self.request("/api/interests/", self.interest())
        self.request("/api/interests/", self.interest(email="RESEARCHER@example.org", name="Another name"))
        self.assertEqual(Subscriber.objects.count(), 1)
        self.assertEqual(Subscriber.objects.get().name, "Test Researcher")
        self.assertEqual(len(mail.outbox), 2)

    def test_confirmation_is_explicit_and_idempotent(self):
        self.request("/api/interests/", self.interest())
        subscriber = Subscriber.objects.get()
        token = token_for(subscriber, "confirm")
        self.assertEqual(self.client.get("/api/interests/confirm/", {"token": token}, HTTP_ORIGIN=ORIGIN).status_code, 405)
        self.assertEqual(self.request("/api/interests/confirm/", {"token": token}).status_code, 200)
        self.assertEqual(self.request("/api/interests/confirm/", {"token": token}).status_code, 200)
        subscriber.refresh_from_db()
        self.assertEqual(subscriber.status, "confirmed")
        self.assertEqual(len(mail.outbox), 2)

    def test_invalid_or_wrong_purpose_tokens_are_rejected(self):
        subscriber = Subscriber.objects.create(email="user@example.org", name="User")
        self.assertEqual(self.request("/api/interests/confirm/", {"token": "invalid"}).status_code, 400)
        self.assertEqual(self.request("/api/interests/confirm/", {"token": token_for(subscriber, "unsubscribe")}).status_code, 400)
        self.assertEqual(self.request("/api/interests/confirm/", {"token": None}).status_code, 400)
        self.assertEqual(self.request("/api/interests/unsubscribe/", {"token": {"unexpected": "object"}}).status_code, 400)

    def test_unsubscribe_and_fresh_registration_rotate_links(self):
        self.request("/api/interests/", self.interest())
        subscriber = Subscriber.objects.get()
        old = token_for(subscriber, "unsubscribe")
        self.assertEqual(self.request("/api/interests/unsubscribe/", {"token": old}).status_code, 200)
        subscriber.refresh_from_db()
        self.assertEqual(subscriber.status, "unsubscribed")
        self.request("/api/interests/", self.interest())
        self.assertEqual(self.request("/api/interests/unsubscribe/", {"token": old}).status_code, 400)
        self.assertEqual(len(mail.outbox), 4)

    @override_settings(API_EMAIL_LIMIT=1)
    def test_email_rate_limit(self):
        self.assertEqual(self.request("/api/enquiries/", self.enquiry()).status_code, 202)
        self.assertEqual(self.request("/api/enquiries/", self.enquiry()).status_code, 429)
        self.assertEqual(Enquiry.objects.count(), 1)

    @override_settings(TRUST_PROXY=True, API_IP_LIMIT=1)
    def test_spoofed_real_ip_does_not_bypass_proxy_rate_limit(self):
        for index, expected in enumerate((202, 429)):
            response = self.client.post("/api/enquiries/", json.dumps(self.enquiry(email=f"person{index}@example.org")),
                content_type="application/json", HTTP_ORIGIN=ORIGIN, HTTP_IDEMPOTENCY_KEY=str(uuid.uuid4()),
                HTTP_X_FORWARDED_FOR="192.0.2.20", HTTP_X_REAL_IP=f"198.51.100.{index}")
            self.assertEqual(response.status_code, expected)

    @override_settings(TRUST_PROXY=False, API_IP_LIMIT=1)
    def test_forwarded_ip_is_ignored_without_a_trusted_proxy(self):
        for index, expected in enumerate((202, 429)):
            response = self.client.post("/api/enquiries/", json.dumps(self.enquiry(email=f"person{index}@example.org")),
                content_type="application/json", HTTP_ORIGIN=ORIGIN, HTTP_IDEMPOTENCY_KEY=str(uuid.uuid4()),
                HTTP_X_FORWARDED_FOR=f"198.51.100.{index}")
            self.assertEqual(response.status_code, expected)

    def test_html_message_content_is_escaped(self):
        self.request("/api/enquiries/", self.enquiry(message='<script>alert("example")</script> Please review this enquiry.'))
        owner = mail.outbox[0]
        self.assertNotIn("<script>", owner.alternatives[0].content)
        self.assertIn("&lt;script&gt;", owner.alternatives[0].content)

    def test_json_and_submission_key_are_required(self):
        self.assertEqual(self.client.post("/api/enquiries/", self.enquiry(), HTTP_ORIGIN=ORIGIN).status_code, 400)
        self.assertEqual(self.client.post("/api/enquiries/", json.dumps(self.enquiry()), content_type="application/json", HTTP_ORIGIN=ORIGIN).status_code, 400)

    def test_health_does_not_expose_configuration_secrets(self):
        response = self.client.get("/api/health/")
        self.assertEqual(response.status_code, 200)
        self.assertNotIn("password", response.content.decode().lower())
        self.assertNotIn(settings.SECRET_KEY, response.content.decode())
