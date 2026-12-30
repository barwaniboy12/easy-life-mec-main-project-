from .admin_views import list_accounts, manage_account
from django.urls import path
from .views import register, login_user, csrf_token, current_user, logout_user

urlpatterns = [
    path("register/", register, name="register"),
    path("login/", login_user, name="login"),
    path("csrf/", csrf_token, name="csrf"),
    path("me/", current_user, name="current_user"),
    path("logout/", logout_user, name="logout"),
    path("admin/accounts/", list_accounts, name="list_accounts"),
    path("admin/accounts/<int:account_id>/", manage_account, name="manage_account"),
]
