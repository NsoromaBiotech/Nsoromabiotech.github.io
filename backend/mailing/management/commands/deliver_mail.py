import time
from django.core.management.base import BaseCommand
from django.utils import timezone
from mailing.models import RateBucket
from mailing.services import deliver_pending


class Command(BaseCommand):
    help = "Deliver queued mail and retry temporary failures without losing saved requests."

    def add_arguments(self, parser):
        parser.add_argument("--loop", action="store_true")
        parser.add_argument("--interval", type=int, default=10)

    def handle(self, *args, **options):
        while True:
            sent = deliver_pending()
            RateBucket.objects.filter(expires_at__lt=timezone.now()).delete()
            if sent:
                self.stdout.write(f"Delivered {sent} queued message(s).")
            if not options["loop"]:
                break
            time.sleep(max(1, options["interval"]))
