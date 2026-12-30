from django.conf import settings
from django.db import models
from django.core.validators import MinValueValidator, MaxValueValidator
from decimal import Decimal

U = settings.AUTH_USER_MODEL
SERVICES = {
    "painting": "Painting",
    "electrical": "Electrical Work",
    "plumbing": "Plumbing",
    "carpentry": "Carpentry",
    "air-conditioning": "Air Conditioning Maintenance",
    "home-cleaning": "Home Cleaning",
    "pest-control": "Pest Control",
    "tiling": "Tiling and Flooring",
    "gardening": "Gardening and Landscaping",
    "metal-work": "Metal Work",
}
DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
TASK_SIZES = {"small": "1–2 hours", "medium": "2–3 hours", "large": "4+ hours"}


class ProviderProfile(models.Model):
    user = models.ForeignKey(
        U, on_delete=models.PROTECT, related_name="provider_profiles"
    )
    kind = models.CharField(
        max_length=10, choices=[("worker", "Worker"), ("firm", "Maintenance Firm")]
    )
    description = models.TextField()
    location = models.CharField(max_length=255)
    services = models.JSONField(default=list)
    years_experience = models.PositiveSmallIntegerField(
        default=0, validators=[MaxValueValidator(80)]
    )
    hourly_rate = models.DecimalField(
        max_digits=9, decimal_places=3, validators=[MinValueValidator(Decimal("0.001"))]
    )
    available_days = models.JSONField(default=list)
    working_start = models.TimeField(null=True, blank=True)
    working_end = models.TimeField(null=True, blank=True)
    availability = models.CharField(max_length=250, blank=True)
    published = models.BooleanField(default=False)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "provider_profiles"
        constraints = [
            models.UniqueConstraint(
                fields=["user", "kind"], name="one_profile_per_provider_role"
            )
        ]


class ProviderPhoto(models.Model):
    profile = models.ForeignKey(
        ProviderProfile, on_delete=models.CASCADE, related_name="photos"
    )
    image = models.FileField(upload_to="provider_photos/", max_length=255)
    kind = models.CharField(
        max_length=10,
        choices=[("portrait", "Profile picture"), ("portfolio", "Portfolio")],
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "provider_photos"


class Booking(models.Model):
    STATUS = [
        (s, s.title())
        for s in ["pending", "accepted", "rejected", "cancelled", "completed"]
    ]
    customer = models.ForeignKey(
        U, on_delete=models.PROTECT, related_name="customer_bookings"
    )
    provider = models.ForeignKey(
        ProviderProfile, on_delete=models.PROTECT, related_name="bookings"
    )
    service = models.CharField(max_length=32, choices=list(SERVICES.items()))
    task_size = models.CharField(max_length=10, choices=list(TASK_SIZES.items()))
    city = models.CharField(max_length=150)
    area = models.CharField(max_length=150)
    street = models.CharField(max_length=200, blank=True)
    way = models.CharField(max_length=80, blank=True)
    house = models.CharField(max_length=100)
    description = models.TextField()
    photo = models.FileField(upload_to="booking_photos/", max_length=255, blank=True)
    hourly_rate = models.DecimalField(max_digits=9, decimal_places=3)
    status = models.CharField(max_length=12, choices=STATUS, default="pending")
    scheduled_start = models.DateTimeField(null=True, blank=True)
    scheduled_end = models.DateTimeField(null=True, blank=True)
    actual_hours = models.DecimalField(
        max_digits=6, decimal_places=2, null=True, blank=True
    )
    total_omr = models.DecimalField(
        max_digits=12, decimal_places=3, null=True, blank=True
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "service_bookings"
        ordering = ["-created_at"]


class Review(models.Model):
    booking = models.OneToOneField(
        Booking, on_delete=models.CASCADE, related_name="review"
    )
    rating = models.PositiveSmallIntegerField(
        validators=[MinValueValidator(1), MaxValueValidator(5)]
    )
    comment = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "service_reviews"


class Notification(models.Model):
    user = models.ForeignKey(
        U, on_delete=models.CASCADE, related_name="marketplace_notifications"
    )
    booking = models.ForeignKey(
        Booking, on_delete=models.CASCADE, related_name="notifications"
    )
    title = models.CharField(max_length=150)
    message = models.CharField(max_length=300)
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "marketplace_notifications"
        ordering = ["-created_at"]
