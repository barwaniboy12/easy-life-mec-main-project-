import json

from django.contrib.auth import get_user_model
from django.test import Client, TestCase


class AccountTests(TestCase):
    def setUp(self):
        self.client = Client(enforce_csrf_checks=True)
        self.password = "Demo!Password923"
        self.registration = {
            "full_name": "Sample Customer",
            "email": "sample@example.test",
            "phone": "91234567",
            "password": self.password,
            "confirm_password": self.password,
        }

    def post(self, path, data, csrf=True):
        headers = {}
        if csrf:
            headers["HTTP_X_CSRFTOKEN"] = self.client.get("/api/accounts/csrf/").json()[
                "csrfToken"
            ]
        return self.client.post(
            path, data=json.dumps(data), content_type="application/json", **headers
        )

    def test_register_login_logout(self):
        response = self.post("/api/accounts/register/", self.registration)
        self.assertEqual(response.status_code, 201, response.content)
        user = get_user_model().objects.get(email=self.registration["email"])
        self.assertEqual(user.phone, "+96891234567")
        self.assertTrue(user.check_password(self.password))
        self.assertEqual(user.role, "customer")
        self.assertEqual(
            self.post(
                "/api/accounts/login/", {"email": user.email, "password": "incorrect"}
            ).status_code,
            401,
        )
        self.assertEqual(
            self.post(
                "/api/accounts/login/",
                {"email": user.email, "password": self.password},
                csrf=False,
            ).status_code,
            403,
        )
        self.assertEqual(
            self.post(
                "/api/accounts/login/", {"email": user.email, "password": self.password}
            ).status_code,
            200,
        )
        self.assertEqual(
            self.client.get("/api/accounts/me/").json()["phone"], "+96891234567"
        )
        self.assertEqual(self.post("/api/accounts/logout/", {}).status_code, 200)
        self.assertEqual(self.client.get("/api/accounts/me/").status_code, 401)

    def test_registration_validation(self):
        for changes in [
            {"phone": "90000000"},
            {"full_name": "123"},
            {"confirm_password": "other password"},
        ]:
            with self.subTest(changes=changes):
                response = self.post(
                    "/api/accounts/register/", {**self.registration, **changes}
                )
                self.assertEqual(response.status_code, 400)
        self.assertFalse(
            get_user_model().objects.filter(email=self.registration["email"]).exists()
        )

    def test_admin_edit_and_deactivate(self):
        User = get_user_model()
        user = User.objects.create_user(
            email="test@example.test", password=self.password, full_name="Test User"
        )
        admin = User.objects.create_superuser(
            email="admin@example.test", password=self.password, full_name="Admin"
        )
        self.client.force_login(user)
        self.assertEqual(
            self.client.get("/api/accounts/admin/accounts/").status_code, 403
        )
        self.client.force_login(admin)
        csrf = self.client.get("/api/accounts/csrf/").json()["csrfToken"]
        path = f"/api/accounts/admin/accounts/{user.id}/"
        self.assertEqual(
            self.client.patch(
                path,
                data=json.dumps({"role": "worker"}),
                content_type="application/json",
                HTTP_X_CSRFTOKEN=csrf,
            ).status_code,
            400,
        )
        self.assertEqual(
            self.client.patch(
                path,
                data=json.dumps({"full_name": "Updated User", "email": user.email}),
                content_type="application/json",
                HTTP_X_CSRFTOKEN=csrf,
            ).status_code,
            200,
        )
        self.assertEqual(
            self.client.delete(path, HTTP_X_CSRFTOKEN=csrf).status_code, 200
        )
        user.refresh_from_db()
        self.assertEqual(user.full_name, "Updated User")
        self.assertFalse(user.is_active)
        self.assertEqual(user.role, "customer")
