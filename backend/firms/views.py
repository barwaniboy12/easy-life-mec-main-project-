from django.views.decorators.http import require_GET
from django.views.decorators.cache import never_cache
from pathlib import Path
from uuid import uuid4

from django.http import JsonResponse
from django.db import transaction, IntegrityError
from django.core.exceptions import ValidationError
from django.views.decorators.http import require_POST
from django.views.decorators.csrf import csrf_protect

from .forms import FirmApplicationForm, validate_document
from .models import MaintenanceFirm, FirmDocument


def document_name(file):
    return uuid4().hex + Path(file.name).suffix.lower()


@require_POST
@csrf_protect
def submit_application(request):

    if not request.user.is_authenticated:
        return JsonResponse(
            {"message": "Please log in before submitting an application."}, status=401
        )

    if request.user.role != "customer":
        return JsonResponse(
            {"message": "Only customer accounts can submit new firm applications."},
            status=403,
        )

    if MaintenanceFirm.objects.filter(applicant=request.user).exists():
        return JsonResponse(
            {"message": "You have already submitted a firm application."}, status=409
        )

    form = FirmApplicationForm(request.POST, request.FILES)

    if not form.is_valid():
        return JsonResponse(
            {
                "message": "Please check your application details.",
                "errors": form.errors.get_json_data(),
            },
            status=400,
        )

    data = form.cleaned_data
    email = data["email"].lower()
    cr_number = data["crNumber"].upper()

    if MaintenanceFirm.objects.filter(cr_number__iexact=cr_number).exists():
        return JsonResponse(
            {"message": "This CR number is already registered."}, status=409
        )

    if MaintenanceFirm.objects.filter(email__iexact=email).exists():
        return JsonResponse(
            {"message": "This company email is already registered."}, status=409
        )

    licences = request.FILES.getlist("licences")

    if len(licences) > 5:
        return JsonResponse(
            {"message": "You can upload a maximum of five additional documents."},
            status=400,
        )

    try:
        for licence in licences:
            validate_document(licence)
    except ValidationError as error:
        return JsonResponse({"message": " ".join(error.messages)}, status=400)

    total_size = data["crCertificate"].size + sum(licence.size for licence in licences)

    if total_size > 30 * 1024 * 1024:
        return JsonResponse(
            {"message": "The total document size cannot exceed 30 MB."}, status=400
        )

    saved_files = []

    try:
        with transaction.atomic():

            firm = MaintenanceFirm(
                applicant=request.user,
                company_name=data["companyName"],
                email=email,
                phone=data["phone"],
                cr_number=cr_number,
                location=data["location"],
                services=data["services"],
                description=data["description"],
                verification_status="pending",
            )

            certificate = data["crCertificate"]

            firm.cr_certificate.save(
                document_name(certificate), certificate, save=False
            )

            saved_files.append(firm.cr_certificate)
            firm.save()

            for licence in licences:
                document = FirmDocument(firm=firm)

                document.document.save(document_name(licence), licence, save=False)

                saved_files.append(document.document)
                document.save()

    except IntegrityError:
        for file in saved_files:
            file.delete(save=False)

        return JsonResponse(
            {"message": "An application with these details already exists."}, status=409
        )

    except Exception:
        for file in saved_files:
            file.delete(save=False)

        raise

    return JsonResponse(
        {
            "message": "Application submitted successfully!",
            "application_id": firm.id,
            "status": firm.verification_status,
        },
        status=201,
    )


@require_GET
@never_cache
def application_status(request):

    if not request.user.is_authenticated:
        return JsonResponse({"message": "Please log in."}, status=401)

    firm = MaintenanceFirm.objects.filter(applicant=request.user).first()

    if firm is None:
        return JsonResponse({"application": None})

    return JsonResponse(
        {
            "application": {
                "company_name": firm.company_name,
                "verification_status": firm.verification_status,
                "created_at": firm.created_at.isoformat(),
            }
        }
    )


@require_GET
@never_cache
def application_status(request):

    if not request.user.is_authenticated:
        return JsonResponse({"message": "Please log in."}, status=401)

    firm = MaintenanceFirm.objects.filter(applicant=request.user).first()

    if firm is None:
        return JsonResponse({"application": None})

    return JsonResponse(
        {
            "application": {
                "company_name": firm.company_name,
                "verification_status": firm.verification_status,
                "created_at": firm.created_at.isoformat(),
            }
        }
    )
