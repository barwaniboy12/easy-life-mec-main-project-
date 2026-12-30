from datetime import date, datetime, timedelta, timezone as dt_timezone
from django.utils import timezone
import io
import json
from decimal import Decimal, ROUND_HALF_UP
from uuid import uuid4

from django import forms
from django.contrib.auth import get_user_model
from accounts.phone_validation import (
    normalize_omani_phone,
    existing_omani_phone,
    PHONE_ERROR,
)
from django.core.exceptions import ValidationError
from django.core.files.base import ContentFile
from django.db import transaction
from django.db.models import Avg, Count, Q, Sum
from django.http import FileResponse, JsonResponse
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import csrf_protect
from django.views.decorators.http import require_GET, require_POST, require_http_methods
from PIL import Image, ImageOps, UnidentifiedImageError

from firms.models import MaintenanceFirm
from workers.models import WorkerApplication
from .models import (
    Booking,
    Notification,
    ProviderPhoto,
    ProviderProfile,
    Review,
    SERVICES,
    DAYS,
    TASK_SIZES,
)


def error(message, status=400):
    return JsonResponse({"message": message}, status=status)


def signed_in(request):
    return request.user.is_authenticated and request.user.is_active


def approved_application(user, kind=None):
    if (
        not user.is_authenticated
        or not user.is_active
        or user.is_staff
        or user.is_superuser
    ):
        return None
    kind = kind or user.role
    if kind != user.role:
        return None
    if kind == "worker":
        return WorkerApplication.objects.filter(
            applicant=user, verification_status="verified"
        ).first()
    if kind == "firm":
        return MaintenanceFirm.objects.filter(
            applicant=user, verification_status="verified"
        ).first()
    return None


def eligible_profiles():
    return ProviderProfile.objects.filter(
        published=True,
        user__is_active=True,
        user__is_staff=False,
        user__is_superuser=False,
    ).filter(
        Q(
            kind="worker",
            user__role="worker",
            user__worker_application__verification_status="verified",
        )
        | Q(
            kind="firm",
            user__role="firm",
            user__firm_application__verification_status="verified",
        )
    )


def provider_name(profile):
    if profile.kind == "firm":
        return getattr(
            getattr(profile.user, "firm_application", None),
            "company_name",
            profile.user.full_name,
        )
    return profile.user.full_name


def json_body(request):
    try:
        data = json.loads(request.body)
    except (ValueError, UnicodeDecodeError):
        return None
    return data if isinstance(data, dict) else None


def invalid_form(form):
    return JsonResponse(
        {"message": "Please check the form.", "errors": form.errors.get_json_data()},
        status=400,
    )


def photo_url(photo):
    return f"/api/marketplace/photos/{photo.id}/"


def profile_data(profile):
    ratings = Review.objects.filter(booking__provider=profile).aggregate(
        average=Avg("rating"), count=Count("id")
    )
    return {
        "id": profile.id,
        "name": provider_name(profile),
        "kind": profile.kind,
        "description": profile.description,
        "location": profile.location,
        "services": profile.services,
        "years_experience": profile.years_experience,
        "hourly_rate": str(profile.hourly_rate),
        "available_days": profile.available_days,
        "working_start": (
            profile.working_start.strftime("%H:%M") if profile.working_start else ""
        ),
        "working_end": (
            profile.working_end.strftime("%H:%M") if profile.working_end else ""
        ),
        "availability": profile.availability,
        "published": profile.published,
        "rating": (
            round(ratings["average"], 1) if ratings["average"] is not None else None
        ),
        "review_count": ratings["count"],
        "photos": [
            {"id": p.id, "kind": p.kind, "url": photo_url(p)}
            for p in profile.photos.all()
        ],
    }


class ProfileForm(forms.Form):
    description = forms.CharField(max_length=5000)
    location = forms.CharField(max_length=255)
    services = forms.MultipleChoiceField(choices=list(SERVICES.items()))
    years_experience = forms.IntegerField(min_value=0, max_value=80)
    hourly_rate = forms.DecimalField(
        min_value=Decimal("0.001"),
        max_value=Decimal("999"),
        max_digits=9,
        decimal_places=3,
    )
    available_days = forms.MultipleChoiceField(
        choices=[(d, d) for d in DAYS], required=False
    )
    availability = forms.CharField(max_length=250, required=False)
    working_start = forms.TimeField(required=True)
    working_end = forms.TimeField(required=True)
    published = forms.BooleanField(required=False)

    def clean(self):
        data = super().clean()

        start = data.get("working_start")
        end = data.get("working_end")

        if start and end and end <= start:
            self.add_error("working_end", "End time must be after start time.")

        if data.get("published") and not data.get("available_days"):
            self.add_error("available_days", "Select at least one working day.")

        return data


class BookingForm(forms.Form):
    provider_id = forms.IntegerField(min_value=1)
    service = forms.ChoiceField(choices=list(SERVICES.items()))
    taskSize = forms.ChoiceField(choices=list(TASK_SIZES.items()))
    scheduled_start = forms.DateTimeField()
    city = forms.CharField(max_length=150)
    area = forms.CharField(max_length=150)
    street = forms.CharField(max_length=200, required=False)
    way = forms.CharField(max_length=80, required=False)
    house = forms.CharField(max_length=100)
    description = forms.CharField(max_length=5000)
    expected_rate = forms.DecimalField(
        min_value=Decimal("0.001"), max_digits=9, decimal_places=3
    )
    photo = forms.FileField(required=False)
    contact_phone = forms.CharField(max_length=12, required=False, strip=False)

    def clean_contact_phone(self):
        value = self.cleaned_data.get("contact_phone")
        if not value:
            return ""
        try:
            return normalize_omani_phone(value)
        except ValueError as exc:
            raise ValidationError(str(exc))

    def clean(self):
        from unicodedata import category

        data = super().clean()

        for field in ["city", "area", "street"]:
            value = data.get(field, "")

            if not value:
                continue

            valid = all(
                char.isalpha()
                or category(char).startswith("M")
                or char in " -'’"
                or (field == "street" and char.isdecimal())
                for char in value
            )

            if not valid or not any(char.isalpha() for char in value):
                self.add_error(field, "Please enter a valid location name.")

        for field in ["way", "house"]:
            value = data.get(field, "")

            if value and not value.isdecimal():
                self.add_error(field, "Only numbers are allowed.")

        return data


def safe_image(upload):
    # Decode and re-encode: never serve the original upload or its embedded metadata.
    if not upload or upload.size <= 0 or upload.size > 10 * 1024 * 1024:
        raise ValidationError("Choose a JPEG or PNG image no larger than 10 MB.")
    try:
        upload.seek(0)
        with Image.open(upload) as image:
            if (
                image.format not in {"JPEG", "PNG", "WEBP"}
                or image.width * image.height > 25_000_000
            ):
                raise ValidationError(
                    "Choose a JPEG, PNG or WEBP image under 25 megapixels."
                )
            image = ImageOps.exif_transpose(image)
            image.thumbnail((1800, 1800))
            image = image.convert("RGB")
            output = io.BytesIO()
            image.save(output, format="JPEG", quality=87)
        return ContentFile(output.getvalue(), name=uuid4().hex + ".jpg")
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError, ValueError):
        raise ValidationError("The selected file is not a supported image.")


def image_response(field):
    try:
        response = FileResponse(field.open("rb"), content_type="image/jpeg")
        response["X-Content-Type-Options"] = "nosniff"
        response["Cache-Control"] = "private, no-store"
        return response
    except (OSError, ValueError):
        return error("Image not found.", 404)


@require_http_methods(["GET", "POST"])
@csrf_protect
@never_cache
def own_profile(request):
    if not signed_in(request):
        return error("Please log in.", 401)
    application = approved_application(request.user)
    if application is None:
        return error(
            "Only approved workers and maintenance firms can manage provider profiles.",
            403,
        )
    profile = ProviderProfile.objects.filter(
        user=request.user, kind=request.user.role
    ).first()
    name = (
        application.company_name
        if request.user.role == "firm"
        else request.user.full_name
    )
    if request.method == "GET":
        default = {
            "id": None,
            "name": name,
            "kind": request.user.role,
            "description": application.description,
            "location": application.location,
            "services": [
                key
                for key, label in SERVICES.items()
                if label.lower() in application.services.lower()
            ],
            "years_experience": getattr(application, "years_experience", 0),
            "hourly_rate": "",
            "available_days": [],
            "availability": "",
            "working_start": "",
            "working_end": "",
            "published": False,
            "photos": [],
            "rating": None,
            "review_count": 0,
        }
        return JsonResponse({"profile": profile_data(profile) if profile else default})
    data = json_body(request)
    if data is None:
        return error("Invalid profile.")
    if type(data.get("published", False)) is not bool:
        return error("Invalid publication status.")
    if not isinstance(data.get("services"), list) or not isinstance(
        data.get("available_days", []), list
    ):
        return error("Choose service categories and availability days.")
    form = ProfileForm(data)
    if not form.is_valid():
        return invalid_form(form)
    values = form.cleaned_data
    values["services"] = list(dict.fromkeys(values["services"]))
    values["available_days"] = list(dict.fromkeys(values["available_days"]))
    profile, _ = ProviderProfile.objects.update_or_create(
        user=request.user, kind=request.user.role, defaults=values
    )
    return JsonResponse({"message": "Profile saved.", "profile": profile_data(profile)})


@require_POST
@csrf_protect
@never_cache
def upload_photo(request):
    if not signed_in(request):
        return error("Please log in.", 401)
    if not approved_application(request.user):
        return error("Access denied.", 403)
    kind = request.POST.get("kind")
    if kind not in {"portrait", "portfolio"}:
        return error("Invalid photo type.")
    try:
        image = safe_image(request.FILES.get("image"))
    except ValidationError as exc:
        return error(" ".join(exc.messages))
    saved = None
    try:
        with transaction.atomic():
            profile = (
                ProviderProfile.objects.select_for_update()
                .filter(user=request.user, kind=request.user.role)
                .first()
            )
            if not profile:
                return error("Save your profile before uploading images.", 409)
            previous = (
                list(profile.photos.filter(kind="portrait"))
                if kind == "portrait"
                else []
            )
            if (
                kind == "portfolio"
                and profile.photos.filter(kind="portfolio").count() >= 6
            ):
                return error("You can upload up to six portfolio images.")
            photo = ProviderPhoto(profile=profile, kind=kind)
            photo.image.save(image.name, image, save=False)
            saved = (photo.image.storage, photo.image.name)
            photo.save()
            for old in previous:
                storage, name = old.image.storage, old.image.name
                old.delete()
                transaction.on_commit(
                    lambda s=storage, n=name: s.delete(n), robust=True
                )
    except Exception:
        if saved:
            saved[0].delete(saved[1])
        raise
    return JsonResponse(
        {"message": "Photo uploaded.", "profile": profile_data(profile)}, status=201
    )


@require_POST
@csrf_protect
@never_cache
def delete_photo(request, photo_id):
    if not signed_in(request):
        return error("Please log in.", 401)
    if not approved_application(request.user):
        return error("Access denied.", 403)
    photo = ProviderPhoto.objects.filter(
        id=photo_id, profile__user=request.user, profile__kind=request.user.role
    ).first()
    if not photo:
        return error("Photo not found.", 404)
    profile = photo.profile
    storage, name = photo.image.storage, photo.image.name
    with transaction.atomic():
        photo.delete()
        transaction.on_commit(lambda: storage.delete(name), robust=True)
    return JsonResponse({"message": "Photo removed.", "profile": profile_data(profile)})


@require_GET
def view_photo(request, photo_id):
    photo = ProviderPhoto.objects.select_related("profile").filter(id=photo_id).first()
    if not photo:
        return error("Image not found.", 404)
    owner = (
        signed_in(request)
        and photo.profile.user_id == request.user.id
        and approved_application(request.user, photo.profile.kind)
    )
    if not owner and not eligible_profiles().filter(id=photo.profile_id).exists():
        return error("Image not found.", 404)
    return image_response(photo.image)


@require_GET
@never_cache
def matching_profiles(request):
    service = request.GET.get("service")
    size = request.GET.get("task_size")
    if service not in SERVICES or size not in TASK_SIZES:
        return error("Choose a valid service and task size.")
    kind = "firm" if size == "large" else "worker"
    profiles = (
        eligible_profiles()
        .filter(kind=kind)
        .select_related("user", "user__firm_application")
        .prefetch_related("photos")
        .order_by("id")
    )
    # Python membership works on both PostgreSQL and the isolated SQLite test DB.
    result = [
        profile_data(p)
        for p in profiles
        if service in p.services and p.user_id != getattr(request.user, "id", None)
    ]
    return JsonResponse({"profiles": result, "kind": kind})


def review_data(review):
    return {
        "rating": review.rating,
        "comment": review.comment,
        "customer": review.booking.customer.full_name,
        "created_at": review.created_at.isoformat(),
        "booking_id": review.booking_id,
    }


def booking_data(booking, perspective):
    customer = perspective == "customer"
    show_address = customer or booking.status in {"accepted", "completed"}
    review = getattr(booking, "review", None)
    data = {
        "id": booking.id,
        "customer": booking.customer.full_name,
        "provider": provider_name(booking.provider),
        "provider_kind": booking.provider.kind,
        "customer_phone": (
            existing_omani_phone(booking.customer.phone)
            if perspective == "provider" and booking.status in {"pending", "accepted"}
            else None
        ),
        "service": SERVICES.get(booking.service, booking.service),
        "task_size": booking.task_size,
        "duration": TASK_SIZES.get(booking.task_size, booking.task_size),
        "scheduled_start": (
            booking.scheduled_start.astimezone(OMAN_TZ).isoformat()
            if booking.scheduled_start
            else None
        ),
        "scheduled_end": (
            booking.scheduled_end.astimezone(OMAN_TZ).isoformat()
            if booking.scheduled_end
            else None
        ),
        "city": booking.city,
        "area": booking.area,
        "description": booking.description,
        "status": booking.status,
        "street": booking.street if show_address else None,
        "way": booking.way if show_address else None,
        "house": booking.house if show_address else None,
        "address_visible": show_address,
        "hourly_rate": str(booking.hourly_rate),
        "actual_hours": (
            str(booking.actual_hours) if booking.actual_hours is not None else None
        ),
        "total_omr": str(booking.total_omr) if booking.total_omr is not None else None,
        "photo_url": (
            f"/api/marketplace/bookings/{booking.id}/photo/"
            if booking.photo
            and (customer or booking.status in {"pending", "accepted", "completed"})
            else None
        ),
        "created_at": booking.created_at.isoformat(),
        "review": review_data(review) if review else None,
    }
    return data


def notify(user, booking, title, message):
    Notification.objects.create(
        user=user, booking=booking, title=title, message=message
    )


@require_http_methods(["GET", "POST"])
@csrf_protect
@never_cache
def bookings(request):
    if not signed_in(request):
        return error("Please log in to book or manage services.", 401)
    if request.method == "GET":
        perspective = request.GET.get("view", "customer")
        if perspective == "provider":
            if not approved_application(request.user):
                return error("Access denied.", 403)
            booking_queryset = Booking.objects.filter(
                provider__user=request.user, provider__kind=request.user.role
            )
        elif perspective == "customer":
            booking_queryset = Booking.objects.filter(customer=request.user)
        else:
            return error("Invalid booking view.")
        booking_queryset = booking_queryset.select_related(
            "customer", "provider__user", "provider__user__firm_application", "review"
        )
        result = [booking_data(b, perspective) for b in booking_queryset]
        return JsonResponse({"bookings": result})
    if request.user.role not in {"customer", "worker", "firm"}:
        return error("This account cannot submit new bookings.", 403)
    form = BookingForm(request.POST, request.FILES)
    if not form.is_valid():
        return invalid_form(form)
    # Validate the booking details and optional image before writing to the database.
    booking_fields = form.cleaned_data
    image = None
    if booking_fields["photo"]:
        try:
            image = safe_image(booking_fields["photo"])
        except ValidationError as exc:
            return error(" ".join(exc.messages))
    saved = None
    try:
        with transaction.atomic():
            customer_account = (
                get_user_model()
                .objects.select_for_update()
                .filter(pk=request.user.pk)
                .first()
            )
            if (
                not customer_account
                or not customer_account.is_active
                or customer_account.role not in {"customer", "worker", "firm"}
            ):
                return error("This account cannot submit new bookings.", 403)

            # Reuse the saved phone; older accounts can supply it on their first booking.
            registered_phone = existing_omani_phone(customer_account.phone)
            submitted_phone = booking_fields["contact_phone"]
            if (
                registered_phone
                and submitted_phone
                and submitted_phone != registered_phone
            ):
                return error(
                    "Your registered phone number has changed. Refresh the page before booking.",
                    409,
                )
            contact_phone = registered_phone or submitted_phone
            if not contact_phone:
                return error(PHONE_ERROR, 400)

            profile = (
                ProviderProfile.objects.select_for_update()
                .filter(id=booking_fields["provider_id"])
                .first()
            )
            required_kind = (
                "firm" if booking_fields["taskSize"] == "large" else "worker"
            )

            if (
                not profile
                or profile.kind != required_kind
                or not profile.published
                or not approved_application(profile.user, profile.kind)
                or booking_fields["service"] not in profile.services
                or profile.user_id == request.user.id
            ):
                return error(
                    "This provider is no longer available for the selected service.",
                    409,
                )

            if profile.hourly_rate != booking_fields["expected_rate"]:
                return error(
                    "The hourly rate has changed. Please view available providers again.",
                    409,
                )

            requested_start = booking_fields["scheduled_start"].astimezone(OMAN_TZ)
            available = get_open_slots(
                profile, requested_start.date(), booking_fields["taskSize"]
            )

            selected_slot = next(
                ((start, end) for start, end in available if start == requested_start),
                None,
            )

            if selected_slot is None:
                return error(
                    "This time is no longer available. Please select another time.", 409
                )

            booking = Booking(
                customer=customer_account,
                provider=profile,
                service=booking_fields["service"],
                task_size=booking_fields["taskSize"],
                city=booking_fields["city"],
                area=booking_fields["area"],
                street=booking_fields["street"],
                way=booking_fields["way"],
                house=booking_fields["house"],
                description=booking_fields["description"],
                hourly_rate=profile.hourly_rate,
                scheduled_start=selected_slot[0],
                scheduled_end=selected_slot[1],
            )

            if image:
                booking.photo.save(image.name, image, save=False)
                saved = (booking.photo.storage, booking.photo.name)

            booking.save()
            if customer_account.phone != contact_phone:
                customer_account.phone = contact_phone
                customer_account.save(update_fields=["phone"])

            notify(
                profile.user,
                booking,
                "New booking request",
                f"A customer requested {SERVICES[booking_fields['service']]}.",
            )

    except Exception:
        if saved:
            saved[0].delete(saved[1])
        raise

    return JsonResponse(
        {
            "message": "Booking request sent.",
            "booking": booking_data(booking, "customer"),
        },
        status=201,
    )


@require_POST
@csrf_protect
@never_cache
def booking_action(request, booking_id):
    if not signed_in(request):
        return error("Please log in.", 401)
    data = json_body(request)
    if not data:
        return error("Invalid booking action.")
    action = data.get("action")
    with transaction.atomic():
        booking = Booking.objects.select_for_update().filter(id=booking_id).first()
        if not booking:
            return error("Booking not found.", 404)
        is_customer = booking.customer_id == request.user.id
        is_provider = booking.provider.user_id == request.user.id and bool(
            approved_application(request.user, booking.provider.kind)
        )
        if not is_customer and not is_provider:
            return error("Booking not found.", 404)
        if (
            action in ["accept", "reject"]
            and is_provider
            and booking.status == "pending"
        ):
            booking.status = "accepted" if action == "accept" else "rejected"
            booking.save(update_fields=["status", "updated_at"])
            notify(
                booking.customer,
                booking,
                f"Booking {booking.status}",
                f"Your {SERVICES[booking.service]} request has been {booking.status}.",
            )
        elif (
            action == "cancel"
            and is_customer
            and booking.status in ["pending", "accepted"]
        ):
            booking.status = "cancelled"
            booking.save(update_fields=["status", "updated_at"])
            notify(
                booking.provider.user,
                booking,
                "Booking cancelled",
                "The customer cancelled the booking.",
            )
        elif action == "complete" and is_provider and booking.status == "accepted":
            field = forms.DecimalField(
                min_value=Decimal("0.01"),
                max_value=Decimal("1000"),
                max_digits=6,
                decimal_places=2,
            )
            try:
                hours = field.clean(data.get("actual_hours"))
            except ValidationError:
                return error("Enter the actual hours worked (0.01–1000).")
            booking.actual_hours = hours
            booking.total_omr = (hours * booking.hourly_rate).quantize(
                Decimal("0.001"), rounding=ROUND_HALF_UP
            )
            booking.status = "completed"
            booking.save(
                update_fields=["status", "actual_hours", "total_omr", "updated_at"]
            )
            notify(
                booking.customer,
                booking,
                "Job completed",
                "Your provider marked the job completed. You can now leave a review.",
            )
        else:
            return error("This action is not available for the current booking.", 409)
    return JsonResponse(
        {
            "message": "Booking updated.",
            "booking": booking_data(booking, "customer" if is_customer else "provider"),
        }
    )


@require_GET
def booking_photo(request, booking_id):
    if not signed_in(request):
        return error("Please log in.", 401)
    booking = Booking.objects.filter(id=booking_id).first()
    if not booking:
        return error("Image not found.", 404)
    allowed = booking.customer_id == request.user.id or (
        booking.provider.user_id == request.user.id
        and booking.status in {"pending", "accepted", "completed"}
        and approved_application(request.user, booking.provider.kind)
    )
    if not allowed or not booking.photo:
        return error("Image not found.", 404)
    return image_response(booking.photo)


@require_POST
@csrf_protect
@never_cache
def create_review(request, booking_id):
    if not signed_in(request):
        return error("Please log in.", 401)
    data = json_body(request)
    if not data:
        return error("Invalid review.")
    try:
        rating = forms.IntegerField(min_value=1, max_value=5).clean(data.get("rating"))
        comment = forms.CharField(max_length=1500, required=False).clean(
            data.get("comment", "")
        )
    except ValidationError:
        return error(
            "Choose a rating from 1 to 5 and enter a comment under 1500 characters."
        )
    with transaction.atomic():
        booking = (
            Booking.objects.select_for_update()
            .filter(id=booking_id, customer=request.user)
            .first()
        )
        if not booking:
            return error("Booking not found.", 404)
        if booking.status != "completed":
            return error("Reviews are only available after completion.", 409)
        if Review.objects.filter(booking=booking).exists():
            return error("You have already reviewed this booking.", 409)
        review = Review.objects.create(booking=booking, rating=rating, comment=comment)
        notify(
            booking.provider.user,
            booking,
            "New customer review",
            "A customer reviewed a completed job.",
        )
    return JsonResponse(
        {"message": "Review submitted.", "review": review_data(review)}, status=201
    )


@require_GET
@never_cache
def provider_dashboard(request):
    if not signed_in(request):
        return error("Please log in.", 401)
    if not approved_application(request.user):
        return error("Only approved providers can access this dashboard.", 403)
    provider_bookings = Booking.objects.filter(
        provider__user=request.user, provider__kind=request.user.role
    )
    stats = {
        "pending": provider_bookings.filter(status="pending").count(),
        "active": provider_bookings.filter(status="accepted").count(),
        "completed": provider_bookings.filter(status="completed").count(),
        "earnings": str(
            provider_bookings.filter(status="completed").aggregate(
                total=Sum("total_omr")
            )["total"]
            or Decimal("0.000")
        ),
    }
    reviews = (
        Review.objects.filter(booking__in=provider_bookings)
        .select_related("booking__customer")
        .order_by("-created_at")
    )
    return JsonResponse({"stats": stats, "reviews": [review_data(r) for r in reviews]})


@require_GET
@never_cache
def notifications(request):
    if not signed_in(request):
        return error("Please log in.", 401)
    user_notifications = Notification.objects.filter(user=request.user).select_related(
        "booking"
    )
    return JsonResponse(
        {
            "unread": user_notifications.filter(is_read=False).count(),
            "notifications": [
                {
                    "id": n.id,
                    "title": n.title,
                    "message": n.message,
                    "is_read": n.is_read,
                    "booking_id": n.booking_id,
                    "perspective": (
                        "customer"
                        if n.booking.customer_id == request.user.id
                        else "provider"
                    ),
                    "created_at": n.created_at.isoformat(),
                }
                for n in user_notifications[:50]
            ],
        }
    )


@require_POST
@csrf_protect
@never_cache
def mark_notifications_read(request):
    if not signed_in(request):
        return error("Please log in.", 401)
    Notification.objects.filter(user=request.user, is_read=False).update(is_read=True)
    return JsonResponse({"message": "Notifications marked as read."})


OMAN_TZ = dt_timezone(timedelta(hours=4))

SLOT_HOURS = {
    "small": 2,
    "medium": 3,
    "large": 4,
}


def booking_day_allowed(day):

    today = timezone.now().astimezone(OMAN_TZ).date()

    return today <= day <= today + timedelta(days=60)


def get_open_slots(profile, day, task_size):

    if (
        not profile.working_start
        or not profile.working_end
        or task_size not in SLOT_HOURS
        or not booking_day_allowed(day)
    ):
        return []

    weekday = DAYS[(day.weekday() + 1) % 7]

    if weekday not in profile.available_days:
        return []

    opening = datetime.combine(day, profile.working_start, tzinfo=OMAN_TZ)

    closing = datetime.combine(day, profile.working_end, tzinfo=OMAN_TZ)

    duration = timedelta(hours=SLOT_HOURS[task_size])

    reserved = list(
        Booking.objects.filter(
            provider=profile,
            status__in=["pending", "accepted", "completed"],
            scheduled_start__lt=closing,
            scheduled_end__gt=opening,
        ).values_list("scheduled_start", "scheduled_end")
    )

    # Offer hourly start times that fit entirely inside the working day.
    slots = []
    slot_start = opening
    now = timezone.now()

    while slot_start + duration <= closing:

        slot_end = slot_start + duration

        overlaps = any(
            slot_start < existing_end and slot_end > existing_start
            for existing_start, existing_end in reserved
        )

        if slot_start > now and not overlaps:
            slots.append((slot_start, slot_end))

        slot_start += timedelta(hours=1)

    return slots


@require_GET
@never_cache
def available_slots(request, profile_id):

    task_size = request.GET.get("task_size", "")

    if task_size not in SLOT_HOURS:
        return error("Invalid task size.")

    try:
        day = date.fromisoformat(request.GET.get("date", ""))
    except ValueError:
        return error("Choose a valid date.")

    kind = "firm" if task_size == "large" else "worker"

    profile = eligible_profiles().filter(id=profile_id, kind=kind).first()

    if profile is None:
        return error("Provider not available.", 404)

    slots = get_open_slots(profile, day, task_size)

    return JsonResponse(
        {
            "slots": [
                {
                    "value": start.isoformat(),
                    "label": (
                        start.strftime(
                            "%I %p" if start.minute == 0 else "%I:%M %p"
                        ).lstrip("0")
                        + " - "
                        + end.strftime(
                            "%I %p" if end.minute == 0 else "%I:%M %p"
                        ).lstrip("0")
                    ),
                }
                for start, end in slots
            ]
        }
    )
