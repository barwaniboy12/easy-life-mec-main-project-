from django.urls import path
from . import views

from .admin_booking_views import list_admin_bookings, cancel_admin_booking

urlpatterns = [
    path("admin/bookings/", list_admin_bookings),
    path("admin/bookings/<int:booking_id>/cancel/", cancel_admin_booking),
    path("profile/", views.own_profile),
    path("profile/photos/", views.upload_photo),
    path("profile/photos/<int:photo_id>/delete/", views.delete_photo),
    path("photos/<int:photo_id>/", views.view_photo),
    path("providers/", views.matching_profiles),
    path("providers/<int:profile_id>/slots/", views.available_slots),
    path("bookings/", views.bookings),
    path("bookings/<int:booking_id>/action/", views.booking_action),
    path("bookings/<int:booking_id>/photo/", views.booking_photo),
    path("bookings/<int:booking_id>/review/", views.create_review),
    path("dashboard/", views.provider_dashboard),
    path("notifications/", views.notifications),
    path("notifications/read/", views.mark_notifications_read),
]
