from django.urls import path
from .views import submit_application, application_status
from .admin_views import admin_applications, review_application, download_document

urlpatterns = [
    path("apply/", submit_application, name="submit_application"),
    path("status/", application_status, name="application_status"),
    path("admin/applications/", admin_applications, name="admin_applications"),
    path(
        "admin/applications/<int:application_id>/review/",
        review_application,
        name="review_application",
    ),
    path(
        "admin/applications/<int:application_id>/certificate/",
        download_document,
        name="download_certificate",
    ),
    path(
        "admin/applications/<int:application_id>/documents/<int:document_id>/",
        download_document,
        name="download_document",
    ),
]
