from django import forms
from accounts.phone_validation import normalize_omani_phone
from firms.forms import validate_document, validate_phone, validate_text_with_letters


class WorkerApplicationForm(forms.Form):

    phone = forms.CharField(max_length=12, strip=False, validators=[validate_phone])

    location = forms.CharField(max_length=255, validators=[validate_text_with_letters])

    services = forms.CharField(max_length=3000, validators=[validate_text_with_letters])

    yearsExperience = forms.IntegerField(min_value=0, max_value=80)

    description = forms.CharField(
        max_length=5000, validators=[validate_text_with_letters]
    )

    idCard = forms.FileField(validators=[validate_document])

    def clean_phone(self):
        return normalize_omani_phone(self.cleaned_data["phone"])
