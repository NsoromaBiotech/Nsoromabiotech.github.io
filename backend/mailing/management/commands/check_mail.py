from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.core.mail import get_connection
from mailing.models import Delivery
from mailing.services import deliver_pending, queue_email
import uuid


class Command(BaseCommand):
    help = "Check the SMTP connection and optionally send one test email to the owner."

    def add_arguments(self, parser):
        parser.add_argument("--send-test", action="store_true")

    def handle(self, *args, **options):
        try:
            with get_connection() as connection:
                connection.open()
        except Exception as error:
            code = f" ({error.smtp_code})" if hasattr(error, "smtp_code") else ""
            raise CommandError(f"Mail connection failed: {type(error).__name__}{code}") from None
        self.stdout.write(self.style.SUCCESS("Mail connection succeeded. Credentials were not printed."))
        if options["send_test"]:
            job = queue_email(f"setup-test:{uuid.uuid4()}", settings.NOTIFY_EMAIL,
                              "Nsoroma Biotech email setup test", "Your Nsoroma email connection is working",
                              ["This is the setup test for your website's enquiry, quote, meeting-request and interest-registration emails.",
                               "This message was sent by the backend, not by a visitor's mail application."])
            deliver_pending(ids=[job.pk], limit=1)
            job.refresh_from_db()
            if job.status != "sent":
                raise CommandError("Test email remains queued: " + job.last_error)
            self.stdout.write(self.style.SUCCESS("One branded test email was accepted for delivery to the owner."))
