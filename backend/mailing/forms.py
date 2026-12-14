from datetime import datetime
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError
from django import forms
from django.utils import timezone

INTERESTS = [
    ("strategic-consulting", "Strategy"), ("bioinformatics", "Bioinformatics & research"),
    ("cheminformatics", "Cheminformatics"), ("pipelines", "Pipelines"),
    ("software-ai", "Software, AI & data"), ("hpc-cloud", "HPC & cloud"),
    ("training-support", "Training & support"), ("fluxlab", "FluxLab"),
    ("genoflow", "GenoFlow"), ("academy", "Nsoroma Academy"), ("general", "General updates"),
]


class BaseContactForm(forms.Form):
    name = forms.CharField(max_length=120)
    email = forms.EmailField(max_length=254)
    interests = forms.MultipleChoiceField(choices=INTERESTS, required=False)
    consent = forms.BooleanField(required=True)

    def clean_email(self):
        return self.cleaned_data["email"].strip().lower()

    def clean_name(self):
        value = self.cleaned_data["name"]
        if "\n" in value or "\r" in value:
            raise forms.ValidationError("Please enter your name on one line.")
        return value


class EnquiryForm(BaseContactForm):
    kind = forms.ChoiceField(choices=[("quote", "Quote"), ("chat", "Chat"), ("meeting", "Meeting"), ("general", "General")])
    organisation = forms.CharField(max_length=180, required=False)
    message = forms.CharField(min_length=20, max_length=5000)
    timeline = forms.CharField(max_length=100, required=False)
    engagement = forms.CharField(max_length=100, required=False)
    preferred_date = forms.DateField(required=False)
    preferred_time = forms.TimeField(required=False)
    timezone = forms.CharField(max_length=80, initial="Africa/Accra", required=False)

    def clean(self):
        data = super().clean()
        zone_name = data.get("timezone") or "Africa/Accra"
        try:
            zone = ZoneInfo(zone_name)
        except (ZoneInfoNotFoundError, ValueError):
            self.add_error("timezone", "Choose a valid time zone.")
            return data
        data["timezone"] = zone_name
        date, time = data.get("preferred_date"), data.get("preferred_time")
        if data.get("kind") == "meeting":
            if not date:
                self.add_error("preferred_date", "Choose a preferred meeting date.")
            if not time:
                self.add_error("preferred_time", "Choose a preferred meeting time.")
        if date and time and datetime.combine(date, time, tzinfo=zone) <= timezone.now():
            self.add_error("preferred_date", "Choose a time in the future.")
        return data
