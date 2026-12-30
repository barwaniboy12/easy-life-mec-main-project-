import json
from django.core.validators import validate_email
from django.core.exceptions import ValidationError
from django.db import IntegrityError
from django.views.decorators.csrf import csrf_protect
from django.views.decorators.http import require_http_methods
from django.contrib.auth import get_user_model
from django.http import JsonResponse
from django.views.decorators.http import require_GET
from django.views.decorators.cache import never_cache

User = get_user_model()


@require_GET
@never_cache
def list_accounts(request):

    if not request.user.is_authenticated:
        return JsonResponse({"message": "Please log in."}, status=401)

    if not request.user.is_staff or request.user.role != "admin":
        return JsonResponse({"message": "Access denied."}, status=403)

    accounts = (
        User.objects.filter(role__in=["customer", "worker", "firm"])
        .order_by("-date_joined")
        .values("id", "full_name", "email", "role", "is_active")
    )

    return JsonResponse({"accounts": list(accounts)})


@require_http_methods(["PATCH", "DELETE"])
@csrf_protect
@never_cache
def manage_account(request, account_id):

    if not request.user.is_authenticated:
        return JsonResponse({"message": "Please log in."}, status=401)

    if not request.user.is_staff or request.user.role != "admin":
        return JsonResponse({"message": "Access denied."}, status=403)

    account = User.objects.filter(
        id=account_id,
        role__in=["customer", "worker", "firm"],
        is_superuser=False,
        is_staff=False,
        is_active=True,
    ).first()

    if account is None:
        return JsonResponse({"message": "Account not found."}, status=404)

    # Deactivate account
    if request.method == "DELETE":
        account.is_active = False
        account.save(update_fields=["is_active"])

        return JsonResponse({"message": "Account deactivated successfully!"})

    # Edit account
    try:
        data = json.loads(request.body)
    except (ValueError, UnicodeDecodeError):
        return JsonResponse({"message": "Invalid request."}, status=400)

    if not isinstance(data, dict):
        return JsonResponse({"message": "Invalid account details."}, status=400)

    if "role" in data:
        return JsonResponse(
            {
                "message": "Account roles are assigned through application approval and cannot be changed manually."
            },
            status=400,
        )

    full_name = data.get("full_name", "")
    email = data.get("email", "")

    if not all(isinstance(value, str) for value in [full_name, email]):
        return JsonResponse({"message": "Invalid account details."}, status=400)

    full_name = full_name.strip()
    email = email.strip().lower()

    if not full_name or len(full_name) > 100:
        return JsonResponse({"message": "Enter a valid full name."}, status=400)

    try:
        validate_email(email)
        if len(email) > 254:
            raise ValidationError("Email is too long.")
    except ValidationError:
        return JsonResponse({"message": "Enter a valid email address."}, status=400)

    if User.objects.filter(email__iexact=email).exclude(id=account.id).exists():
        return JsonResponse(
            {"message": "This email is already registered."}, status=400
        )

    account.full_name = full_name
    account.email = email

    try:
        account.save(update_fields=["full_name", "email"])
    except IntegrityError:
        return JsonResponse(
            {"message": "Unable to save account. Check the email address."}, status=400
        )

    return JsonResponse(
        {
            "message": "Account updated successfully!",
            "account": {
                "id": account.id,
                "full_name": account.full_name,
                "email": account.email,
                "role": account.role,
                "is_active": account.is_active,
            },
        }
    )
