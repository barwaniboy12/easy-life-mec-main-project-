from pathlib import Path
from django.http import FileResponse
import json
from django.db import transaction
from django.contrib.auth import get_user_model
from django.views.decorators.http import require_POST
from django.views.decorators.csrf import csrf_protect
from django.http import JsonResponse
from django.views.decorators.http import require_GET
from django.views.decorators.cache import never_cache
from .models import WorkerApplication


@require_GET
@never_cache
def admin_applications(request):

    if not request.user.is_authenticated:
        return JsonResponse({"message": "Please log in."}, status=401)

    if not request.user.is_staff or request.user.role != "admin":
        return JsonResponse({"message": "Access denied."}, status=403)

    workers = (
        WorkerApplication.objects.select_related("applicant")
        .prefetch_related("documents")
        .order_by("-created_at")
    )

    applications = []

    for worker in workers:
        applications.append(
            {
                "id": worker.id,
                "applicant_id": worker.applicant_id,
                "full_name": worker.applicant.full_name,
                "email": worker.applicant.email,
                "phone": worker.phone,
                "location": worker.location,
                "services": worker.services,
                "years_experience": worker.years_experience,
                "description": worker.description,
                "verification_status": worker.verification_status,
                "created_at": worker.created_at.isoformat(),
                "has_id_card": bool(worker.id_card),
                "documents": [
                    {"id": document.id} for document in worker.documents.all()
                ],
            }
        )

    return JsonResponse({"applications": applications})


@require_POST
@csrf_protect
def review_application(request, application_id):

    if not request.user.is_authenticated:
        return JsonResponse({"message": "Please log in."}, status=401)

    if not request.user.is_staff or request.user.role != "admin":
        return JsonResponse({"message": "Access denied."}, status=403)

    try:
        data = json.loads(request.body)
    except ValueError:
        return JsonResponse({"message": "Invalid request."}, status=400)

    if not isinstance(data, dict):
        return JsonResponse({"message": "Invalid request."}, status=400)

    status = data.get("status")

    if status not in ["verified", "rejected"]:
        return JsonResponse({"message": "Invalid application status."}, status=400)

    with transaction.atomic():

        try:
            worker = WorkerApplication.objects.select_for_update().get(
                id=application_id
            )
        except WorkerApplication.DoesNotExist:
            return JsonResponse({"message": "Application not found."}, status=404)

        if worker.verification_status != "pending":
            return JsonResponse(
                {"message": "This application has already been reviewed."}, status=409
            )

        if status == "verified":

            User = get_user_model()

            applicant = User.objects.select_for_update().get(id=worker.applicant_id)

            if (
                not applicant.is_active
                or applicant.role != "customer"
                or applicant.is_staff
                or applicant.is_superuser
            ):
                return JsonResponse(
                    {"message": "This account cannot be approved."}, status=400
                )

            applicant.role = "worker"
            applicant.save(update_fields=["role"])

        worker.verification_status = status

        worker.save(update_fields=["verification_status", "updated_at"])

    return JsonResponse(
        {
            "message": (
                "Worker application approved successfully!"
                if status == "verified"
                else "Worker application rejected successfully!"
            ),
            "verification_status": status,
        }
    )


@require_GET
def download_document(request, application_id, document_id=None):

    if not request.user.is_authenticated:
        return JsonResponse({"message": "Please log in."}, status=401)

    if not request.user.is_staff or request.user.role != "admin":
        return JsonResponse({"message": "Access denied."}, status=403)

    try:
        worker = WorkerApplication.objects.get(id=application_id)
    except WorkerApplication.DoesNotExist:
        return JsonResponse({"message": "Application not found."}, status=404)

    if document_id is None:
        file = worker.id_card
        name = "Worker-ID-Card"

    else:
        document = worker.documents.filter(id=document_id).first()

        if document is None:
            return JsonResponse({"message": "Document not found."}, status=404)

        file = document.document
        name = f"Supporting-Document-{document_id}"

    if not file:
        return JsonResponse({"message": "File not found."}, status=404)

    try:
        extension = Path(file.name).suffix

        response = FileResponse(
            file.open("rb"),
            as_attachment=True,
            filename=name + extension,
            content_type="application/octet-stream",
        )

        response["X-Content-Type-Options"] = "nosniff"
        response["Cache-Control"] = "private, no-store"

        return response

    except OSError:
        return JsonResponse({"message": "File not found."}, status=404)
