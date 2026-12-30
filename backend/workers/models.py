from django.db import models
from django.conf import settings
from django.core.validators import MaxValueValidator


class WorkerApplication(models.Model):

    STATUS_CHOICES = [
        ("pending", "Pending"),
        ("verified", "Verified"),
        ("rejected", "Rejected"),
    ]

    applicant = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="worker_application",
    )

    phone = models.CharField(max_length=20)
    location = models.CharField(max_length=255)
    services = models.TextField()

    years_experience = models.PositiveSmallIntegerField(
        validators=[MaxValueValidator(80)]
    )

    description = models.TextField()

    id_card = models.FileField(upload_to="worker_documents/id_cards/", max_length=255)

    verification_status = models.CharField(
        max_length=20, choices=STATUS_CHOICES, default="pending"
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "worker_applications"

    def __str__(self):
        return self.applicant.full_name


class WorkerDocument(models.Model):

    worker = models.ForeignKey(
        WorkerApplication, on_delete=models.CASCADE, related_name="documents"
    )

    document = models.FileField(
        upload_to="worker_documents/certificates/", max_length=255
    )

    uploaded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "worker_documents"
