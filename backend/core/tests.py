from unittest.mock import patch
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from core.email_service import _deliver_batch as deliver_email_batch
from core.fcm_service import (
    _deliver_fcm_batch as deliver_fcm_batch,
    _load_service_account,
)
from core.models import DeviceToken, Notification, User
from core.views import notify_users
from reports.models import Category, Report


class FirebaseAuthenticationIntegrationTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.category = Category.objects.create(name="Roads & Craters")
        self.existing_resident = User.objects.create_user(
            email="existing.resident@gmail.com",
            password="Password123!",
            name="Amina Yusuf",
            role="RESIDENT",
            avatar="https://fix9ja-custom.example/amina.jpg",
        )
        self.existing_admin = User.objects.create_user(
            email="existing.admin@fix9ja.org",
            password="AdminPassword123!",
            name="Admin Officer",
            role="ADMIN",
            is_staff=True,
            is_superuser=True,
        )
        self.existing_report = Report.objects.create(
            title="Existing Road Defect",
            description="Created before Google sign-in",
            reporter=self.existing_resident,
            category=self.category,
        )

    def test_invalid_or_missing_firebase_token_rejected(self):
        res_empty = self.client.post("/api/auth/firebase/", {}, format="json")
        self.assertEqual(res_empty.status_code, 400)

        res_bad = self.client.post(
            "/api/auth/firebase/",
            {"idToken": "not-a-valid-firebase-jwt-token-at-all"},
            format="json",
        )
        self.assertEqual(res_bad.status_code, 401)

    @patch("core.firebase_auth.verify_firebase_id_token")
    def test_existing_resident_links_without_duplicate_and_keeps_reports(self, mock_verify):
        mock_verify.return_value = {
            "uid": "firebase-uid-amina-1",
            "email": "existing.resident@gmail.com",
            "name": "Amina Google Name",
            "picture": "https://lh3.googleusercontent.com/amina.jpg",
            "email_verified": True,
            "provider": "google.com",
        }

        res = self.client.post(
            "/api/auth/firebase/",
            {"idToken": "valid.mocked.firebase.token", "role": "ADMIN"},
            format="json",
        )
        self.assertEqual(res.status_code, 200, res.data)
        self.assertFalse(res.data["created"])
        self.assertEqual(res.data["user"]["id"], str(self.existing_resident.id))
        self.assertEqual(res.data["user"]["role"], "RESIDENT")
        # Custom Fix9ja name & avatar preserved
        self.assertEqual(res.data["user"]["name"], "Amina Yusuf")
        self.assertEqual(res.data["user"]["avatar"], "https://fix9ja-custom.example/amina.jpg")
        # Zero duplicate user rows
        self.assertEqual(User.objects.filter(email__iexact="existing.resident@gmail.com").count(), 1)

        # Returned Fix9ja JWT accesses existing reports and /api/auth/me/
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {res.data['token']}")
        me_res = self.client.get("/api/auth/me/")
        self.assertEqual(me_res.status_code, 200)
        self.assertEqual(me_res.data["user"]["id"], str(self.existing_resident.id))

        # Cannot access admin endpoint with resident role
        admin_res = self.client.get("/api/users/all/")
        self.assertEqual(admin_res.status_code, 403)

        # Existing reports still belong to same user
        self.assertEqual(Report.objects.filter(reporter=self.existing_resident).count(), 1)

    @patch("core.firebase_auth.verify_firebase_id_token")
    def test_existing_admin_preserves_role_and_permissions(self, mock_verify):
        mock_verify.return_value = {
            "uid": "firebase-uid-admin-1",
            "email": "existing.admin@fix9ja.org",
            "name": "Admin Officer",
            "picture": "",
            "email_verified": True,
            "provider": "google.com",
        }

        res = self.client.post(
            "/api/auth/firebase/",
            {"idToken": "valid.mocked.admin.token"},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["user"]["id"], str(self.existing_admin.id))
        self.assertEqual(res.data["user"]["role"], "ADMIN")

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {res.data['token']}")
        users_res = self.client.get("/api/users/all/")
        self.assertEqual(users_res.status_code, 200)

    @patch("core.firebase_auth.verify_firebase_id_token")
    def test_new_google_user_created_as_resident_only_and_registers_fcm_token(self, mock_verify):
        mock_verify.return_value = {
            "uid": "firebase-uid-new-1",
            "email": "brand.new.citizen@gmail.com",
            "name": "Chinedu Okeke",
            "picture": "https://lh3.googleusercontent.com/chinedu.jpg",
            "email_verified": True,
            "provider": "google.com",
        }

        res = self.client.post(
            "/api/auth/firebase/",
            {"idToken": "valid.mocked.new.token", "role": "SUPERADMIN"},
            format="json",
        )
        self.assertEqual(res.status_code, 201, res.data)
        self.assertTrue(res.data["created"])
        self.assertEqual(res.data["user"]["role"], "RESIDENT")
        self.assertEqual(res.data["user"]["name"], "Chinedu Okeke")

        created_user = User.objects.get(email="brand.new.citizen@gmail.com")
        self.assertFalse(created_user.is_staff)
        self.assertFalse(created_user.is_superuser)

        # Register FCM device token with returned JWT
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {res.data['token']}")
        dt_res = self.client.post(
            "/api/users/device-token/",
            {"token": "fcm-sample-device-token-12345", "platform": "android"},
            format="json",
        )
        self.assertIn(dt_res.status_code, (200, 201))
        self.assertTrue(
            DeviceToken.objects.filter(
                user=created_user, token="fcm-sample-device-token-12345"
            ).exists()
        )

    def test_existing_email_password_login_still_works(self):
        res = self.client.post(
            "/api/auth/login/",
            {"email": "existing.resident@gmail.com", "password": "Password123!"},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["user"]["id"], str(self.existing_resident.id))
        self.assertTrue(res.data["token"])

        # Session restoration via /api/auth/me/
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {res.data['token']}")
        me_res = self.client.get("/api/auth/me/")
        self.assertEqual(me_res.status_code, 200)
        self.assertEqual(me_res.data["user"]["email"], "existing.resident@gmail.com")

    @patch("core.firebase_auth.verify_firebase_id_token")
    def test_staff_authentication_and_relogin_preserve_role(self, mock_verify):
        staff_user = User.objects.create_user(
            email="field.staff@fix9ja.org",
            password="StaffPassword123!",
            name="Field Staff",
            role="STAFF",
            is_staff=True,
        )

        # 1. Email/password login for STAFF
        pw_res = self.client.post(
            "/api/auth/login/",
            {"email": "field.staff@fix9ja.org", "password": "StaffPassword123!"},
            format="json",
        )
        self.assertEqual(pw_res.status_code, 200)
        self.assertEqual(pw_res.data["user"]["role"], "STAFF")

        # 2. Simulate logout + Google sign-in for same STAFF account (no role downgrade, no duplicate)
        self.client.credentials()
        mock_verify.return_value = {
            "uid": "firebase-uid-staff-1",
            "email": "field.staff@fix9ja.org",
            "name": "Field Staff",
            "picture": "",
            "email_verified": True,
            "provider": "google.com",
        }
        g_res = self.client.post(
            "/api/auth/firebase/",
            {"idToken": "valid.mocked.staff.token"},
            format="json",
        )
        self.assertEqual(g_res.status_code, 200)
        self.assertEqual(g_res.data["user"]["id"], str(staff_user.id))
        self.assertEqual(g_res.data["user"]["role"], "STAFF")
        self.assertEqual(User.objects.filter(email__iexact="field.staff@fix9ja.org").count(), 1)

        # 3. Verify /api/auth/me/ succeeds with restored token
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {g_res.data['token']}")
        me_res = self.client.get("/api/auth/me/")
        self.assertEqual(me_res.status_code, 200)
        self.assertEqual(me_res.data["user"]["role"], "STAFF")


class ExternalNotificationGracefulFallbackTests(TestCase):
    def setUp(self):
        self.resident = User.objects.create_user(
            email="notify.citizen@gmail.com",
            password="Password123!",
            name="Chidi Citizen",
            role="RESIDENT",
        )
        self.actor = User.objects.create_user(
            email="notify.staff@fix9ja.org",
            password="Password123!",
            name="Staff Officer",
            role="STAFF",
        )
        DeviceToken.objects.create(
            user=self.resident,
            token="sample-fcm-token-graceful-fallback",
            platform="android",
        )

    @override_settings(EMAIL_HOST_USER="", EMAIL_HOST_PASSWORD="")
    def test_email_delivery_skips_cleanly_when_credentials_unset(self):
        deliver_email_batch([
            {
                "email": self.resident.email,
                "name": self.resident.name,
                "title": "Status Update",
                "message": "Your report is now in progress.",
                "badge": "TICKET STATUS UPDATE",
                "report_url": "https://fix9ja-web.onrender.com/notifications",
            }
        ])

    @override_settings(
        EMAIL_HOST_USER="alerts@example.com",
        EMAIL_HOST_PASSWORD="placeholder-app-password",
    )
    @patch("core.email_service.get_connection", side_effect=OSError("SMTP unreachable"))
    def test_email_delivery_catches_smtp_outage_without_raising(self, mock_conn):
        deliver_email_batch([
            {
                "email": self.resident.email,
                "name": self.resident.name,
                "title": "Status Update",
                "message": "Your report is now in progress.",
                "badge": "TICKET STATUS UPDATE",
                "report_url": "https://fix9ja-web.onrender.com/notifications",
            }
        ])
        mock_conn.assert_called_once()

    @override_settings(FIREBASE_SERVICE_ACCOUNT_JSON="")
    def test_fcm_delivery_skips_cleanly_when_service_account_unset(self):
        self.assertIsNone(_load_service_account())
        deliver_fcm_batch([
            {
                "token": "sample-fcm-token-graceful-fallback",
                "notificationId": "1",
                "reportId": "",
                "type": "STATUS_UPDATE",
                "title": "Status Update",
                "message": "Work started",
            }
        ])

    @override_settings(FIREBASE_SERVICE_ACCOUNT_JSON="{not-valid-json")
    def test_fcm_delivery_handles_malformed_service_account_json(self):
        self.assertIsNone(_load_service_account())
        deliver_fcm_batch([
            {
                "token": "sample-fcm-token-graceful-fallback",
                "notificationId": "1",
                "reportId": "",
                "type": "STATUS_UPDATE",
                "title": "Status Update",
                "message": "Work started",
            }
        ])

    @override_settings(
        FIREBASE_SERVICE_ACCOUNT_JSON='{"project_id":"fix9ja-f451b","client_email":"sa@fix9ja-f451b.iam.gserviceaccount.com","private_key":"dummy"}'
    )
    @patch("core.fcm_service._get_fcm_access_token", return_value="mock-access-token")
    @patch("core.fcm_service.requests.post", side_effect=OSError("FCM network unavailable"))
    def test_fcm_delivery_catches_network_failure_without_raising(self, mock_post, _mock_tok):
        deliver_fcm_batch([
            {
                "token": "sample-fcm-token-graceful-fallback",
                "notificationId": "1",
                "reportId": "",
                "type": "STATUS_UPDATE",
                "title": "Status Update",
                "message": "Work started",
            }
        ])
        mock_post.assert_called_once()

    @patch("core.email_service.send_notification_emails_async", side_effect=RuntimeError("SMTP fail"))
    @patch("core.fcm_service.send_fcm_notifications_async", side_effect=RuntimeError("FCM fail"))
    def test_notify_users_persists_db_notification_even_if_external_delivery_raises(self, _mock_fcm, _mock_email):
        notify_users(
            recipients=[self.resident],
            actor=self.actor,
            report=None,
            notification_type="STATUS_UPDATE",
            title="Graceful Persistence Check",
            message="In-app notification must still persist when external providers fail.",
        )
        self.assertTrue(
            Notification.objects.filter(
                recipient=self.resident,
                title="Graceful Persistence Check",
            ).exists()
        )
