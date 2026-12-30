from pathlib import Path
from django.http import FileResponse
import json
from django.db import transaction
from django.contrib.auth import get_user_model
from django.views.decorators.http import require_POST
from django.views.decorators.csrf import csrf_protect
from django.http import JsonResponse
from django.views.decorators.http import require_GET
from .models import MaintenanceFirm


@require_GET
def admin_applications(request):

    if not request.user.is_authenticated:
        return JsonResponse({"message": "Please log in."}, status=401)

    if not request.user.is_staff or request.user.role != "admin":
        return JsonResponse({"message": "Access denied."}, status=403)

    firms = (
        MaintenanceFirm.objects.select_related("applicant")
        .prefetch_related("documents")
        .order_by("-created_at")
    )

    applications = []

    for firm in firms:
        applications.append(
            {
                "id": firm.id,
                "company_name": firm.company_name,
                "email": firm.email,
                "phone": firm.phone,
                "cr_number": firm.cr_number,
                "location": firm.location,
                "services": firm.services,
                "description": firm.description,
                "verification_status": firm.verification_status,
                "created_at": firm.created_at.isoformat(),
                "applicant_id": firm.applicant_id,
                "has_cr_certificate": bool(firm.cr_certificate),
                "documents": [{"id": document.id} for document in firm.documents.all()],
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
            firm = MaintenanceFirm.objects.select_for_update().get(id=application_id)
        except MaintenanceFirm.DoesNotExist:
            return JsonResponse({"message": "Application not found."}, status=404)

        if firm.verification_status != "pending":
            return JsonResponse(
                {"message": "This application has already been reviewed."}, status=409
            )

        if status == "verified":

            User = get_user_model()

            applicant = User.objects.select_for_update().get(id=firm.applicant_id)

            if (
                not applicant.is_active
                or applicant.role != "customer"
                or applicant.is_staff
                or applicant.is_superuser
            ):
                return JsonResponse(
                    {"message": "This account cannot be approved."}, status=400
                )

            applicant.role = "firm"
            applicant.save(update_fields=["role"])

        firm.verification_status = status
        firm.save(update_fields=["verification_status", "updated_at"])

    return JsonResponse(
        {
            "message": (
                "Application approved successfully!"
                if status == "verified"
                else "Application rejected successfully!"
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
        firm = MaintenanceFirm.objects.get(id=application_id)
    except MaintenanceFirm.DoesNotExist:
        return JsonResponse({"message": "Application not found."}, status=404)

    if document_id is None:
        file = firm.cr_certificate
        name = "CR-Certificate"
    else:
        document = firm.documents.filter(id=document_id).first()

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
