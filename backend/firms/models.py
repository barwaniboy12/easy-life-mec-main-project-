from django.db import models
from django.conf import settings


class MaintenanceFirm(models.Model):

    STATUS_CHOICES = [
        ("pending", "Pending"),
        ("verified", "Verified"),
        ("rejected", "Rejected"),
    ]

    applicant = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="firm_application",
    )

    company_name = models.CharField(max_length=150)
    email = models.EmailField(unique=True)
    phone = models.CharField(max_length=20)
    cr_number = models.CharField(max_length=50, unique=True)
    location = models.CharField(max_length=255)

    services = models.TextField()
    description = models.TextField()

    cr_certificate = models.FileField(upload_to="firm_documents/cr/", max_length=255)

    verification_status = models.CharField(
        max_length=20, choices=STATUS_CHOICES, default="pending"
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "maintenance_firms"

    def __str__(self):
        return self.company_name


class FirmDocument(models.Model):

    firm = models.ForeignKey(
        MaintenanceFirm, on_delete=models.CASCADE, related_name="documents"
    )

    document = models.FileField(upload_to="firm_documents/licences/", max_length=255)

    uploaded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "firm_documents"
