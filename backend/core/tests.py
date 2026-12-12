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


class LaunchSecurityHardeningTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.resident = User.objects.create_user(
            email="citizen.launch@fix9ja.org",
            password="InitialPassword123!",
            name="Citizen Launch",
            role="RESIDENT",
        )
        self.admin = User.objects.create_user(
            email="admin.launch@fix9ja.org",
            password="AdminStrongPassword123!",
            name="Admin Launch",
            role="ADMIN",
            is_staff=True,
            is_superuser=True,
        )

    def test_header_and_body_impersonation_bypass_rejected_without_auto_creating_users(self):
        initial_user_count = User.objects.count()

        # 1. Spoofing an existing admin via X-User-Email / X-User-Role headers must fail
        res_me = self.client.get(
            "/api/auth/me/",
            HTTP_X_USER_EMAIL=self.admin.email,
            HTTP_X_USER_ROLE="ADMIN",
            HTTP_X_USER_ID=str(self.admin.id),
        )
        self.assertIn(res_me.status_code, (401, 403))

        res_users = self.client.get(
            "/api/users/all/",
            HTTP_X_USER_EMAIL=self.admin.email,
            HTTP_X_USER_ROLE="ADMIN",
        )
        self.assertIn(res_users.status_code, (401, 403))

        # 2. Spoofing a brand-new admin email must fail and MUST NOT auto-create a User row
        res_new_admin = self.client.get(
            "/api/users/all/",
            HTTP_X_USER_EMAIL="attacker.fake.admin@evil.example",
            HTTP_X_USER_ROLE="ADMIN",
        )
        self.assertIn(res_new_admin.status_code, (401, 403))
        self.assertFalse(User.objects.filter(email="attacker.fake.admin@evil.example").exists())
        self.assertEqual(User.objects.count(), initial_user_count)

    def test_forged_and_unsigned_jwts_are_strictly_rejected(self):
        import base64
        import json
        import jwt as pyjwt
        from core.authentication import generate_jwt_token

        # 1. Token signed with the wrong secret must be rejected
        forged_wrong_secret = pyjwt.encode(
            {"userId": str(self.admin.id), "email": self.admin.email, "role": "ADMIN"},
            "attacker-forged-secret",
            algorithm="HS256",
        )
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {forged_wrong_secret}")
        self.assertIn(self.client.get("/api/auth/me/").status_code, (401, 403))
        self.assertIn(self.client.get("/api/users/all/").status_code, (401, 403))

        # 2. Unsigned `alg: none` JWT must be rejected
        hdr = base64.urlsafe_b64encode(b'{"alg":"none","typ":"JWT"}').decode("ascii").rstrip("=")
        pay = base64.urlsafe_b64encode(
            json.dumps({"userId": str(self.admin.id), "email": self.admin.email, "role": "ADMIN"}).encode("utf-8")
        ).decode("ascii").rstrip("=")
        unsigned_token = f"{hdr}.{pay}."
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {unsigned_token}")
        self.assertIn(self.client.get("/api/auth/me/").status_code, (401, 403))
        self.assertIn(self.client.get("/api/users/all/").status_code, (401, 403))

        # 3. Valid HS256-signed token succeeds
        valid_token = generate_jwt_token(self.admin)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {valid_token}")
        ok_me = self.client.get("/api/auth/me/")
        self.assertEqual(ok_me.status_code, 200)
        self.assertEqual(ok_me.data["user"]["id"], str(self.admin.id))
        self.assertEqual(self.client.get("/api/users/all/").status_code, 200)

        # 4. Deactivated user cannot authenticate with an old JWT or email/password login
        self.resident.is_active = False
        self.resident.save(update_fields=["is_active"])
        resident_token = generate_jwt_token(self.resident)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {resident_token}")
        self.assertIn(self.client.get("/api/auth/me/").status_code, (401, 403))
        self.client.credentials()
        login_res = self.client.post(
            "/api/auth/login/",
            {"email": self.resident.email, "password": "InitialPassword123!"},
            format="json",
        )
        self.assertEqual(login_res.status_code, 403)

    def test_password_reset_fails_closed_when_production_smtp_is_missing(self):
        with override_settings(
            IS_PRODUCTION=True,
            EMAIL_HOST_USER="",
            EMAIL_HOST_PASSWORD="",
            EMAIL_BACKEND="django.core.mail.backends.console.EmailBackend",
        ):
            forgot_existing = self.client.post(
                "/api/auth/forgot-password/",
                {"email": self.admin.email},
                format="json",
            )
            forgot_missing = self.client.post(
                "/api/auth/forgot-password/",
                {"email": "nonexistent@example.com"},
                format="json",
            )
            self.assertEqual(forgot_existing.status_code, 503)
            self.assertEqual(forgot_missing.status_code, 503)
            self.assertEqual(forgot_existing.data.get("code"), "PASSWORD_RESET_EMAIL_UNAVAILABLE")
            self.assertEqual(forgot_existing.data, forgot_missing.data)

            reset_res = self.client.post(
                "/api/auth/reset-password/",
                {"email": self.admin.email, "code": "123456", "newPassword": "HackedPassword123!"},
                format="json",
            )
            self.assertEqual(reset_res.status_code, 503)
            self.assertEqual(reset_res.data.get("code"), "PASSWORD_RESET_EMAIL_UNAVAILABLE")

        # Original admin password MUST remain completely untouched
        self.admin.refresh_from_db()
        self.assertTrue(self.admin.check_password("AdminStrongPassword123!"))
        self.assertFalse(self.admin.check_password("HackedPassword123!"))

    def test_verified_six_digit_password_reset_flow_and_security_controls(self):
        import re
        from datetime import timedelta
        from django.core import mail
        from django.utils import timezone
        from core.models import AuditLog, PasswordResetChallenge

        mail.outbox.clear()

        # 1. Email-only reset (without 6-digit verification code) is strictly rejected
        no_code_res = self.client.post(
            "/api/auth/reset-password/",
            {"email": self.resident.email, "newPassword": "NewStrongPassword99!"},
            format="json",
        )
        self.assertEqual(no_code_res.status_code, 400)
        self.resident.refresh_from_db()
        self.assertTrue(self.resident.check_password("InitialPassword123!"))

        # 2. Non-enumeration: existing and non-existent emails return identical 200 payloads
        req_existing = self.client.post(
            "/api/auth/forgot-password/",
            {"email": self.resident.email},
            format="json",
        )
        req_unknown = self.client.post(
            "/api/auth/forgot-password/",
            {"email": "nobody-here@example.com"},
            format="json",
        )
        self.assertEqual(req_existing.status_code, 200, req_existing.data)
        self.assertEqual(req_unknown.status_code, 200, req_unknown.data)
        self.assertEqual(req_existing.data, req_unknown.data)

        # Only the real user received an email
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, [self.resident.email])
        match = re.search(r"\b(\d{6})\b", mail.outbox[0].body)
        self.assertIsNotNone(match, "Expected 6-digit verification code in email body")
        issued_code = match.group(1)

        # Stored challenge MUST hold only a salted hash — never the plaintext code
        challenge = PasswordResetChallenge.objects.filter(user=self.resident).first()
        self.assertIsNotNone(challenge)
        self.assertNotEqual(challenge.code_hash, issued_code)
        self.assertNotIn(issued_code, challenge.code_hash)
        self.assertTrue(len(challenge.code_salt) >= 16)
        self.assertEqual(len(challenge.code_hash), 64)

        # Audit logs MUST NOT contain the reset code or hash
        for entry in AuditLog.objects.all():
            payload_str = entry.payload or ""
            self.assertNotIn(issued_code, payload_str)
            self.assertNotIn(challenge.code_hash, payload_str)

        # 3. Wrong code rejected; valid code succeeds once and updates password
        wrong_code = "000000" if issued_code != "000000" else "999999"
        bad_res = self.client.post(
            "/api/auth/reset-password/",
            {"email": self.resident.email, "code": wrong_code, "newPassword": "NewStrongPassword99!"},
            format="json",
        )
        self.assertEqual(bad_res.status_code, 400)
        self.assertEqual(bad_res.data.get("code"), "INVALID_OR_EXPIRED_CODE")

        ok_res = self.client.post(
            "/api/auth/reset-password/",
            {"email": self.resident.email, "code": issued_code, "newPassword": "NewStrongPassword99!"},
            format="json",
        )
        self.assertEqual(ok_res.status_code, 200, ok_res.data)
        self.resident.refresh_from_db()
        self.assertTrue(self.resident.check_password("NewStrongPassword99!"))
        self.assertFalse(self.resident.check_password("InitialPassword123!"))

        # Audit logs MUST NOT contain the new password
        for entry in AuditLog.objects.all():
            self.assertNotIn("NewStrongPassword99!", entry.payload or "")

        # 4. Single-use enforcement: reusing the same code MUST fail
        reuse_res = self.client.post(
            "/api/auth/reset-password/",
            {"email": self.resident.email, "code": issued_code, "newPassword": "AnotherPassword99!"},
            format="json",
        )
        self.assertEqual(reuse_res.status_code, 400)
        self.assertEqual(reuse_res.data.get("code"), "INVALID_OR_EXPIRED_CODE")

        # 5. Login with the newly reset password works cleanly
        login_res = self.client.post(
            "/api/auth/login/",
            {"email": self.resident.email, "password": "NewStrongPassword99!"},
            format="json",
        )
        self.assertEqual(login_res.status_code, 200)
        self.assertIn("token", login_res.data)

        # 6. Five incorrect attempts immediately invalidate a code (even if correct code submitted on attempt 6)
        mail.outbox.clear()
        req2 = self.client.post(
            "/api/auth/forgot-password/",
            {"email": self.admin.email},
            format="json",
        )
        self.assertEqual(req2.status_code, 200)
        code2 = re.search(r"\b(\d{6})\b", mail.outbox[0].body).group(1)
        bad2 = "111111" if code2 != "111111" else "222222"
        for _ in range(5):
            r = self.client.post(
                "/api/auth/reset-password/",
                {"email": self.admin.email, "code": bad2, "newPassword": "LockedOutPassword123!"},
                format="json",
            )
            self.assertEqual(r.status_code, 400)

        after_lock = self.client.post(
            "/api/auth/reset-password/",
            {"email": self.admin.email, "code": code2, "newPassword": "LockedOutPassword123!"},
            format="json",
        )
        self.assertEqual(after_lock.status_code, 400)
        self.admin.refresh_from_db()
        self.assertTrue(self.admin.check_password("AdminStrongPassword123!"))

        # 7. Expired code (older than 15 minutes) MUST be rejected
        mail.outbox.clear()
        req3 = self.client.post(
            "/api/auth/forgot-password/",
            {"email": self.admin.email},
            format="json",
        )
        self.assertEqual(req3.status_code, 200)
        code3 = re.search(r"\b(\d{6})\b", mail.outbox[0].body).group(1)
        ch3 = PasswordResetChallenge.objects.filter(user=self.admin, used_at__isnull=True, invalidated_at__isnull=True).first()
        ch3.expires_at = timezone.now() - timedelta(minutes=1)
        ch3.save(update_fields=["expires_at"])
        exp_res = self.client.post(
            "/api/auth/reset-password/",
            {"email": self.admin.email, "code": code3, "newPassword": "ExpiredPassword123!"},
            format="json",
        )
        self.assertEqual(exp_res.status_code, 400)

        # 8. Rate limit: max 3 requests per email per 15 minutes (4th returns 429)
        req4 = self.client.post(
            "/api/auth/forgot-password/",
            {"email": self.admin.email},
            format="json",
        )
        self.assertEqual(req4.status_code, 200)
        req5_blocked = self.client.post(
            "/api/auth/forgot-password/",
            {"email": self.admin.email},
            format="json",
        )
        self.assertEqual(req5_blocked.status_code, 429)
        self.assertEqual(req5_blocked.data.get("code"), "RATE_LIMITED")

        # 9. Rate limit: max 10 requests per IP per hour
        for idx in range(10):
            ip_res = self.client.post(
                "/api/auth/forgot-password/",
                {"email": f"ip-limit-{idx}@example.com"},
                format="json",
                REMOTE_ADDR="198.51.100.42",
            )
            self.assertEqual(ip_res.status_code, 200)
        ip_blocked = self.client.post(
            "/api/auth/forgot-password/",
            {"email": "ip-limit-overflow@example.com"},
            format="json",
            REMOTE_ADDR="198.51.100.42",
        )
        self.assertEqual(ip_blocked.status_code, 429)
        self.assertEqual(ip_blocked.data.get("code"), "RATE_LIMITED")
