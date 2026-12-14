from django.contrib import admin
from django.utils import timezone
from .models import Delivery, Enquiry, Subscriber


@admin.register(Enquiry)
class EnquiryAdmin(admin.ModelAdmin):
    list_display = ["created_at", "kind", "name", "email", "preferred_date", "handled"]
    list_filter = ["kind", "handled", "created_at"]
    search_fields = ["name", "email", "organisation"]
    readonly_fields = ["id", "submission_key", "created_at", "consent_at"]


@admin.register(Subscriber)
class SubscriberAdmin(admin.ModelAdmin):
    list_display = ["created_at", "name", "email", "status"]
    list_filter = ["status"]
    search_fields = ["name", "email"]
    readonly_fields = ["id", "nonce", "created_at", "consent_at", "confirmed_at", "unsubscribed_at"]


@admin.action(description="Requeue selected emails for delivery")
def retry_mail(modeladmin, request, queryset):
    queryset.exclude(status="sent").update(status="pending", attempts=0, next_attempt=timezone.now(), locked_at=None, last_error="")


@admin.register(Delivery)
class DeliveryAdmin(admin.ModelAdmin):
    list_display = ["created_at", "recipient", "subject", "status", "attempts", "last_error"]
    list_filter = ["status"]
    search_fields = ["recipient", "subject", "event_key"]
    readonly_fields = [field.name for field in Delivery._meta.fields]
    actions = [retry_mail]

    def has_add_permission(self, request):
        return False
