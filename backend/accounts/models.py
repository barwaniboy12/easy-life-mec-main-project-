from django.db import models
from django.contrib.auth.models import AbstractUser, BaseUserManager


class UserManager(BaseUserManager):

    def create_user(self, email, password=None, **extra_fields):
        if not email:
            raise ValueError("An email address is required.")

        email = self.normalize_email(email).lower()

        user = self.model(email=email, **extra_fields)
        user.set_password(password)
        user.save(using=self._db)

        return user

    def create_superuser(self, email, password=None, **extra_fields):
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)
        extra_fields["role"] = "admin"

        if extra_fields["is_staff"] is not True:
            raise ValueError("Administrator must have is_staff=True.")

        if extra_fields["is_superuser"] is not True:
            raise ValueError("Administrator must have is_superuser=True.")

        return self.create_user(email, password, **extra_fields)


class User(AbstractUser):

    ROLE_CHOICES = [
        ("customer", "Customer"),
        ("worker", "Worker"),
        ("firm", "Maintenance Firm"),
        ("admin", "Administrator"),
    ]

    username = None

    full_name = models.CharField(max_length=100)
    email = models.EmailField(unique=True)

    phone = models.CharField(max_length=20, blank=True, null=True)

    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default="customer")

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["full_name"]

    objects = UserManager()

    class Meta:
        db_table = "users"

    def __str__(self):
        return self.email
