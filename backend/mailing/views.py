import json
import uuid

from django.conf import settings
from django.core import signing
from django.db import IntegrityError, transaction
from django.http import JsonResponse
from django.utils import timezone
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_GET, require_POST

from .forms import BaseContactForm, EnquiryForm
from .models import Delivery, Enquiry, Subscriber
from .services import consume_limit, maybe_deliver, queue_enquiry, queue_welcome


def body(request):
    if request.content_type != "application/json":
        raise ValueError("Please submit the form as JSON.")
    if len(request.body) > 16384:
        raise ValueError("The submitted message is too long.")
    data = json.loads(request.body)
    if not isinstance(data, dict):
        raise ValueError("Invalid form submission.")
    return data


def invalid(form):
    return JsonResponse({"error": "Please check the highlighted details.", "fields": {key: list(errors) for key, errors in form.errors.items()}}, status=400)


@require_GET
def health(request):
    return JsonResponse({"status": "ok", "service": "Nsoroma Biotech forms", "email_backend": "smtp" if settings.EMAIL_BACKEND.endswith("smtp.EmailBackend") else "development"})


@csrf_exempt
@require_POST
def enquiry(request):
    try:
        data = body(request)
        key = uuid.UUID(request.headers.get("Idempotency-Key", ""))
    except (ValueError, json.JSONDecodeError, UnicodeDecodeError):
        return JsonResponse({"error": "Please refresh the page and submit the form again."}, status=400)
    if data.get("_gotcha"):
        return JsonResponse({"message": "Your request has been received."}, status=202)
    form = EnquiryForm(data)
    if not form.is_valid():
        return invalid(form)
    cleaned = form.cleaned_data.copy()
    cleaned.pop("consent")
    existing = Enquiry.objects.filter(submission_key=key).first()
    if existing:
        if existing.email != cleaned["email"]:
            return JsonResponse({"error": "Please refresh the form and try again."}, status=409)
        ids = list(Delivery.objects.filter(event_key__startswith=f"enquiry:{existing.pk}:").values_list("pk", flat=True))
        return JsonResponse({"message": "Your request has been received.", "reference": str(existing.pk).split("-")[0].upper(), "email_status": maybe_deliver(ids)}, status=202)
    if not consume_limit(request, cleaned["email"], "enquiry"):
        return JsonResponse({"error": "You have sent several requests recently. Please try again later or email us directly."}, status=429)
    try:
        with transaction.atomic():
            record = Enquiry.objects.create(submission_key=key, **cleaned)
            ids = queue_enquiry(record)
    except IntegrityError:
        return JsonResponse({"error": "Your request is being processed. Please try again in a moment."}, status=409)
    delivery = maybe_deliver(ids)
    return JsonResponse({"message": "Your request has been received.", "reference": str(record.pk).split("-")[0].upper(), "email_status": delivery}, status=202)


@csrf_exempt
@require_POST
def register_interest(request):
    try:
        data = body(request)
    except (ValueError, json.JSONDecodeError, UnicodeDecodeError):
        return JsonResponse({"error": "Please check the form and try again."}, status=400)
    if data.get("_gotcha"):
        return JsonResponse({"message": "Thank you for your interest."}, status=202)
    form = BaseContactForm(data)
    if not form.is_valid():
        return invalid(form)
    if not consume_limit(request, form.cleaned_data["email"], "interest"):
        return JsonResponse({"error": "Please wait before requesting another welcome email."}, status=429)
    with transaction.atomic():
        subscriber, created = Subscriber.objects.get_or_create(email=form.cleaned_data["email"], defaults={"name": form.cleaned_data["name"], "interests": form.cleaned_data["interests"]})
        if subscriber.status == "unsubscribed":
            subscriber.name = form.cleaned_data["name"]
            subscriber.interests = form.cleaned_data["interests"]
            subscriber.status = "pending"
            subscriber.nonce = uuid.uuid4()
            subscriber.consent_at = timezone.now()
            subscriber.unsubscribed_at = None
            subscriber.confirmed_at = None
            subscriber.save()
            created = True
        ids = queue_welcome(subscriber) if created else []
    return JsonResponse({"message": "Thank you for registering your interest. If this is a new registration, a welcome email will follow.", "email_status": maybe_deliver(ids) if ids else "unchanged"}, status=202)


def resolve_subscriber(request, purpose):
    data = body(request)
    token = data.get("token")
    if not isinstance(token, str) or not token or len(token) > 2000:
        raise ValueError("Invalid link")
    payload = signing.loads(token, salt="nsoroma-interest-v1", max_age=86400 * 7 if purpose == "confirm" else None)
    if payload.get("purpose") != purpose:
        raise ValueError("Invalid link")
    return Subscriber.objects.get(pk=payload["id"], nonce=payload["nonce"])


@csrf_exempt
@require_POST
def confirm_interest(request):
    try:
        subscriber = resolve_subscriber(request, "confirm")
    except (ValueError, TypeError, KeyError, signing.BadSignature, Subscriber.DoesNotExist):
        return JsonResponse({"error": "This confirmation link is invalid or expired. Please contact us if you need help."}, status=400)
    if subscriber.status == "unsubscribed":
        return JsonResponse({"error": "This registration has been removed. Please register again if you would like to hear from us."}, status=400)
    if subscriber.status != "confirmed":
        subscriber.status, subscriber.confirmed_at = "confirmed", timezone.now()
        subscriber.save(update_fields=["status", "confirmed_at"])
    return JsonResponse({"message": "Your email is confirmed. Thank you for your interest in Nsoroma Biotech."})


@csrf_exempt
@require_POST
def unsubscribe(request):
    try:
        subscriber = resolve_subscriber(request, "unsubscribe")
    except (ValueError, TypeError, KeyError, signing.BadSignature, Subscriber.DoesNotExist):
        return JsonResponse({"error": "This link is invalid. Please email us to remove your registration."}, status=400)
    subscriber.status, subscriber.unsubscribed_at = "unsubscribed", timezone.now()
    subscriber.save(update_fields=["status", "unsubscribed_at"])
    return JsonResponse({"message": "Your interest registration has been removed. You will not receive platform or training updates from this list."})
