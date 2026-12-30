from django.urls import path
from .views import submit_application, application_status
from .admin_views import admin_applications, review_application, download_document

urlpatterns = [
    path("apply/", submit_application, name="worker_apply"),
    path("status/", application_status, name="worker_status"),
    path("admin/applications/", admin_applications, name="worker_admin_applications"),
    path(
        "admin/applications/<int:application_id>/review/",
        review_application,
        name="worker_review_application",
    ),
    path(
        "admin/applications/<int:application_id>/id-card/",
        download_document,
        name="worker_download_id",
    ),
    path(
        "admin/applications/<int:application_id>/documents/<int:document_id>/",
        download_document,
        name="worker_download_document",
    ),
]
