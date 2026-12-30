from datetime import datetime, time, timedelta
from decimal import Decimal
import io
import json
import tempfile

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import Client, TestCase, override_settings
from django.utils import timezone
from PIL import Image

from firms.models import MaintenanceFirm
from workers.models import WorkerApplication
from .models import Booking, Notification, ProviderProfile, Review, ProviderPhoto
from .views import OMAN_TZ


def jpg(name="sample.jpg"):
    buffer = io.BytesIO()
    Image.new("RGB", (40, 40), "#b9e5ff").save(buffer, "JPEG")
    return SimpleUploadedFile(name, buffer.getvalue(), content_type="image/jpeg")


class MarketplaceTests(TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.media = override_settings(MEDIA_ROOT=self.tmp.name)
        self.media.enable()
        self.addCleanup(self.media.disable)
        # Pick the next Sunday in Oman so booking fixtures are never in the past.
        today = timezone.now().astimezone(OMAN_TZ).date()
        self.booking_day = today + timedelta(days=(6 - today.weekday()) % 7 or 7)
        User = get_user_model()
        self.customer = User.objects.create_user(
            email="customer@example.test",
            password="Test12345!",
            full_name="Customer",
            phone="+96891234567",
        )
        self.other = User.objects.create_user(
            email="other@example.test", password="Test12345!", full_name="Other"
        )
        self.worker = User.objects.create_user(
            email="worker@example.test",
            password="Test12345!",
            full_name="Worker",
            role="worker",
        )
        self.firm = User.objects.create_user(
            email="firm@example.test",
            password="Test12345!",
            full_name="Firm owner",
            role="firm",
        )
        self.unverified = User.objects.create_user(
            email="unverified@example.test",
            password="Test12345!",
            full_name="Unverified",
            role="worker",
        )
        self.admin = User.objects.create_superuser(
            email="admin@example.test", password="Test12345!", full_name="Admin"
        )
        WorkerApplication.objects.create(
            applicant=self.worker,
            phone="91234567",
            location="Muscat",
            services="Plumbing",
            years_experience=5,
            description="Repairs",
            id_card="test.pdf",
            verification_status="verified",
        )
        WorkerApplication.objects.create(
            applicant=self.unverified,
            phone="91234568",
            location="Muscat",
            services="Plumbing",
            years_experience=5,
            description="Repairs",
            id_card="test.pdf",
            verification_status="pending",
        )
        MaintenanceFirm.objects.create(
            applicant=self.firm,
            company_name="Sample firm",
            email="company@example.test",
            phone="91234567",
            cr_number="1234567",
            location="Muscat",
            services="Plumbing",
            description="Repairs",
            cr_certificate="test.pdf",
            verification_status="verified",
        )
        self.wprofile = ProviderProfile.objects.create(
            user=self.worker,
            kind="worker",
            description="Work",
            location="Muscat",
            services=["plumbing"],
            years_experience=5,
            hourly_rate=Decimal("5.000"),
            available_days=["Sun"],
            working_start=time(8),
            working_end=time(17),
            published=True,
        )
        self.fprofile = ProviderProfile.objects.create(
            user=self.firm,
            kind="firm",
            description="Work",
            location="Muscat",
            services=["plumbing"],
            years_experience=5,
            hourly_rate=Decimal("10.000"),
            available_days=["Sun"],
            working_start=time(8),
            working_end=time(17),
            published=True,
        )
        ProviderProfile.objects.create(
            user=self.unverified,
            kind="worker",
            description="Work",
            location="Muscat",
            services=["plumbing"],
            years_experience=5,
            hourly_rate=Decimal("5.000"),
            available_days=["Sun"],
            working_start=time(8),
            working_end=time(17),
            published=True,
        )
        self.client = Client(enforce_csrf_checks=True)

    def login_as(self, user):
        self.client.logout()
        self.client.force_login(user)
        self.csrf = self.client.get("/api/accounts/csrf/").json()["csrfToken"]

    def post(self, path, data):
        return self.client.post(
            path,
            data=json.dumps(data),
            content_type="application/json",
            HTTP_X_CSRFTOKEN=self.csrf,
        )

    def book(self, profile=None, size="small", photo=False, start_hour=8, **overrides):
        profile = profile or self.wprofile
        data = {
            "provider_id": profile.id,
            "service": "plumbing",
            "taskSize": size,
            "city": "Muscat",
            "area": "Test area",
            "street": "Example street",
            "way": "100",
            "house": "12",
            "description": "Fix a leak",
            "expected_rate": str(profile.hourly_rate),
            "scheduled_start": datetime.combine(
                self.booking_day, time(start_hour), tzinfo=OMAN_TZ
            ).isoformat(),
        }
        data.update(overrides)
        if photo:
            data["photo"] = jpg()
        return self.client.post(
            "/api/marketplace/bookings/", data, HTTP_X_CSRFTOKEN=self.csrf
        )

    def test_matching_and_eligibility(self):
        self.login_as(self.customer)
        small = self.client.get(
            "/api/marketplace/providers/?service=plumbing&task_size=small"
        ).json()["profiles"]
        large = self.client.get(
            "/api/marketplace/providers/?service=plumbing&task_size=large"
        ).json()["profiles"]
        self.assertEqual([p["id"] for p in small], [self.wprofile.id])
        self.assertEqual([p["id"] for p in large], [self.fprofile.id])
        self.assertEqual(
            self.client.get(
                "/api/marketplace/providers/?service=painting&task_size=small"
            ).json()["profiles"],
            [],
        )
        self.assertEqual(self.book(self.fprofile, "small").status_code, 409)
        self.assertEqual(self.book(self.wprofile, "large").status_code, 409)
        self.wprofile.published = False
        self.wprofile.save()
        self.assertEqual(self.book().status_code, 409)

    def test_profile_authorization_validation_photos(self):
        self.login_as(self.customer)
        self.assertEqual(self.client.get("/api/marketplace/profile/").status_code, 403)
        self.login_as(self.unverified)
        self.assertEqual(self.client.get("/api/marketplace/profile/").status_code, 403)
        self.login_as(self.worker)
        data = {
            "description": "Updated",
            "location": "Muscat",
            "services": ["plumbing"],
            "years_experience": 5,
            "hourly_rate": "7.250",
            "available_days": ["Sun", "Mon"],
            "availability": "8–5",
            "working_start": "08:00",
            "working_end": "17:00",
            "published": True,
        }
        self.assertEqual(self.post("/api/marketplace/profile/", data).status_code, 200)
        self.wprofile.refresh_from_db()
        self.assertEqual(self.wprofile.hourly_rate, Decimal("7.250"))
        self.assertEqual(
            self.post(
                "/api/marketplace/profile/", {**data, "hourly_rate": "-5"}
            ).status_code,
            400,
        )
        self.assertEqual(
            self.client.post(
                "/api/marketplace/profile/photos/",
                {
                    "kind": "portrait",
                    "image": SimpleUploadedFile("fake.jpg", b"not image"),
                },
                HTTP_X_CSRFTOKEN=self.csrf,
            ).status_code,
            400,
        )
        upload = self.client.post(
            "/api/marketplace/profile/photos/",
            {"kind": "portrait", "image": jpg()},
            HTTP_X_CSRFTOKEN=self.csrf,
        )
        self.assertEqual(upload.status_code, 201)
        photo = ProviderPhoto.objects.get(profile=self.wprofile)
        self.login_as(self.other)
        response = self.client.get(f"/api/marketplace/photos/{photo.id}/")
        self.assertEqual(response.status_code, 200)
        response.close()
        self.assertEqual(
            self.post(
                f"/api/marketplace/profile/photos/{photo.id}/delete/", {}
            ).status_code,
            403,
        )
        self.wprofile.published = False
        self.wprofile.save()
        self.assertEqual(
            self.client.get(f"/api/marketplace/photos/{photo.id}/").status_code, 404
        )

    def test_booking_lifecycle_privacy_notifications_and_review(self):
        self.login_as(self.customer)
        self.assertEqual(
            self.client.post("/api/marketplace/bookings/", {}).status_code, 403
        )
        res = self.book(photo=True)
        self.assertEqual(res.status_code, 201, res.content)
        data = res.json()["booking"]
        b = Booking.objects.get(id=data["id"])
        self.assertEqual(b.hourly_rate, Decimal("5.000"))
        self.assertEqual(
            Notification.objects.filter(user=self.worker, is_read=False).count(), 1
        )
        self.login_as(self.other)
        self.assertEqual(
            self.client.get("/api/marketplace/bookings/?view=customer").json()[
                "bookings"
            ],
            [],
        )
        self.assertEqual(
            self.post(
                f"/api/marketplace/bookings/{b.id}/action/", {"action": "cancel"}
            ).status_code,
            404,
        )
        self.assertEqual(
            self.client.get(f"/api/marketplace/bookings/{b.id}/photo/").status_code, 404
        )
        self.login_as(self.firm)
        self.assertEqual(
            self.post(
                f"/api/marketplace/bookings/{b.id}/action/", {"action": "accept"}
            ).status_code,
            404,
        )
        self.login_as(self.worker)
        listing = self.client.get("/api/marketplace/bookings/?view=provider").json()[
            "bookings"
        ]
        self.assertEqual(listing[0]["customer_phone"], "+96891234567")
        self.assertIsNone(listing[0]["house"])
        self.assertFalse(listing[0]["address_visible"])
        self.assertEqual(
            self.client.get("/api/marketplace/notifications/").json()["unread"], 1
        )
        self.assertEqual(
            self.post("/api/marketplace/notifications/read/", {}).status_code, 200
        )
        self.assertEqual(
            self.client.get("/api/marketplace/notifications/").json()["unread"], 0
        )
        accepted = self.post(
            f"/api/marketplace/bookings/{b.id}/action/", {"action": "accept"}
        )
        self.assertEqual(accepted.status_code, 200)
        self.assertEqual(accepted.json()["booking"]["house"], "12")
        self.assertEqual(
            self.post(
                f"/api/marketplace/bookings/{b.id}/action/", {"action": "accept"}
            ).status_code,
            409,
        )
        self.assertEqual(
            self.post(
                f"/api/marketplace/bookings/{b.id}/action/",
                {"action": "complete", "actual_hours": "2.5"},
            ).status_code,
            200,
        )
        b.refresh_from_db()
        self.assertEqual(b.total_omr, Decimal("12.500"))
        self.assertEqual(
            self.client.get("/api/marketplace/dashboard/").json()["stats"]["completed"],
            1,
        )
        self.login_as(self.customer)
        self.assertEqual(
            self.post(
                f"/api/marketplace/bookings/{b.id}/review/",
                {"rating": 5, "comment": "Great job"},
            ).status_code,
            201,
        )
        self.assertEqual(
            self.post(
                f"/api/marketplace/bookings/{b.id}/review/", {"rating": 5}
            ).status_code,
            409,
        )
        self.assertEqual(Review.objects.count(), 1)
        self.assertEqual(Notification.objects.filter(user=self.customer).count(), 2)
        self.login_as(self.worker)
        self.assertEqual(
            len(self.client.get("/api/marketplace/dashboard/").json()["reviews"]), 1
        )
        self.assertEqual(
            Notification.objects.filter(
                user=self.worker, title="New customer review"
            ).count(),
            1,
        )

    def test_firm_reject_and_customer_cancel(self):
        self.login_as(self.customer)
        first = self.book(self.fprofile, "large").json()["booking"]["id"]
        second = self.book(self.fprofile, "large", start_hour=12).json()["booking"][
            "id"
        ]
        self.assertEqual(
            self.post(
                f"/api/marketplace/bookings/{second}/action/", {"action": "cancel"}
            ).status_code,
            200,
        )
        self.login_as(self.firm)
        self.assertEqual(
            self.post(
                f"/api/marketplace/bookings/{first}/action/", {"action": "reject"}
            ).status_code,
            200,
        )
        self.assertEqual(
            self.post(
                f"/api/marketplace/bookings/{second}/action/", {"action": "accept"}
            ).status_code,
            409,
        )
        self.assertEqual(Booking.objects.get(id=first).status, "rejected")
        self.assertEqual(Booking.objects.get(id=second).status, "cancelled")

    def test_approval_then_profile(self):
        self.login_as(self.other)
        data = {
            "phone": "91234567",
            "location": "Muscat",
            "services": "Painting",
            "yearsExperience": 3,
            "description": "Painter",
            "idCard": SimpleUploadedFile("test.pdf", b"%PDF-test"),
        }
        self.assertEqual(
            self.client.post(
                "/api/workers/apply/", data, HTTP_X_CSRFTOKEN=self.csrf
            ).status_code,
            201,
        )
        application = WorkerApplication.objects.get(applicant=self.other)
        self.login_as(self.admin)
        self.assertEqual(
            self.post(
                f"/api/workers/admin/applications/{application.id}/review/",
                {"status": "verified"},
            ).status_code,
            200,
        )
        self.other.refresh_from_db()
        self.assertEqual(self.other.role, "worker")
        self.login_as(self.other)
        self.assertEqual(self.client.get("/api/marketplace/profile/").status_code, 200)
        self.assertEqual(
            self.client.get("/api/workers/status/").json()["application"][
                "verification_status"
            ],
            "verified",
        )

    def test_firm_approval_then_profile(self):
        self.login_as(self.other)
        data = {
            "companyName": "Another Firm",
            "email": "otherfirm@example.test",
            "phone": "91234567",
            "crNumber": "7654321",
            "location": "Muscat",
            "services": "Painting",
            "description": "Maintenance",
            "crCertificate": SimpleUploadedFile("test.pdf", b"%PDF-test"),
        }
        self.assertEqual(
            self.client.post(
                "/api/firms/apply/", data, HTTP_X_CSRFTOKEN=self.csrf
            ).status_code,
            201,
        )
        application = MaintenanceFirm.objects.get(applicant=self.other)
        self.login_as(self.admin)
        self.assertEqual(
            self.post(
                f"/api/firms/admin/applications/{application.id}/review/",
                {"status": "verified"},
            ).status_code,
            200,
        )
        self.other.refresh_from_db()
        self.assertEqual(self.other.role, "firm")
        self.login_as(self.other)
        self.assertEqual(self.client.get("/api/marketplace/profile/").status_code, 200)
        self.assertEqual(
            self.client.get("/api/firms/status/").json()["application"][
                "verification_status"
            ],
            "verified",
        )

    def test_deactivated_provider_not_listed(self):
        self.login_as(self.customer)
        self.worker.is_active = False
        self.worker.save()
        self.assertEqual(
            self.client.get(
                "/api/marketplace/providers/?service=plumbing&task_size=small"
            ).json()["profiles"],
            [],
        )
        self.assertEqual(self.book().status_code, 409)

    def test_booking_slots_and_overlap(self):
        self.login_as(self.customer)
        path = f"/api/marketplace/providers/{self.wprofile.id}/slots/?date={self.booking_day.isoformat()}&task_size=small"
        response = self.client.get(path)
        self.assertEqual(response.status_code, 200)
        initial_slots = response.json()["slots"]
        start = datetime.combine(self.booking_day, time(8), tzinfo=OMAN_TZ).isoformat()
        self.assertIn(start, [slot["value"] for slot in initial_slots])
        first = self.book()
        self.assertEqual(first.status_code, 201, first.content)
        self.assertEqual(self.book().status_code, 409)
        remaining = self.client.get(path).json()["slots"]
        self.assertNotIn(start, [slot["value"] for slot in remaining])

    def test_legacy_phone_saved_once_and_validation(self):
        self.login_as(self.other)
        self.assertEqual(self.book().status_code, 400)
        self.assertEqual(self.book(contact_phone="abc").status_code, 400)
        result = self.book(contact_phone="91234568")
        self.assertEqual(result.status_code, 201, result.content)
        self.other.refresh_from_db()
        self.assertEqual(self.other.phone, "+96891234568")
        self.assertEqual(
            self.book(start_hour=12, contact_phone="91234569").status_code, 409
        )
        self.assertEqual(self.book(start_hour=12).status_code, 201)

    def test_invalid_address_is_rejected(self):
        self.login_as(self.customer)
        self.assertEqual(self.book(city="123", way="abc").status_code, 400)
        self.assertFalse(Booking.objects.exists())

    def test_admin_booking_management(self):
        self.login_as(self.customer)
        result = self.book()
        self.assertEqual(result.status_code, 201, result.content)
        booking_id = result.json()["booking"]["id"]
        path = "/api/marketplace/admin/bookings/"
        cancel_path = f"{path}{booking_id}/cancel/"
        self.assertEqual(self.client.get(path).status_code, 403)
        self.assertEqual(self.post(cancel_path, {}).status_code, 403)
        self.login_as(self.admin)
        listing = self.client.get(path + "?status=pending")
        self.assertEqual(listing.status_code, 200)
        self.assertEqual(listing.json()["bookings"][0]["id"], booking_id)
        self.assertEqual(self.post(cancel_path, {}).status_code, 200)
        self.assertEqual(self.post(cancel_path, {}).status_code, 409)
        self.assertEqual(Booking.objects.get(id=booking_id).status, "cancelled")
        self.assertEqual(
            Notification.objects.filter(
                booking_id=booking_id, title="Booking cancelled"
            ).count(),
            2,
        )

    def test_provider_can_book_another_provider(self):
        self.login_as(self.worker)
        self.worker.phone = "+96891234569"
        self.worker.save(update_fields=["phone"])
        self.assertEqual(self.book(self.wprofile, "small").status_code, 409)
        response = self.book(self.fprofile, "large")
        self.assertEqual(response.status_code, 201, response.content)
        self.assertEqual(
            Booking.objects.get(id=response.json()["booking"]["id"]).customer_id,
            self.worker.id,
        )
