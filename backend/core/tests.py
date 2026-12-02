from unittest.mock import patch
from django.test import TestCase
from rest_framework.test import APIClient

from core.models import DeviceToken, User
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
