import base64
import io
from PIL import Image
from django.test import TestCase
from rest_framework.test import APIClient

from core.authentication import generate_jwt_token
from core.models import Notification, User
from reports.models import Category, Report


def _make_sample_jpeg_data_uri() -> str:
    img = Image.new("RGB", (160, 120), color=(24, 155, 88))
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=80)
    b64 = base64.b64encode(buf.getvalue()).decode("ascii")
    return f"data:image/jpeg;base64,{b64}"


def _make_sample_mp4_data_uri() -> str:
    # Minimal valid ISO BMFF ftyp header + dummy payload bytes for byte-range & MIME tests
    raw = (
        b"\x00\x00\x00\x18ftypisom\x00\x00\x02\x00isomiso2mp41"
        + b"\x00\x00\x00\x08free"
        + (b"\xAB" * 2048)
    )
    b64 = base64.b64encode(raw).decode("ascii")
    return f"data:video/mp4;base64,{b64}"


class LiveBroadcastSystemTests(TestCase):
    def setUp(self):
        self.category = Category.objects.create(name="Roads & Craters")
        self.resident_a = User.objects.create_user(
            email="broadcaster_a@fix9ja.test",
            password="Password123!",
            name="Broadcaster A",
            role="RESIDENT",
        )
        self.resident_b = User.objects.create_user(
            email="viewer_b@fix9ja.test",
            password="Password123!",
            name="Viewer B",
            role="RESIDENT",
        )
        self.staff_admin = User.objects.create_user(
            email="admin_mod@fix9ja.test",
            password="Password123!",
            name="Admin Mod",
            role="ADMIN",
            is_staff=True,
        )

    def _client_for(self, user: User) -> APIClient:
        client = APIClient()
        token = generate_jwt_token(user)
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
        return client

    def test_full_live_lifecycle_notifications_streaming_and_permissions(self):
        client_a = self._client_for(self.resident_a)
        client_b = self._client_for(self.resident_b)
        client_admin = self._client_for(self.staff_admin)

        # 1. Resident A starts live broadcast
        res_start = client_a.post(
            "/api/reports/",
            {
                "title": "Live Test Road Flooding",
                "description": "Live camera broadcast from Lagos",
                "categoryId": str(self.category.id),
                "severity": "HIGH",
                "latitude": 6.5244,
                "longitude": 3.3792,
                "publicArea": "Ikeja, Lagos",
                "isLive": True,
            },
            format="json",
        )
        self.assertEqual(res_start.status_code, 201, res_start.data)
        report_data = res_start.data["report"]
        report_id = report_data["id"]
        self.assertTrue(report_data["isLive"])

        # Verify exactly ONE live-start notification for Resident B and Admin
        self.assertEqual(
            Notification.objects.filter(
                recipient=self.resident_b, report_id=report_id, title__icontains="LIVE"
            ).count(),
            1,
        )
        self.assertEqual(
            Notification.objects.filter(
                recipient=self.staff_admin, report_id=report_id, title__icontains="LIVE"
            ).count(),
            1,
        )

        # 2. Broadcaster pushes live frame & Viewer fetches binary JPEG frame
        frame_res = client_a.post(
            f"/api/reports/{report_id}/live-frame/",
            {"frameDataUrl": _make_sample_jpeg_data_uri()},
            format="json",
        )
        self.assertEqual(frame_res.status_code, 200)
        self.assertGreaterEqual(frame_res.data["seq"], 1)

        get_frame = client_b.get(f"/api/reports/{report_id}/live-frame/")
        self.assertEqual(get_frame.status_code, 200)
        self.assertEqual(get_frame["Content-Type"], "image/jpeg")
        self.assertGreater(len(get_frame.content), 100)

        # 3. Broadcaster joining does NOT inflate viewer count; Viewer B joining sets count = 1
        join_a = client_a.post(
            f"/api/reports/{report_id}/live-join/", {"action": "join"}, format="json"
        )
        self.assertEqual(join_a.status_code, 200)
        self.assertEqual(join_a.data["viewersCount"], 0)

        join_b = client_b.post(
            f"/api/reports/{report_id}/live-join/", {"action": "join"}, format="json"
        )
        self.assertEqual(join_b.status_code, 200)
        self.assertEqual(join_b.data["viewersCount"], 1)

        # 4. Viewer B comments and reacts during live
        comment_res = client_b.post(
            f"/api/reports/{report_id}/comments/",
            {"content": "Watching live from Ikeja!"},
            format="json",
        )
        self.assertEqual(comment_res.status_code, 201)

        react_res = client_b.post(
            f"/api/reports/{report_id}/react/",
            {"type": "LIKE"},
            format="json",
        )
        self.assertIn(react_res.status_code, (200, 201))

        # Verify lightweight live-state omits base64 frame when omitFrame=1
        state_res = client_b.get(f"/api/reports/{report_id}/live-state/?omitFrame=1")
        self.assertEqual(state_res.status_code, 200)
        self.assertTrue(state_res.data["isLive"])
        self.assertIsNone(state_res.data["liveFrame"])
        self.assertEqual(state_res.data["viewersCount"], 1)
        self.assertEqual(len(state_res.data["comments"]), 1)
        self.assertEqual(state_res.data["reactionsCount"], 1)

        # Viewer B leaves -> count drops to 0
        leave_b = client_b.post(
            f"/api/reports/{report_id}/live-leave/", {}, format="json"
        )
        self.assertEqual(leave_b.status_code, 200)
        state_after_leave = client_b.get(f"/api/reports/{report_id}/live-state/?omitFrame=1")
        self.assertEqual(state_after_leave.data["viewersCount"], 0)

        # 5. Unauthorized non-owner resident CANNOT end or overwrite Resident A's live broadcast
        unauth_patch = client_b.patch(
            f"/api/reports/{report_id}/live-media/",
            {"isLive": False},
            format="json",
        )
        self.assertEqual(unauth_patch.status_code, 403)
        self.assertTrue(Report.objects.get(id=report_id).is_live)

        # 6. Broadcaster A ends live and uploads replay MP4
        end_res = client_a.patch(
            f"/api/reports/{report_id}/live-media/",
            {
                "isLive": False,
                "videoUrl": _make_sample_mp4_data_uri(),
                "title": "Saved Road Flooding Replay",
            },
            format="json",
        )
        self.assertEqual(end_res.status_code, 200, end_res.data)
        ended_report = end_res.data["report"]
        self.assertFalse(ended_report["isLive"])
        self.assertTrue(ended_report["hasReplay"])
        self.assertTrue(ended_report["videoUrl"].endswith(f"/api/reports/{report_id}/video/"))

        # Calling end-live a SECOND time must NOT duplicate Live Ended notifications
        end_res_2 = client_a.patch(
            f"/api/reports/{report_id}/live-media/",
            {"isLive": False, "title": "Saved Road Flooding Replay Updated"},
            format="json",
        )
        self.assertEqual(end_res_2.status_code, 200)
        self.assertEqual(
            Notification.objects.filter(
                recipient=self.resident_b, report_id=report_id, title__icontains="Live Ended"
            ).count(),
            1,
        )
        self.assertEqual(
            Notification.objects.filter(
                recipient=self.staff_admin, report_id=report_id, title__icontains="Live Ended"
            ).count(),
            1,
        )
        self.assertEqual(
            Notification.objects.filter(
                recipient=self.resident_a, report_id=report_id, title__icontains="Live Ended"
            ).count(),
            0,
        )

        # 7. Replay HTTP 200 and HTTP 206 Partial Content byte-range streaming
        vid_full = client_b.get(f"/api/reports/{report_id}/video/")
        self.assertEqual(vid_full.status_code, 200)
        self.assertEqual(vid_full["Content-Type"], "video/mp4")
        self.assertEqual(vid_full["Accept-Ranges"], "bytes")
        full_bytes = b"".join(vid_full.streaming_content) if getattr(vid_full, "streaming", False) else vid_full.content
        self.assertGreater(len(full_bytes), 500)

        vid_range = client_b.get(
            f"/api/reports/{report_id}/video/", HTTP_RANGE="bytes=0-127"
        )
        self.assertEqual(vid_range.status_code, 206)
        self.assertTrue(vid_range["Content-Range"].startswith("bytes 0-127/"))
        range_bytes = b"".join(vid_range.streaming_content) if getattr(vid_range, "streaming", False) else vid_range.content
        self.assertEqual(len(range_bytes), 128)

        # 8. Admin/moderator can delete live/replay broadcast
        del_res = client_admin.delete(f"/api/reports/{report_id}/")
        self.assertIn(del_res.status_code, (200, 204))
        self.assertFalse(Report.objects.filter(id=report_id).exists())

    def test_staff_actions_and_voice_note_reports_standalone_and_attached(self):
        client_a = self._client_for(self.resident_a)
        client_admin = self._client_for(self.staff_admin)

        sample_m4a = (
            b"\x00\x00\x00\x18ftypM4A \x00\x00\x00\x00M4A mp42isom"
            + b"\x00\x00\x00\x08free"
            + (b"\x55" * 1024)
        )
        audio_uri = "data:audio/mp4;base64," + base64.b64encode(sample_m4a).decode("ascii")

        # 1. Standalone voice note report (no description, no photo/video)
        res_voice_only = client_a.post(
            "/api/reports/",
            {
                "title": "Voice Only Drainage Alert",
                "description": "",
                "categoryId": str(self.category.id),
                "publicArea": "Ikeja, Lagos",
                "audioUrl": audio_uri,
            },
            format="json",
        )
        self.assertEqual(res_voice_only.status_code, 201, res_voice_only.data)
        voice_rep = res_voice_only.data["report"]
        voice_id = voice_rep["id"]
        self.assertTrue(voice_rep["audioUrl"].endswith(f"/api/reports/{voice_id}/audio/"))

        # Verify HTTP 200 and HTTP 206 Range audio streaming
        aud_full = client_a.get(f"/api/reports/{voice_id}/audio/")
        self.assertEqual(aud_full.status_code, 200)
        self.assertEqual(aud_full["Accept-Ranges"], "bytes")
        aud_range = client_a.get(f"/api/reports/{voice_id}/audio/", HTTP_RANGE="bytes=0-127")
        self.assertEqual(aud_range.status_code, 206)
        self.assertTrue(aud_range["Content-Range"].startswith("bytes 0-127/"))

        # 2. Voice note attached alongside a photo
        res_voice_photo = client_a.post(
            "/api/reports/",
            {
                "title": "Photo + Voice Road Alert",
                "description": "Attached photo with resident voice recording",
                "categoryId": str(self.category.id),
                "publicArea": "Surulere, Lagos",
                "images": [_make_sample_jpeg_data_uri()],
                "audioUrl": audio_uri,
            },
            format="json",
        )
        self.assertEqual(res_voice_photo.status_code, 201, res_voice_photo.data)
        vp_rep = res_voice_photo.data["report"]
        self.assertTrue(vp_rep["audioUrl"].endswith(f"/api/reports/{vp_rep['id']}/audio/"))
        self.assertGreaterEqual(len(vp_rep["imageUrls"]), 1)

        # 3. Staff status updates work via BOTH PATCH and POST (fixing mobile 405!)
        st_post = client_admin.post(
            f"/api/reports/{voice_id}/status/",
            {"status": "ACKNOWLEDGED", "note": "Logged via mobile staff POST"},
            format="json",
        )
        self.assertEqual(st_post.status_code, 200, st_post.data)
        self.assertEqual(st_post.data["report"]["status"], "ACKNOWLEDGED")

        st_patch = client_admin.patch(
            f"/api/reports/{voice_id}/status/",
            {"status": "IN_PROGRESS", "note": "Crew dispatched via PATCH"},
            format="json",
        )
        self.assertEqual(st_patch.status_code, 200, st_patch.data)
        self.assertEqual(st_patch.data["report"]["status"], "IN_PROGRESS")

        # 4. Staff public response + internal note both persist and notify resident
        resp_pub = client_admin.post(
            f"/api/reports/{voice_id}/response/",
            {"content": "Field engineering crew has arrived on site."},
            format="json",
        )
        self.assertEqual(resp_pub.status_code, 201, resp_pub.data)
        self.assertEqual(len(resp_pub.data["publicResponses"]), 1)

        resp_note = client_admin.post(
            f"/api/reports/{voice_id}/notes/",
            {"content": "Need 2 concrete slabs from Ikeja depot."},
            format="json",
        )
        self.assertEqual(resp_note.status_code, 201, resp_note.data)
        self.assertEqual(len(resp_note.data["notes"]), 1)

        self.assertGreaterEqual(
            Notification.objects.filter(
                recipient=self.resident_a, report_id=voice_id, type="PUBLIC_RESPONSE"
            ).count(),
            1,
        )

    def test_stale_live_reconciliation_single_active_live_and_notification_avatars(self):
        from datetime import timedelta
        from django.utils import timezone

        self.resident_b.avatar = "https://fix9ja.example/avatars/mary.jpg"
        self.resident_b.save(update_fields=["avatar"])

        client_a = self._client_for(self.resident_a)
        client_b = self._client_for(self.resident_b)

        # 1. Simulate a stale old live WITH a saved replay video (should be reconciled to is_live=False)
        stale_replay = Report.objects.create(
            title="Old Stale Replay Broadcast",
            description="Finished days ago but left is_live=True",
            reporter=self.resident_a,
            category=self.category,
            is_live=True,
            video_url="https://fix9ja.example/media/old_replay.mp4",
        )
        # 2. Simulate an abandoned live from 2 hours ago with no heartbeat
        abandoned = Report.objects.create(
            title="Abandoned Live Stream",
            description="Phone lost power during broadcast",
            reporter=self.resident_b,
            category=self.category,
            is_live=True,
        )
        Report.objects.filter(id=abandoned.id).update(
            updated_at=timezone.now() - timedelta(hours=2)
        )

        # Listing active live alerts reconciles both stale records while preserving replay video
        alerts_res = client_b.get("/api/reports/live-alerts/")
        self.assertEqual(alerts_res.status_code, 200)
        self.assertEqual(alerts_res.data["count"], 0)

        stale_replay.refresh_from_db()
        abandoned.refresh_from_db()
        self.assertFalse(stale_replay.is_live)
        self.assertEqual(stale_replay.video_url, "https://fix9ja.example/media/old_replay.mp4")
        self.assertFalse(abandoned.is_live)

        # 3. Starting a second live for User A automatically closes User A's first live
        r1 = client_a.post(
            "/api/reports/",
            {
                "title": "First Live Stream",
                "description": "Initial live",
                "categoryId": str(self.category.id),
                "publicArea": "Ikeja, Lagos",
                "isLive": True,
            },
            format="json",
        )
        self.assertEqual(r1.status_code, 201)
        id1 = r1.data["report"]["id"]

        r2 = client_a.post(
            "/api/reports/",
            {
                "title": "Second Live Stream",
                "description": "New live replacing first",
                "categoryId": str(self.category.id),
                "publicArea": "Ikeja, Lagos",
                "isLive": True,
            },
            format="json",
        )
        self.assertEqual(r2.status_code, 201)
        id2 = r2.data["report"]["id"]

        self.assertFalse(Report.objects.get(id=id1).is_live)
        self.assertTrue(Report.objects.get(id=id2).is_live)

        # 4. User B likes and comments -> User A's notifications include Mary's real name & avatar
        rx_res = client_b.post(f"/api/reports/{id2}/react/", {"reactionType": "LOVE"}, format="json")
        self.assertEqual(rx_res.status_code, 200)
        cm_res = client_b.post(
            f"/api/reports/{id2}/comments/",
            {"content": "Stay safe out there!"},
            format="json",
        )
        self.assertEqual(cm_res.status_code, 201)

        notifs_res = client_a.get("/api/users/notifications/")
        self.assertEqual(notifs_res.status_code, 200)
        notifs = notifs_res.data["notifications"]
        like_notif = next((n for n in notifs if n["type"] == "REACTION" and n["reportId"] == id2), None)
        comment_notif = next((n for n in notifs if n["type"] == "COMMENT" and n["reportId"] == id2), None)

        self.assertIsNotNone(like_notif)
        self.assertEqual(like_notif["actorName"], self.resident_b.name)
        self.assertEqual(like_notif["actorAvatar"], "https://fix9ja.example/avatars/mary.jpg")
        self.assertIn("liked your post", like_notif["title"])

        self.assertIsNotNone(comment_notif)
        self.assertEqual(comment_notif["actorName"], self.resident_b.name)
        self.assertEqual(comment_notif["actorAvatar"], "https://fix9ja.example/avatars/mary.jpg")
        self.assertIn("commented on your post", comment_notif["title"])

    def test_admin_only_moderation_and_gps_location_name_resolution(self):
        admin_user = User.objects.create_user(
            email="admin-mod@fix9ja.org",
            password="Password123!",
            name="System Admin",
            role="ADMIN",
        )
        staff_user = User.objects.create_user(
            email="field-staff@fix9ja.org",
            password="Password123!",
            name="Field Officer",
            role="STAFF",
        )
        client_a = self._client_for(self.resident_a)
        client_b = self._client_for(self.resident_b)
        client_staff = self._client_for(staff_user)
        client_admin = self._client_for(admin_user)

        # 1. Creating a report with raw GPS Pin text resolves to a real human-readable location name
        create_res = client_a.post(
            "/api/reports/",
            {
                "title": "Deep road crater",
                "description": "Urgent pothole repair needed",
                "categoryId": str(self.category.id),
                "publicArea": "GPS Pin (6.6496, 3.3137)",
                "latitude": 6.6496,
                "longitude": 3.3137,
            },
            format="json",
        )
        self.assertEqual(create_res.status_code, 201)
        resolved_area = create_res.data["report"]["publicArea"]
        self.assertTrue(resolved_area)
        self.assertNotIn("GPS Pin", resolved_area)
        self.assertNotIn("6.6496", resolved_area)
        report_id = create_res.data["report"]["id"]

        # 2. Reverse geocode endpoint returns a real location name
        geo_res = client_a.get("/api/reports/reverse-geocode/?lat=6.6496&lng=3.3137")
        self.assertEqual(geo_res.status_code, 200)
        self.assertNotIn("GPS Pin", geo_res.data["locationName"])

        # 3. Resident B adds a comment; STAFF cannot delete it, cannot warn user, cannot remove user, cannot delete post
        cm_res = client_b.post(
            f"/api/reports/{report_id}/comments/",
            {"content": "Offensive comment for moderation test"},
            format="json",
        )
        self.assertEqual(cm_res.status_code, 201)
        comment_id = cm_res.data["comment"]["id"]

        self.assertEqual(
            client_staff.delete(f"/api/reports/{report_id}/comments/{comment_id}/").status_code,
            403,
        )
        self.assertEqual(
            client_staff.post(
                f"/api/users/{self.resident_b.id}/warn/",
                {"category": "HATE_SPEECH"},
                format="json",
            ).status_code,
            403,
        )
        self.assertEqual(
            client_staff.delete(f"/api/users/{self.resident_b.id}/").status_code,
            403,
        )
        self.assertEqual(
            client_staff.delete(f"/api/reports/{report_id}/").status_code,
            403,
        )

        # 4. ADMIN CAN warn user for hate speech, delete comment, delete post, and remove user
        warn_res = client_admin.post(
            f"/api/users/{self.resident_b.id}/warn/",
            {"category": "HATE_SPEECH", "reportId": report_id, "commentId": comment_id},
            format="json",
        )
        self.assertEqual(warn_res.status_code, 200)
        self.assertTrue(
            Notification.objects.filter(
                recipient=self.resident_b,
                type="MODERATION_WARNING",
            ).exists()
        )

        self.assertEqual(
            client_admin.delete(f"/api/reports/{report_id}/comments/{comment_id}/").status_code,
            200,
        )
        self.assertEqual(
            client_admin.delete(f"/api/reports/{report_id}/").status_code,
            200,
        )
        self.assertEqual(
            client_admin.delete(f"/api/users/{self.resident_b.id}/").status_code,
            200,
        )
