from django.contrib.auth import logout
from django.views.decorators.cache import never_cache
import json
from django.contrib.auth import authenticate, login
from django.http import JsonResponse
from django.middleware.csrf import get_token
from django.views.decorators.csrf import csrf_protect, ensure_csrf_cookie
from django.views.decorators.http import require_GET, require_POST
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework import status

from .serializers import RegisterSerializer
from .phone_validation import existing_omani_phone


@api_view(["POST"])
@permission_classes([AllowAny])
def register(request):

    serializer = RegisterSerializer(data=request.data)

    serializer.is_valid(raise_exception=True)
    serializer.save()

    return Response(
        {"message": "Account created successfully!"}, status=status.HTTP_201_CREATED
    )


@require_GET
@ensure_csrf_cookie
def csrf_token(request):
    return JsonResponse({"csrfToken": get_token(request)})


@require_POST
@csrf_protect
def login_user(request):
    try:
        data = json.loads(request.body)
    except (ValueError, UnicodeDecodeError):
        return JsonResponse({"message": "Invalid request."}, status=400)

    if not isinstance(data, dict):
        return JsonResponse({"message": "Invalid request."}, status=400)

    email = data.get("email", "")
    password = data.get("password", "")

    if not isinstance(email, str) or not isinstance(password, str):
        return JsonResponse({"message": "Invalid login details."}, status=400)

    user = authenticate(request, email=email.strip().lower(), password=password)

    if user is None:
        return JsonResponse({"message": "Invalid email or password."}, status=401)

    login(request, user)

    return JsonResponse(
        {"message": "Login successful!", "full_name": user.full_name, "role": user.role}
    )


@require_GET
@never_cache
def current_user(request):
    if not request.user.is_authenticated:
        return JsonResponse({"message": "Not logged in."}, status=401)

    return JsonResponse(
        {
            "id": request.user.id,
            "full_name": request.user.full_name,
            "email": request.user.email,
            "phone": existing_omani_phone(request.user.phone) or "",
            "role": request.user.role,
        }
    )


@require_POST
@csrf_protect
@never_cache
def logout_user(request):
    logout(request)

    return JsonResponse({"message": "Logged out successfully!"})
