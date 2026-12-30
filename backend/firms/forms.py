import re

from django import forms
from django.core.exceptions import ValidationError
from django.core.validators import FileExtensionValidator
from accounts.phone_validation import normalize_omani_phone


def validate_document(file):
    validator = FileExtensionValidator(
        allowed_extensions=["pdf", "jpg", "jpeg", "png", "webp"]
    )

    validator(file)

    if file.size == 0:
        raise ValidationError("The uploaded file is empty.")

    if file.size > 10 * 1024 * 1024:
        raise ValidationError("Each document must be smaller than 10 MB.")


def validate_phone(value):
    try:
        normalize_omani_phone(value)
    except ValueError as error:
        raise ValidationError(str(error))


def validate_cr_number(value):
    if not re.fullmatch(r"[0-9]+", value):
        raise ValidationError("Enter a CR number using digits only.")


def validate_text_with_letters(value):
    if not any(char.isalpha() for char in value):
        raise ValidationError("Enter text containing at least one letter.")


class FirmApplicationForm(forms.Form):

    companyName = forms.CharField(
        max_length=150, validators=[validate_text_with_letters]
    )

    email = forms.EmailField(max_length=254)

    phone = forms.CharField(max_length=12, strip=False, validators=[validate_phone])

    crNumber = forms.CharField(max_length=50, validators=[validate_cr_number])

    location = forms.CharField(max_length=255, validators=[validate_text_with_letters])

    services = forms.CharField(max_length=3000, validators=[validate_text_with_letters])

    description = forms.CharField(
        max_length=5000, validators=[validate_text_with_letters]
    )

    crCertificate = forms.FileField(validators=[validate_document])

    def clean_phone(self):
        return normalize_omani_phone(self.cleaned_data["phone"])
