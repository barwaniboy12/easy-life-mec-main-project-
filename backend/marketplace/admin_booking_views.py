"""Administrator-only booking management. Existing marketplace views are unchanged."""

from django.core.paginator import Paginator
from django.db import transaction
from django.http import JsonResponse
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import csrf_protect
from django.views.decorators.http import require_GET, require_POST

from .models import Booking, Notification, SERVICES, TASK_SIZES

PAGE_SIZE = 4
BOOKING_STATUSES = {"pending", "accepted", "rejected", "cancelled", "completed"}
CANCELLABLE_STATUSES = {"pending", "accepted"}


def admin_access_error(request):
    user = request.user
    if not user.is_authenticated:
        return JsonResponse({"message": "Please log in."}, status=401)
    if not user.is_active or not user.is_staff or user.role != "admin":
        return JsonResponse({"message": "Administrator access required."}, status=403)
    return None


def as_iso(value):
    return value.isoformat() if value is not None else None


def admin_booking_data(booking):
    provider = booking.provider
    provider_user = provider.user
    name = provider_user.full_name
    if provider.kind == "firm":
        application = getattr(provider_user, "firm_application", None)
        if application is not None:
            name = application.company_name

    return {
        "id": booking.id,
        "service": SERVICES.get(booking.service, booking.service),
        "customer": booking.customer.full_name,
        "customer_email": booking.customer.email,
        "provider": name,
        "provider_email": provider_user.email,
        "provider_kind": provider.kind,
        "status": booking.status,
        "scheduled_start": as_iso(getattr(booking, "scheduled_start", None)),
        "scheduled_end": as_iso(getattr(booking, "scheduled_end", None)),
        "created_at": as_iso(booking.created_at),
        "duration": TASK_SIZES.get(booking.task_size, booking.task_size),
        "city": booking.city,
        "area": booking.area,
        "street": booking.street,
        "way": booking.way,
        "house": booking.house,
        "description": booking.description,
        "hourly_rate": str(booking.hourly_rate),
        "actual_hours": (
            str(booking.actual_hours) if booking.actual_hours is not None else None
        ),
        "total_omr": str(booking.total_omr) if booking.total_omr is not None else None,
    }


@never_cache
@require_GET
def list_admin_bookings(request):
    denied = admin_access_error(request)
    if denied is not None:
        return denied

    status = request.GET.get("status", "all")
    if status != "all" and status not in BOOKING_STATUSES:
        return JsonResponse({"message": "Invalid booking status."}, status=400)

    bookings = Booking.objects.select_related(
        "customer", "provider__user", "provider__user__firm_application"
    ).order_by("-created_at", "-id")
    if status != "all":
        bookings = bookings.filter(status=status)

    paginator = Paginator(bookings, PAGE_SIZE)
    page = paginator.get_page(request.GET.get("page", 1))

    return JsonResponse(
        {
            "bookings": [admin_booking_data(booking) for booking in page.object_list],
            "page": page.number,
            "total_pages": paginator.num_pages,
            "total": paginator.count,
        }
    )


@never_cache
@require_POST
@csrf_protect
def cancel_admin_booking(request, booking_id):
    denied = admin_access_error(request)
    if denied is not None:
        return denied

    # Lock the booking row, so a concurrent cancellation, completion or rejection
    # cannot produce conflicting outcomes or duplicate notifications.
    with transaction.atomic():
        booking = Booking.objects.select_for_update().filter(id=booking_id).first()
        if booking is None:
            return JsonResponse({"message": "Booking not found."}, status=404)
        if booking.status not in CANCELLABLE_STATUSES:
            return JsonResponse(
                {"message": "Only pending or accepted bookings can be cancelled."},
                status=409,
            )

        booking.status = "cancelled"
        booking.save(update_fields=["status", "updated_at"])

        message = f"Booking #{booking.id} was cancelled by an administrator."
        # Deliberately retain the booking record and notify both participants.
        for user_id in {booking.customer_id, booking.provider.user_id}:
            Notification.objects.create(
                user_id=user_id,
                booking=booking,
                title="Booking cancelled",
                message=message,
            )

        updated = admin_booking_data(booking)

    return JsonResponse(
        {"message": "Booking cancelled successfully.", "booking": updated}
    )
