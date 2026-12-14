import hashlib
import hmac
import logging
import ipaddress
from datetime import timedelta
from urllib.parse import urlencode

from django.conf import settings
from django.core import signing
from django.core.mail import EmailMultiAlternatives
from django.db.models import F
from django.template.loader import render_to_string
from django.utils import timezone

from .forms import INTERESTS
from .models import Delivery, RateBucket

logger = logging.getLogger("mailing")
LABELS = dict(INTERESTS)


def consume_limit(request, email, category):
    hour = int(timezone.now().timestamp()) // 3600
    address = request.META.get("REMOTE_ADDR", "unknown")
    if settings.TRUST_PROXY:
        forwarded = request.META.get("HTTP_X_REAL_IP") or request.META.get("HTTP_X_FORWARDED_FOR", "").split(",")[-1].strip()
        try:
            address = str(ipaddress.ip_address(forwarded))
        except ValueError:
            pass
    identities = [("ip", address, settings.API_IP_LIMIT), ("email", email, settings.API_EMAIL_LIMIT)]
    for kind, identity, limit in identities:
        raw = f"{category}:{kind}:{identity}:{hour}".encode()
        key = hmac.new(settings.SECRET_KEY.encode(), raw, hashlib.sha256).hexdigest()
        bucket, _ = RateBucket.objects.get_or_create(key=key, defaults={"expires_at": timezone.now() + timedelta(hours=2)})
        if not RateBucket.objects.filter(pk=bucket.pk, count__lt=limit).update(count=F("count") + 1):
            return False
    return True


def token_for(subscriber, purpose):
    return signing.dumps({"id": str(subscriber.pk), "nonce": str(subscriber.nonce), "purpose": purpose}, salt="nsoroma-interest-v1", compress=True)


def subscriber_link(subscriber, purpose):
    return settings.PUBLIC_SITE_URL + "/signup.html#" + urlencode({purpose: token_for(subscriber, purpose)})


def queue_email(key, recipient, subject, title, paragraphs, *, details=None, button=None, reply_to="", footer_link=None):
    context = {"title": title, "paragraphs": paragraphs, "details": details or [], "button": button, "footer_link": footer_link,
               "site_url": settings.PUBLIC_SITE_URL, "contact_email": settings.NOTIFY_EMAIL}
    return Delivery.objects.get_or_create(event_key=key, defaults={
        "recipient": recipient, "subject": subject, "reply_to": reply_to,
        "text_body": render_to_string("mailing/email.txt", context),
        "html_body": render_to_string("mailing/email.html", context),
    })[0]


def queue_enquiry(enquiry):
    reference = str(enquiry.pk).split("-")[0].upper()
    label = enquiry.get_kind_display()
    details = [("Reference", reference), ("Request", label), ("Name", enquiry.name), ("Email", enquiry.email),
               ("Organisation", enquiry.organisation or "Not specified"), ("Interests", ", ".join(LABELS.get(i, i) for i in enquiry.interests) or "Not specified"),
               ("Timeline", enquiry.timeline or "Not specified"), ("Engagement", enquiry.engagement or "Not specified")]
    if enquiry.preferred_date and enquiry.preferred_time:
        details.append(("Preferred meeting", f"{enquiry.preferred_date.isoformat()} at {enquiry.preferred_time.strftime('%H:%M')} ({enquiry.timezone})"))
    owner = queue_email(f"enquiry:{enquiry.pk}:owner", settings.NOTIFY_EMAIL, f"[Nsoroma] {label} · {reference}",
                       "A new request is ready to review", [enquiry.message], details=details, reply_to=enquiry.email)
    receipt_details = [("Reference", reference), ("Request", label)]
    if enquiry.preferred_date and enquiry.preferred_time:
        receipt_details.append(details[-1])
    text = ["Thank you for getting in touch with Nsoroma Biotech. We have received your request and will review it before replying."]
    if enquiry.kind in {"meeting", "chat"}:
        text.append("This is a meeting request, not a confirmed appointment. We will confirm availability and send the meeting details separately.")
    if enquiry.kind == "quote":
        text.append("We will review your requirements and may contact you for more detail before preparing a quote. No project work or charges begin with this enquiry.")
    receipt = queue_email(f"enquiry:{enquiry.pk}:receipt", enquiry.email, f"We received your request · {reference} | Nsoroma Biotech",
                         "Thank you for reaching out", text, details=receipt_details,
                         button=("Explore our work", settings.PUBLIC_SITE_URL + "/services.html"))
    return [owner.pk, receipt.pk]


def queue_welcome(subscriber):
    cycle = f"{subscriber.pk}:{subscriber.nonce}"
    welcome = queue_email(f"interest:{cycle}:welcome", subscriber.email, "Welcome to Nsoroma Biotech",
                         "Thank you for your interest in Nsoroma", [
                             "You have registered your interest in our scientific technology, platforms or training. We are glad to have you here.",
                             "Please confirm your email so we know your registration came from you. This registration does not create a product account or book a training place.",
                         ], details=[("Your interests", ", ".join(LABELS.get(i, i) for i in subscriber.interests) or "General updates")],
                         button=("Confirm my email", subscriber_link(subscriber, "confirm")),
                         footer_link=("Manage or remove this registration", subscriber_link(subscriber, "unsubscribe")))
    owner = queue_email(f"interest:{cycle}:owner", settings.NOTIFY_EMAIL, "[Nsoroma] New interest registration", "Someone would like to hear from Nsoroma", ["The email address has not yet been confirmed. The welcome email contains a confirmation link."],
                        details=[("Name", subscriber.name), ("Email", subscriber.email), ("Interests", ", ".join(LABELS.get(i, i) for i in subscriber.interests) or "General updates")], reply_to=subscriber.email)
    return [welcome.pk, owner.pk]


def deliver_pending(ids=None, limit=20):
    now = timezone.now()
    Delivery.objects.filter(status="sending", locked_at__lt=now - timedelta(minutes=5)).update(status="pending")
    jobs = Delivery.objects.filter(status="pending", next_attempt__lte=now)
    if ids is not None:
        jobs = jobs.filter(pk__in=ids)
    sent = 0
    for job in list(jobs[:limit]):
        if not Delivery.objects.filter(pk=job.pk, status="pending").update(status="sending", locked_at=now, attempts=F("attempts") + 1):
            continue
        job.refresh_from_db()
        try:
            message = EmailMultiAlternatives(job.subject, job.text_body, settings.DEFAULT_FROM_EMAIL, [job.recipient],
                                            reply_to=[job.reply_to] if job.reply_to else None,
                                            headers={"Message-ID": f"<nsoroma-{job.pk}@gmail.com>"})
            message.attach_alternative(job.html_body, "text/html")
            if message.send(fail_silently=False) != 1:
                raise RuntimeError("Mail backend did not accept the message")
        except Exception as error:
            # Error class and SMTP code are enough for diagnostics; credentials and message bodies stay out of logs.
            safe_error = type(error).__name__ + (f" ({error.smtp_code})" if hasattr(error, "smtp_code") else "")
            Delivery.objects.filter(pk=job.pk).update(status="failed" if job.attempts >= settings.MAIL_MAX_ATTEMPTS else "pending",
                last_error=safe_error, next_attempt=timezone.now() + timedelta(seconds=min(3600, 30 * 2 ** (job.attempts - 1))), locked_at=None)
            logger.warning("Mail %s will require retry: %s", job.pk, safe_error)
        else:
            Delivery.objects.filter(pk=job.pk).update(status="sent", sent_at=timezone.now(), locked_at=None, last_error="")
            sent += 1
    return sent


def maybe_deliver(ids):
    if settings.MAIL_INLINE_DELIVERY:
        deliver_pending(ids=ids, limit=len(ids))
    return "sent" if not Delivery.objects.filter(pk__in=ids).exclude(status="sent").exists() else "queued"
