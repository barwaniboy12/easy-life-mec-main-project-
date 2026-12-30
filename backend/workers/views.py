from django.views.decorators.http import require_GET
from django.views.decorators.cache import never_cache

from pathlib import Path
from uuid import uuid4

from django.http import JsonResponse
from django.db import transaction, IntegrityError
from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.views.decorators.http import require_POST
from django.views.decorators.csrf import csrf_protect

from firms.forms import validate_document
from .forms import WorkerApplicationForm
from .models import WorkerApplication, WorkerDocument


def document_name(file):
    return uuid4().hex + Path(file.name).suffix.lower()


def cleanup_files(saved_files):
    for storage, name in saved_files:
        try:
            storage.delete(name)
        except OSError:
            pass


@require_POST
@csrf_protect
def submit_application(request):

    if not request.user.is_authenticated:
        return JsonResponse({"message": "Please log in first."}, status=401)

    if request.user.role != "customer":
        return JsonResponse(
            {"message": "Only customer accounts can apply."}, status=403
        )

    if WorkerApplication.objects.filter(applicant=request.user).exists():
        return JsonResponse(
            {"message": "You have already submitted an application."}, status=409
        )

    form = WorkerApplicationForm(request.POST, request.FILES)

    if not form.is_valid():
        return JsonResponse(
            {
                "message": "Please check your application details.",
                "errors": form.errors.get_json_data(),
            },
            status=400,
        )

    certificates = request.FILES.getlist("certificates")

    if len(certificates) > 5:
        return JsonResponse(
            {"message": "You can upload a maximum of 5 certificates."}, status=400
        )

    try:
        for certificate in certificates:
            validate_document(certificate)
    except ValidationError as error:
        return JsonResponse({"message": " ".join(error.messages)}, status=400)

    data = form.cleaned_data

    total_size = data["idCard"].size + sum(file.size for file in certificates)

    if total_size > 30 * 1024 * 1024:
        return JsonResponse(
            {"message": "The total upload size cannot exceed 30 MB."}, status=400
        )

    saved_files = []

    try:
        with transaction.atomic():

            User = get_user_model()

            applicant = User.objects.select_for_update().get(id=request.user.id)

            if (
                not applicant.is_active
                or applicant.role != "customer"
                or applicant.is_staff
                or applicant.is_superuser
            ):
                return JsonResponse(
                    {"message": "This account cannot apply."}, status=403
                )

            if WorkerApplication.objects.filter(applicant=applicant).exists():
                return JsonResponse(
                    {"message": "You have already applied."}, status=409
                )

            worker = WorkerApplication(
                applicant=applicant,
                phone=data["phone"],
                location=data["location"],
                services=data["services"],
                years_experience=data["yearsExperience"],
                description=data["description"],
                verification_status="pending",
            )

            id_card = data["idCard"]

            worker.id_card.save(document_name(id_card), id_card, save=False)

            saved_files.append((worker.id_card.storage, worker.id_card.name))

            worker.save()

            for certificate in certificates:

                supporting_document = WorkerDocument(worker=worker)

                supporting_document.document.save(
                    document_name(certificate), certificate, save=False
                )

                saved_files.append(
                    (
                        supporting_document.document.storage,
                        supporting_document.document.name,
                    )
                )

                supporting_document.save()

    except IntegrityError:
        cleanup_files(saved_files)

        return JsonResponse(
            {"message": "Unable to submit a duplicate application."}, status=409
        )

    except Exception:
        cleanup_files(saved_files)
        raise

    return JsonResponse(
        {
            "message": "Worker application submitted successfully!",
            "application_id": worker.id,
            "status": worker.verification_status,
        },
        status=201,
    )


@require_GET
@never_cache
def application_status(request):

    if not request.user.is_authenticated:
        return JsonResponse({"message": "Please log in."}, status=401)

    worker = WorkerApplication.objects.filter(applicant=request.user).first()

    return JsonResponse(
        {
            "account": {
                "full_name": request.user.full_name,
                "email": request.user.email,
                "phone": request.user.phone,
            },
            "application": (
                {
                    "verification_status": worker.verification_status,
                    "created_at": worker.created_at.isoformat(),
                }
                if worker
                else None
            ),
        }
    )


@require_GET
@never_cache
def application_status(request):

    if not request.user.is_authenticated:
        return JsonResponse({"message": "Please log in."}, status=401)

    worker = WorkerApplication.objects.filter(applicant=request.user).first()

    return JsonResponse(
        {
            "account": {
                "full_name": request.user.full_name,
                "email": request.user.email,
                "phone": getattr(request.user, "phone", "") or "",
            },
            "application": (
                {
                    "verification_status": worker.verification_status,
                    "created_at": worker.created_at.isoformat(),
                }
                if worker
                else None
            ),
        }
    )
