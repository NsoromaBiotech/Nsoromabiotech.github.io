import uuid
from django.db import models
from django.utils import timezone as django_timezone


class Enquiry(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    submission_key = models.UUIDField(unique=True)
    kind = models.CharField(max_length=12, choices=[("quote", "Quote request"), ("chat", "Discovery chat"), ("meeting", "Meeting request"), ("general", "General enquiry")])
    name = models.CharField(max_length=120)
    email = models.EmailField()
    organisation = models.CharField(max_length=180, blank=True)
    interests = models.JSONField(default=list)
    message = models.TextField()
    timeline = models.CharField(max_length=100, blank=True)
    engagement = models.CharField(max_length=100, blank=True)
    preferred_date = models.DateField(null=True, blank=True)
    preferred_time = models.TimeField(null=True, blank=True)
    timezone = models.CharField(max_length=80, default="Africa/Accra")
    consent_at = models.DateTimeField(default=django_timezone.now)
    created_at = models.DateTimeField(auto_now_add=True)
    handled = models.BooleanField(default=False)

    class Meta:
        ordering = ["-created_at"]


class Subscriber(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    email = models.EmailField(unique=True)
    name = models.CharField(max_length=120, blank=True)
    interests = models.JSONField(default=list)
    nonce = models.UUIDField(default=uuid.uuid4, editable=False)
    status = models.CharField(max_length=12, choices=[("pending", "Unconfirmed"), ("confirmed", "Confirmed"), ("unsubscribed", "Unsubscribed")], default="pending")
    created_at = models.DateTimeField(auto_now_add=True)
    consent_at = models.DateTimeField(default=django_timezone.now)
    confirmed_at = models.DateTimeField(null=True, blank=True)
    unsubscribed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]


class Delivery(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    event_key = models.CharField(max_length=200, unique=True)
    recipient = models.EmailField()
    subject = models.CharField(max_length=200)
    text_body = models.TextField()
    html_body = models.TextField()
    reply_to = models.EmailField(blank=True)
    status = models.CharField(max_length=10, choices=[("pending", "Queued"), ("sending", "Sending"), ("sent", "Sent"), ("failed", "Needs attention")], default="pending")
    attempts = models.PositiveIntegerField(default=0)
    next_attempt = models.DateTimeField(default=django_timezone.now)
    locked_at = models.DateTimeField(null=True, blank=True)
    sent_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    last_error = models.CharField(max_length=120, blank=True)

    class Meta:
        ordering = ["created_at"]
        indexes = [models.Index(fields=["status", "next_attempt"])]


class RateBucket(models.Model):
    key = models.CharField(primary_key=True, max_length=64)
    count = models.PositiveIntegerField(default=0)
    expires_at = models.DateTimeField()
