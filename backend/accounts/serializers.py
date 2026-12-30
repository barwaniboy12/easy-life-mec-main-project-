from unicodedata import category
from rest_framework import serializers
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.db import IntegrityError
from .phone_validation import normalize_omani_phone

User = get_user_model()


class RegisterSerializer(serializers.Serializer):

    full_name = serializers.CharField(max_length=100)
    email = serializers.EmailField(max_length=254)
    phone = serializers.CharField(max_length=12, trim_whitespace=False)

    password = serializers.CharField(
        write_only=True, min_length=8, max_length=128, trim_whitespace=False
    )

    confirm_password = serializers.CharField(
        write_only=True, max_length=128, trim_whitespace=False
    )

    def validate_phone(self, value):
        try:
            return normalize_omani_phone(value)
        except ValueError as error:
            raise serializers.ValidationError(str(error))

    def validate_full_name(self, value):
        if not any(char.isalpha() for char in value) or not all(
            char.isalpha() or category(char).startswith("M") or char in " -'’"
            for char in value
        ):
            raise serializers.ValidationError(
                "Enter a full name using letters, spaces, hyphens or apostrophes."
            )
        return value

    def validate_email(self, value):
        value = value.lower()

        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("This email is already registered.")

        return value

    def validate(self, data):
        if data["password"] != data["confirm_password"]:
            raise serializers.ValidationError(
                {"confirm_password": "Passwords do not match."}
            )

        user = User(email=data["email"], full_name=data["full_name"])

        try:
            validate_password(data["password"], user=user)
        except ValidationError as error:
            raise serializers.ValidationError({"password": error.messages})

        return data

    def create(self, validated_data):
        validated_data.pop("confirm_password")

        try:
            return User.objects.create_user(role="customer", **validated_data)
        except IntegrityError:
            raise serializers.ValidationError(
                {"email": "Unable to register this email."}
            )
