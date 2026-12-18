import base64
import io
import re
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

    def test_feed_pagination_media_urls_gzip_and_avatar_streaming(self):
        # Set base64 avatar on resident_a to confirm feed uses cacheable HTTP avatar URL
        self.resident_a.avatar = _make_sample_jpeg_data_uri()
        self.resident_a.save(update_fields=["avatar"])

        client_a = self._client_for(self.resident_a)
        sample_img = _make_sample_jpeg_data_uri()

        # Create 3 reports with base64 images
        created_ids = []
        for idx in range(3):
            res = client_a.post(
                "/api/reports/",
                {
                    "title": f"Feed Optimization Report {idx}",
                    "description": f"Testing lightweight feed payload #{idx} " + ("detail " * 20),
                    "categoryId": str(self.category.id),
                    "publicArea": "Ikeja, Lagos State",
                    "images": [sample_img],
                },
                format="json",
            )
            self.assertEqual(res.status_code, 201, res.data)
            created_ids.append(res.data["report"]["id"])

        # 1. Pagination: limit=2, offset=0 returns 2 items, total=3, hasMore=True
        page1 = client_a.get("/api/reports/?limit=2&offset=0", HTTP_ACCEPT_ENCODING="gzip")
        self.assertEqual(page1.status_code, 200)
        self.assertEqual(len(page1.data["items"]), 2)
        self.assertEqual(page1.data["total"], 3)
        self.assertEqual(page1.data["limit"], 2)
        self.assertEqual(page1.data["offset"], 0)
        self.assertTrue(page1.data["hasMore"])
        self.assertEqual(page1.get("Content-Encoding"), "gzip")

        # 2. Verify NO inline base64 data:image/ blobs leak into feed list response
        first_item = page1.data["items"][0]
        self.assertTrue(first_item["coverImage"].startswith("http"))
        self.assertIn("/api/reports/", first_item["coverImage"])
        self.assertIn("/images/", first_item["coverImage"])
        self.assertNotIn("data:image/", first_item["coverImage"])
        self.assertTrue(first_item["reporterAvatar"].startswith("http"))
        self.assertIn(f"/api/users/{self.resident_a.id}/avatar/", first_item["reporterAvatar"])

        # 3. Fetch the binary report image URL + verify ETag 304 caching
        img_path = first_item["coverImage"].split("testserver", 1)[-1]
        img_res = client_a.get(img_path)
        self.assertEqual(img_res.status_code, 200)
        self.assertTrue(img_res["Content-Type"].startswith("image/"))
        self.assertGreater(len(img_res.content), 20)
        self.assertIn("ETag", img_res)

        img_304 = client_a.get(img_path, HTTP_IF_NONE_MATCH=img_res["ETag"])
        self.assertEqual(img_304.status_code, 304)

        # 4. Fetch the binary user avatar URL + verify ETag 304 caching
        avatar_path = first_item["reporterAvatar"].split("testserver", 1)[-1]
        av_res = client_a.get(avatar_path)
        self.assertEqual(av_res.status_code, 200)
        self.assertTrue(av_res["Content-Type"].startswith("image/"))
        av_304 = client_a.get(avatar_path, HTTP_IF_NONE_MATCH=av_res["ETag"])
        self.assertEqual(av_304.status_code, 304)

        # 5. Second page: offset=2 returns remaining 1 item and hasMore=False
        page2 = client_a.get("/api/reports/?limit=2&offset=2")
        self.assertEqual(page2.status_code, 200)
        self.assertEqual(len(page2.data["items"]), 1)
        self.assertFalse(page2.data["hasMore"])

        # 6. Invalid/huge limit query params are safely clamped without 500
        clamped = client_a.get("/api/reports/?limit=9999&offset=-5")
        self.assertEqual(clamped.status_code, 200)
        self.assertEqual(clamped.data["limit"], 50)
        self.assertEqual(clamped.data["offset"], 0)

    def test_persistent_replay_lifecycle_supabase_upload_range_recovery_and_moderation(self):
        from unittest.mock import MagicMock, patch
        from django.core.files.uploadedfile import SimpleUploadedFile
        from django.test import override_settings
        from reports.views import LIVE_ROOM_FRAMES, LIVE_ROOM_VIEWERS

        admin_user = User.objects.create_user(
            email="live-admin@fix9ja.org",
            password="Password123!",
            name="Live Admin",
            role="ADMIN",
        )
        staff_user = User.objects.create_user(
            email="live-staff@fix9ja.org",
            password="Password123!",
            name="Live Staff",
            role="STAFF",
        )

        client_a = self._client_for(self.resident_a)
        client_b = self._client_for(self.resident_b)
        client_staff = self._client_for(staff_user)
        client_admin = self._client_for(admin_user)

        # Valid ISO-BMFF MP4 byte sequence (ftyp + moov + mdat payload)
        mp4_bytes = (
            b"\x00\x00\x00\x18ftypmp42\x00\x00\x00\x00mp42isom"
            b"\x00\x00\x00\x08moov\x00\x00\x01\x00mdat" + (b"\x42" * 4096)
        )

        # 1. Start live broadcast -> isLive=True, replayStatus=RECORDING
        start_res = client_a.post(
            "/api/reports/",
            {
                "title": "Live Flooding on Broad Street",
                "description": "Real-time flood level broadcast",
                "categoryId": str(self.category.id),
                "publicArea": "Lagos Island, Lagos State",
                "isLive": True,
            },
            format="json",
        )
        self.assertEqual(start_res.status_code, 201)
        rep = start_res.data["report"]
        rep_id = rep["id"]
        self.assertEqual(rep["isLive"], 1)
        self.assertEqual(rep["replayStatus"], "RECORDING")

        # 2. Viewer joins, reacts, and comments -> peakViewers tracked
        join_res = client_b.post(f"/api/reports/{rep_id}/live-join/", {"viewerName": "Mary"}, format="json")
        self.assertEqual(join_res.status_code, 200)
        self.assertEqual(join_res.data["viewersCount"], 1)
        self.assertEqual(join_res.data["peakViewers"], 1)

        client_b.post(f"/api/reports/{rep_id}/react/", {"reactionType": "LOVE"}, format="json")
        client_b.post(f"/api/reports/{rep_id}/comments/", {"content": "Please stay safe!"}, format="json")

        # 3. End live broadcast -> isLive=False immediately, replayStatus=PROCESSING; duplicate end-live is safe
        end_res_1 = client_a.post(
            f"/api/reports/{rep_id}/end-live/",
            {"expectingReplay": True, "durationSeconds": 42},
            format="json",
        )
        self.assertEqual(end_res_1.status_code, 200)
        self.assertFalse(end_res_1.data["alreadyEnded"])
        self.assertEqual(end_res_1.data["report"]["isLive"], 0)
        self.assertEqual(end_res_1.data["report"]["replayStatus"], "PROCESSING")
        self.assertEqual(end_res_1.data["report"]["peakViewers"], 1)

        end_res_2 = client_a.post(
            f"/api/reports/{rep_id}/end-live/",
            {"expectingReplay": True},
            format="json",
        )
        self.assertEqual(end_res_2.status_code, 200)
        self.assertTrue(end_res_2.data["alreadyEnded"])

        # Active live alerts must no longer contain the ended broadcast
        alerts = client_b.get("/api/reports/live-alerts/").data["alerts"]
        self.assertFalse(any(a["id"] == rep_id for a in alerts))

        # 4. In production without persistent storage configured, upload MUST fail cleanly (never fake SAVED!)
        with override_settings(IS_PRODUCTION=True, SUPABASE_URL="", SUPABASE_SERVICE_ROLE_KEY="", CLOUDINARY_CLOUD_NAME=""):
            fail_file = SimpleUploadedFile("live.mp4", mp4_bytes, content_type="video/mp4")
            fail_res = client_a.post(
                f"/api/reports/{rep_id}/replay-upload/",
                {"video": fail_file, "durationSeconds": "42"},
                format="multipart",
            )
            self.assertEqual(fail_res.status_code, 503)
            self.assertEqual(fail_res.data["replayStatus"], "FAILED")
            self.assertFalse(fail_res.data["report"]["hasReplay"])

        # 5. Upload MP4 to Supabase Storage (mocked POST + HEAD verification) -> verified SAVED!
        mock_post_resp = MagicMock(status_code=200)
        mock_head_resp = MagicMock(status_code=200, headers={"Content-Length": str(len(mp4_bytes))})
        with override_settings(
            IS_PRODUCTION=True,
            SUPABASE_URL="https://demo-project.supabase.co",
            SUPABASE_SERVICE_ROLE_KEY="test-service-role-key",
            SUPABASE_VIDEO_BUCKET="fix9ja-replays",
            SUPABASE_STORAGE_PUBLIC=True,
        ):
            with patch("reports.video_storage.requests.post", return_value=mock_post_resp) as m_post, \
                 patch("reports.video_storage.requests.head", return_value=mock_head_resp) as m_head:
                ok_file = SimpleUploadedFile("live_replay.mp4", mp4_bytes, content_type="video/mp4")
                up_res = client_a.post(
                    f"/api/reports/{rep_id}/replay-upload/",
                    {"video": ok_file, "durationSeconds": "42"},
                    format="multipart",
                )
                self.assertEqual(up_res.status_code, 200, up_res.data)
                self.assertEqual(up_res.data["replayStatus"], "SAVED")
                saved_rep = up_res.data["report"]
                self.assertTrue(saved_rep["hasReplay"])
                self.assertEqual(saved_rep["videoStorageProvider"], "supabase")
                self.assertIn("https://demo-project.supabase.co/storage/v1/object/public/fix9ja-replays/replays/", saved_rep["videoUrl"])
                self.assertEqual(saved_rep["videoSizeBytes"], len(mp4_bytes))
                self.assertEqual(saved_rep["videoDurationSeconds"], 42)
                self.assertEqual(saved_rep["peakViewers"], 1)
                self.assertEqual(saved_rep["commentsCount"], 1)
                self.assertGreaterEqual(saved_rep["reactionsCount"], 1)
                m_post.assert_called_once()
                m_head.assert_called_once()

        # Simulate backend restart (clear in-memory dicts) -> replay URL & comments still intact from PostgreSQL
        LIVE_ROOM_VIEWERS.clear()
        LIVE_ROOM_FRAMES.clear()
        after_restart = client_b.get(f"/api/reports/{rep_id}/").data["report"]
        self.assertTrue(after_restart["hasReplay"])
        self.assertEqual(after_restart["replayStatus"], "SAVED")
        self.assertEqual(after_restart["commentsCount"], 1)

        # 6. Second live by same user -> local_dev upload & HTTP 206 Range + HEAD seeking test
        start2 = client_a.post(
            "/api/reports/",
            {
                "title": "Second Broadcast by Same User",
                "description": "Testing local_dev multipart + HTTP 206 seeking",
                "categoryId": str(self.category.id),
                "publicArea": "Ikeja, Lagos State",
                "isLive": True,
            },
            format="json",
        )
        self.assertEqual(start2.status_code, 201)
        rep2_id = start2.data["report"]["id"]

        # Non-owner STAFF cannot end or upload replay for another user's live
        self.assertEqual(client_staff.post(f"/api/reports/{rep2_id}/end-live/", {}, format="json").status_code, 403)

        # ADMIN CAN end another user's live broadcast (moderation)
        self.assertEqual(
            client_admin.post(f"/api/reports/{rep2_id}/end-live/", {"expectingReplay": True}, format="json").status_code,
            200,
        )

        # Broadcaster uploads MP4 using local_dev storage (non-prod) and second user seeks via HTTP 206 Range
        local_file = SimpleUploadedFile("second_live.mp4", mp4_bytes, content_type="video/mp4")
        up2 = client_a.post(
            f"/api/reports/{rep2_id}/replay-upload/",
            {"video": local_file, "durationSeconds": "15"},
            format="multipart",
        )
        self.assertEqual(up2.status_code, 200, up2.data)
        self.assertEqual(up2.data["replayStatus"], "SAVED")

        head_vid = client_b.head(f"/api/reports/{rep2_id}/video/")
        self.assertEqual(head_vid.status_code, 200)
        self.assertEqual(head_vid["Accept-Ranges"], "bytes")

        range_vid = client_b.get(f"/api/reports/{rep2_id}/video/", HTTP_RANGE="bytes=0-255")
        self.assertEqual(range_vid.status_code, 206)
        self.assertEqual(range_vid["Content-Range"], f"bytes 0-255/{len(mp4_bytes)}")
        self.assertEqual(len(range_vid.content), 256)

        # First saved replay MUST still be intact and untouched after second broadcast
        first_still_ok = client_b.get(f"/api/reports/{rep_id}/").data["report"]
        self.assertTrue(first_still_ok["hasReplay"])

        # 7. Historical broken /media/videos/ 404 record must NEVER advertise hasReplay=True
        broken_legacy = Report.objects.create(
            title="Historical Ephemeral Disk Replay",
            description="Recorded before persistent cloud storage",
            reporter=self.resident_a,
            category=self.category,
            is_live=False,
            video_url="/media/videos/live_does_not_exist_999.mp4",
        )
        broken_detail = client_b.get(f"/api/reports/{broken_legacy.id}/").data["report"]
        self.assertFalse(broken_detail["hasReplay"])
        self.assertEqual(broken_detail["replayStatus"], "FAILED")
        self.assertIsNone(broken_detail["videoUrl"])
        self.assertTrue(broken_detail["replayError"])

        # Clean up local_dev file via explicit admin delete
        self.assertEqual(client_admin.delete(f"/api/reports/{rep2_id}/").status_code, 200)

    def test_egress_deferred_blobs_lru_cache_frame_dedup_and_single_replay_idempotency(self):
        from django.db import connection
        from django.test.utils import CaptureQueriesContext
        from django.core.files.uploadedfile import SimpleUploadedFile
        from django.test import override_settings
        from unittest.mock import patch
        from core.media_cache import AVATAR_MEDIA_CACHE, REPORT_MEDIA_CACHE
        from core.models import Notification
        from reports.models import ReportImage, ReportComment

        AVATAR_MEDIA_CACHE.clear()
        REPORT_MEDIA_CACHE.clear()

        # Store real base64 avatar + photo + audio + absolute dead Render /media/videos/ URL
        buf = io.BytesIO()
        Image.new("RGB", (64, 64), color=(0, 135, 81)).save(buf, format="JPEG", quality=80)
        b64_img = "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode("ascii")

        self.resident_a.avatar = b64_img
        self.resident_a.save(update_fields=["avatar"])

        rep = Report.objects.create(
            title="Egress Audit Live",
            description="Checking deferred blobs and caching",
            reporter=self.resident_a,
            category=self.category,
            is_live=True,
            replay_status="RECORDING",
            audio_url="data:audio/mp4;base64," + base64.b64encode(b"\x00\x00\x00\x18ftypmp42" + b"\x00" * 64).decode("ascii"),
        )
        img_obj = ReportImage.objects.create(report=rep, url=b64_img)
        ReportComment.objects.create(report=rep, user=self.resident_a, user_name=self.resident_a.name, content="Live check")
        Notification.objects.create(
            recipient=self.resident_b,
            actor=self.resident_a,
            report=rep,
            type="NEW_REPORT",
            title="LIVE",
            message="Resident A is live",
        )

        client_a = self._client_for(self.resident_a)
        client_b = self._client_for(self.resident_b)

        # 1. Verify feed, detail, live-state, live-alerts, and notifications NEVER pull raw base64 blobs
        for path in [
            "/api/reports/?limit=20",
            f"/api/reports/{rep.id}/",
            f"/api/reports/{rep.id}/live-state/?omitFrame=1",
            "/api/reports/live-alerts/",
            "/api/users/notifications/",
        ]:
            with CaptureQueriesContext(connection) as ctx:
                resp = client_b.get(path)
                self.assertEqual(resp.status_code, 200, f"{path} failed: {resp.data}")
            # Ensure no query selects raw `reports_reportimage`.`url` or `core_user`.`avatar`
            # outside SQL `CASE`/`SUBSTR` summarization
            for q in ctx.captured_queries:
                sql_stripped = re.sub(r'SUBSTR\([^)]+\)', '', q["sql"])
                self.assertNotIn('"reports_reportimage"."url",', sql_stripped, f"Un-deferred image url on {path}")
                self.assertNotIn('"core_user"."avatar",', sql_stripped, f"Un-deferred user avatar on {path}")
                self.assertNotIn('"reports_report"."video_url",', sql_stripped, f"Un-deferred video_url on {path}")
                self.assertNotIn('"reports_report"."audio_url",', sql_stripped, f"Un-deferred audio_url on {path}")

        # 2. Verify LRU cache serves repeat image & avatar fetches with ZERO DB queries + immutable Cache-Control
        img_path = f"/api/reports/{rep.id}/images/{img_obj.id}/?variant=feed"
        r1 = client_b.get(img_path)
        self.assertEqual(r1.status_code, 200)
        self.assertIn("immutable", r1["Cache-Control"])
        with CaptureQueriesContext(connection) as ctx_img:
            r2 = client_b.get(img_path)
            self.assertEqual(r2.status_code, 200)
            self.assertEqual(len(ctx_img.captured_queries), 0)
        # ETag 304 check (both strong and proxy-weakened W/"..." ETags!)
        r3 = client_b.get(img_path, HTTP_IF_NONE_MATCH=r1["ETag"])
        self.assertEqual(r3.status_code, 304)
        r3_weak = client_b.get(img_path, HTTP_IF_NONE_MATCH=f'W/{r1["ETag"]}')
        self.assertEqual(r3_weak.status_code, 304)
        self.assertEqual(len(r3_weak.content), 0)

        # Thumbnail variant check (`?variant=thumb`)
        r_thumb = client_b.get(f"/api/reports/{rep.id}/images/{img_obj.id}/?variant=thumb")
        self.assertEqual(r_thumb.status_code, 200)
        self.assertIn("immutable", r_thumb["Cache-Control"])

        avatar_path = f"/api/users/{self.resident_a.id}/avatar/?v=1234abcd"
        a1 = client_b.get(avatar_path)
        self.assertEqual(a1.status_code, 200)
        self.assertIn("immutable", a1["Cache-Control"])
        with CaptureQueriesContext(connection) as ctx_av:
            a2 = client_b.get(avatar_path)
            self.assertEqual(a2.status_code, 200)
            self.assertEqual(len(ctx_av.captured_queries), 0)
        a3_weak = client_b.get(avatar_path, HTTP_IF_NONE_MATCH=f'W/{a1["ETag"]}')
        self.assertEqual(a3_weak.status_code, 304)
        self.assertEqual(len(a3_weak.content), 0)

        # 2b. Verify ReportAudioStreamView never gzips binary audio, supports HEAD, 206 Range, weak-ETag 304, and 0-SQL LRU cache
        audio_path = f"/api/reports/{rep.id}/audio/"
        aud1 = client_b.get(audio_path, HTTP_ACCEPT_ENCODING="gzip")
        self.assertEqual(aud1.status_code, 200)
        self.assertEqual(aud1["Content-Type"], "audio/mp4")
        self.assertNotIn("Content-Encoding", aud1)
        self.assertIn("immutable", aud1["Cache-Control"])
        self.assertTrue(aud1.get("ETag"))
        with CaptureQueriesContext(connection) as ctx_aud:
            aud2 = client_b.get(audio_path)
            self.assertEqual(aud2.status_code, 200)
            self.assertEqual(len(ctx_aud.captured_queries), 0)
        aud_head = client_b.head(audio_path)
        self.assertEqual(aud_head.status_code, 200)
        self.assertEqual(aud_head["Accept-Ranges"], "bytes")
        aud_304 = client_b.get(audio_path, HTTP_IF_NONE_MATCH=f'W/{aud1["ETag"]}')
        self.assertEqual(aud_304.status_code, 304)
        self.assertEqual(len(aud_304.content), 0)
        aud_range = client_b.get(audio_path, HTTP_RANGE="bytes=0-31")
        self.assertEqual(aud_range.status_code, 206)
        self.assertEqual(len(aud_range.content), 32)

        # 3. Verify LiveFrameView deduplicates unchanged sequence with 304 Not Modified (0 bytes)
        push_r = client_a.post(f"/api/reports/{rep.id}/live-frame/", {"frameDataUrl": b64_img}, format="json")
        self.assertEqual(push_r.status_code, 200)
        seq = push_r.data["seq"]
        f_first = client_b.get(f"/api/reports/{rep.id}/live-frame/")
        self.assertEqual(f_first.status_code, 200)
        self.assertEqual(f_first["X-Live-Seq"], str(seq))
        f_dup = client_b.get(f"/api/reports/{rep.id}/live-frame/?afterSeq={seq}")
        self.assertEqual(f_dup.status_code, 304)
        self.assertEqual(len(f_dup.content), 0)

        # 4. Verify single-replay idempotency + Supabase Smart CDN Cache-Control + deterministic key
        mp4_bytes = b"\x00\x00\x00\x18ftypmp42\x00\x00\x00\x00mp42isom" + (b"\x22" * 1024)
        post_calls = []

        class _FakeResp:
            def __init__(self, status_code=200, headers=None):
                self.status_code = status_code
                self.headers = headers or {}
                self.text = "ok"

            def json(self):
                return {"Key": "fix9ja-replays/ok"}

        def _fake_post(url, headers=None, data=None, **kwargs):
            post_calls.append((url, headers))
            return _FakeResp(200)

        def _fake_head(url, **kwargs):
            return _FakeResp(200, {"Content-Length": str(len(mp4_bytes))})

        with override_settings(
            IS_PRODUCTION=True,
            SUPABASE_URL="https://demo.supabase.co",
            SUPABASE_SERVICE_ROLE_KEY="srv-secret",
            SUPABASE_VIDEO_BUCKET="fix9ja-replays",
            SUPABASE_STORAGE_PUBLIC=True,
        ):
            with patch("reports.video_storage.requests.post", side_effect=_fake_post), \
                 patch("reports.video_storage.requests.head", side_effect=_fake_head):
                up1 = client_a.post(
                    f"/api/reports/{rep.id}/replay-upload/",
                    {"video": SimpleUploadedFile("r1.mp4", mp4_bytes, content_type="video/mp4")},
                    format="multipart",
                )
                self.assertEqual(up1.status_code, 200, up1.data)
                self.assertEqual(len(post_calls), 1)
                self.assertIn(f"/replays/{rep.id}/replay.mp4", post_calls[0][0])
                self.assertEqual(post_calls[0][1]["Cache-Control"], "max-age=31536000")

                # Second upload retry must be idempotent (0 extra Supabase uploads!)
                up2 = client_a.post(
                    f"/api/reports/{rep.id}/replay-upload/",
                    {"video": SimpleUploadedFile("r2.mp4", mp4_bytes, content_type="video/mp4")},
                    format="multipart",
                )
                self.assertEqual(up2.status_code, 200, up2.data)
                self.assertTrue(up2.data.get("alreadySaved"))
                self.assertEqual(len(post_calls), 1)

        # 5. Verify absolute Render /media/videos/ URL pointing to missing disk file is honestly FAILED
        abs_dead = Report.objects.create(
            title="Absolute Dead Render Replay",
            description="Legacy absolute URL",
            reporter=self.resident_a,
            category=self.category,
            is_live=False,
            video_url="https://fix9ja-mobile.onrender.com/media/videos/live_504f10ab-missing.mp4",
        )
        dead_detail = client_b.get(f"/api/reports/{abs_dead.id}/").data["report"]
        self.assertFalse(dead_detail["hasReplay"])
        self.assertEqual(dead_detail["replayStatus"], "FAILED")
        self.assertIsNone(dead_detail["videoUrl"])

    def test_launch_security_comments_reactions_email_privacy_and_supabase_402(self):
        from django.core.files.uploadedfile import SimpleUploadedFile
        from django.test import override_settings
        from unittest.mock import patch

        report = Report.objects.create(
            title="Launch Security Road Defect",
            description="Checking auth and email redaction",
            reporter=self.resident_a,
            category=self.category,
            is_live=False,
        )

        # Authenticated comment by resident B
        client_a = self._client_for(self.resident_a)
        client_b = self._client_for(self.resident_b)
        client_staff = self._client_for(self.staff_admin)
        anon_client = APIClient()

        # 1. Unauthenticated comment and reaction writes MUST be rejected & create zero guest users
        users_before = User.objects.count()
        unauth_comment = anon_client.post(
            f"/api/reports/{report.id}/comments/",
            {"content": "Anonymous spam attempt", "userName": "Anon"},
            format="json",
        )
        self.assertIn(unauth_comment.status_code, (401, 403))

        unauth_react = anon_client.post(
            f"/api/reports/{report.id}/react/",
            {"reactionType": "LOVE", "guestId": "guest-spammer-999"},
            format="json",
        )
        self.assertIn(unauth_react.status_code, (401, 403))

        unauth_unreact = anon_client.delete(
            f"/api/reports/{report.id}/react/",
            {"guestId": "guest-spammer-999"},
            format="json",
        )
        self.assertIn(unauth_unreact.status_code, (401, 403))
        self.assertEqual(User.objects.count(), users_before)

        # Spoofing X-User-Email header on comment/react writes must also fail
        spoof_comment = anon_client.post(
            f"/api/reports/{report.id}/comments/",
            {"content": "Header spoof attempt"},
            format="json",
            HTTP_X_USER_EMAIL=self.resident_a.email,
        )
        self.assertIn(spoof_comment.status_code, (401, 403))

        # Authenticated comment & reaction succeed
        ok_comment = client_b.post(
            f"/api/reports/{report.id}/comments/",
            {"content": "Verified resident comment"},
            format="json",
        )
        self.assertEqual(ok_comment.status_code, 201)
        ok_react = client_b.post(
            f"/api/reports/{report.id}/react/",
            {"reactionType": "LOVE"},
            format="json",
        )
        self.assertEqual(ok_react.status_code, 200)

        # 2. Public unauthenticated reads MUST redact reporterEmail & commenter userEmail
        public_list = anon_client.get("/api/reports/?limit=20").data["items"]
        pub_rep = next(r for r in public_list if r["id"] == str(report.id))
        self.assertIsNone(pub_rep["reporterEmail"])
        self.assertIsNone(pub_rep["assignedStaffEmail"])
        self.assertEqual(len(pub_rep["comments"]), 1)
        self.assertIsNone(pub_rep["comments"][0]["userEmail"])

        public_detail = anon_client.get(f"/api/reports/{report.id}/").data["report"]
        self.assertIsNone(public_detail["reporterEmail"])
        self.assertIsNone(public_detail["comments"][0]["userEmail"])

        public_comments = anon_client.get(f"/api/reports/{report.id}/comments/").data["comments"]
        self.assertIsNone(public_comments[0]["userEmail"])

        # Another resident (resident B) must NOT see resident A's reporterEmail, but sees their own comment email
        b_detail = client_b.get(f"/api/reports/{report.id}/").data["report"]
        self.assertIsNone(b_detail["reporterEmail"])
        self.assertEqual(b_detail["comments"][0]["userEmail"], self.resident_b.email)

        # Report owner (resident A) sees their own reporterEmail, NOT resident B's comment email
        a_detail = client_a.get(f"/api/reports/{report.id}/").data["report"]
        self.assertEqual(a_detail["reporterEmail"], self.resident_a.email)
        self.assertIsNone(a_detail["comments"][0]["userEmail"])

        # Staff/Admin sees reporterEmail and commenter userEmail for operations
        staff_detail = client_staff.get(f"/api/reports/{report.id}/").data["report"]
        self.assertEqual(staff_detail["reporterEmail"], self.resident_a.email)
        self.assertEqual(staff_detail["comments"][0]["userEmail"], self.resident_b.email)

        # Unauthorized ?reporterEmail= filter must not enumerate another user's reports
        anon_enum = anon_client.get(f"/api/reports/?reporterEmail={self.resident_a.email}")
        self.assertEqual(anon_enum.status_code, 200)
        self.assertEqual(anon_enum.data["items"], [])

        # 3. Supabase Storage HTTP 402 (exceed_egress_quota) returns clean 503 & marks FAILED
        live_rep = Report.objects.create(
            title="Live 402 Quota Test",
            description="Testing HTTP 402 handling",
            reporter=self.resident_a,
            category=self.category,
            is_live=True,
            replay_status="RECORDING",
        )

        class _Quota402Resp:
            status_code = 402
            text = '{"message":"Service for this project is restricted due to the following violations: exceed_egress_quota."}'

            def json(self):
                return {"message": "Service for this project is restricted due to the following violations: exceed_egress_quota."}

        mp4_bytes = b"\x00\x00\x00\x18ftypisom\x00\x00\x02\x00isomiso2" + (b"\x00" * 512)
        with override_settings(
            IS_PRODUCTION=True,
            SUPABASE_URL="https://demo.supabase.co",
            SUPABASE_SERVICE_ROLE_KEY="srv-secret",
            SUPABASE_VIDEO_BUCKET="fix9ja-replays",
            SUPABASE_STORAGE_PUBLIC=True,
        ):
            with patch("reports.video_storage.requests.post", return_value=_Quota402Resp()):
                up_402 = client_a.post(
                    f"/api/reports/{live_rep.id}/replay-upload/",
                    {"video": SimpleUploadedFile("clip.mp4", mp4_bytes, content_type="video/mp4")},
                    format="multipart",
                )
        self.assertEqual(up_402.status_code, 503)
        self.assertEqual(up_402.data.get("replayStatus"), "FAILED")
        self.assertIn("temporarily unavailable", up_402.data.get("error", "").lower())
        live_rep.refresh_from_db()
        self.assertEqual(live_rep.replay_status, "FAILED")
        self.assertFalse(live_rep.is_live)

    def test_multipart_ordinary_video_upload_preserves_auth_fields_and_returns_clear_storage_error(self):
        import json
        import tempfile
        from unittest.mock import patch
        from django.core.files.uploadedfile import SimpleUploadedFile
        from django.test import override_settings

        client_a = self._client_for(self.resident_a)
        mp4_bytes = (
            b"\x00\x00\x00\x18ftypmp42\x00\x00\x00\x00mp42isom"
            b"\x00\x00\x00\x08moov\x00\x00\x01\x00mdat" + (b"\x21" * 2048)
        )
        sample_img = (
            "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="
        )
        sample_audio = "data:audio/mp4;base64,AAAAIGZ0eXBNNEEg"

        # 1. Multipart upload with JWT auth, JSON-encoded images, audioUrl, and string isLive='false'
        with tempfile.TemporaryDirectory() as tmp_media:
            with override_settings(
                IS_PRODUCTION=False,
                MEDIA_ROOT=tmp_media,
                SUPABASE_URL="",
                SUPABASE_SERVICE_ROLE_KEY="",
            ):
                res = client_a.post(
                    "/api/reports/",
                    {
                        "title": "720p Road Crater Video Evidence",
                        "description": "Compressed 720p multipart video evidence with photo and voice note.",
                        "categoryId": str(self.category.id),
                        "severity": "HIGH",
                        "publicArea": "Ikeja, Lagos State",
                        "latitude": "6.6018",
                        "longitude": "3.3515",
                        "isLive": "false",
                        "durationSeconds": "42",
                        "images": json.dumps([sample_img]),
                        "audioUrl": sample_audio,
                        "video": SimpleUploadedFile("evidence_720p.mp4", mp4_bytes, content_type="video/mp4"),
                    },
                    format="multipart",
                )
        self.assertEqual(res.status_code, 201, res.data)
        created = res.data["report"]
        self.assertEqual(created["isLive"], 0)
        self.assertEqual(created["replayStatus"], "SAVED")
        self.assertTrue(created["videoUrl"].endswith(f"/api/reports/{created['id']}/video/"))
        self.assertTrue(bool(created.get("audioUrl")))
        self.assertGreaterEqual(len(created.get("imageUrls") or []), 1)

        # 2. When Supabase Storage rejects with HTTP 402, return clear 503 error and do NOT leave an orphaned report
        before_count = Report.objects.count()

        class _Quota402Resp:
            status_code = 402
            text = '{"message":"exceed_egress_quota"}'

            def json(self):
                return {"message": "exceed_egress_quota"}

        with override_settings(
            IS_PRODUCTION=True,
            SUPABASE_URL="https://demo.supabase.co",
            SUPABASE_SERVICE_ROLE_KEY="srv-secret",
            SUPABASE_VIDEO_BUCKET="fix9ja-replays",
            SUPABASE_STORAGE_PUBLIC=True,
        ):
            with patch("reports.video_storage.requests.post", return_value=_Quota402Resp()):
                err_res = client_a.post(
                    "/api/reports/",
                    {
                        "title": "Blocked Quota Video",
                        "description": "Should fail cleanly with clear 503 error",
                        "categoryId": str(self.category.id),
                        "publicArea": "Lekki, Lagos State",
                        "isLive": "false",
                        "video": SimpleUploadedFile("blocked_720p.mp4", mp4_bytes, content_type="video/mp4"),
                    },
                    format="multipart",
                )
        self.assertEqual(err_res.status_code, 503, err_res.data)
        self.assertEqual(err_res.data.get("code"), "VIDEO_STORAGE_UNAVAILABLE")
        self.assertIn("temporarily unavailable", err_res.data.get("error", "").lower())
        self.assertEqual(Report.objects.count(), before_count)

    def test_cloudinary_live_replay_upload_retry_metadata_and_playback(self):
        from unittest.mock import patch
        from django.core.files.uploadedfile import SimpleUploadedFile
        from django.test import override_settings

        client_a = self._client_for(self.resident_a)
        mp4_bytes = (
            b"\x00\x00\x00\x18ftypmp42\x00\x00\x00\x00mp42isom"
            b"\x00\x00\x00\x08moov\x00\x00\x01\x00mdat" + (b"\x55" * 1024)
        )

        # 1. Start a live broadcast
        start_res = client_a.post(
            "/api/reports/",
            {
                "title": "Live Flooding on Third Mainland",
                "description": "Streaming live drainage overflow.",
                "categoryId": str(self.category.id),
                "severity": "CRITICAL",
                "publicArea": "Yaba, Lagos State",
                "isLive": True,
            },
            format="json",
        )
        self.assertEqual(start_res.status_code, 201, start_res.data)
        report_id = start_res.data["report"]["id"]

        # 2. Failed Cloudinary upload must mark replayStatus=FAILED and NOT store a fake URL
        class _FailCloudinaryResp:
            status_code = 500
            text = '{"error":{"message":"Cloudinary temporary failure"}}'

            def json(self):
                return {"error": {"message": "Cloudinary temporary failure"}}

        with override_settings(
            IS_PRODUCTION=True,
            CLOUDINARY_CLOUD_NAME="demo-cloud",
            CLOUDINARY_API_KEY="demo-key",
            CLOUDINARY_API_SECRET="demo-secret",
            CLOUDINARY_VIDEO_FOLDER="fix9ja/replays",
            SUPABASE_URL="https://full-bucket.supabase.co",
            SUPABASE_SERVICE_ROLE_KEY="srv-secret",
        ):
            with patch("reports.video_storage.requests.post", return_value=_FailCloudinaryResp()):
                fail_res = client_a.post(
                    f"/api/reports/{report_id}/replay-upload/",
                    {
                        "video": SimpleUploadedFile("live_replay.mp4", mp4_bytes, content_type="video/mp4"),
                    },
                    format="multipart",
                )
        self.assertEqual(fail_res.status_code, 400, fail_res.data)
        self.assertEqual(fail_res.data.get("replayStatus"), "FAILED")
        rep_after_fail = Report.objects.get(id=report_id)
        self.assertIsNone(rep_after_fail.video_url)

        # 3. Retry upload succeeds via Cloudinary, stores metadata, and playback redirects cleanly
        expected_url = f"https://res.cloudinary.com/demo-cloud/video/upload/v1700000000/fix9ja/replays/live_{report_id}.mp4"

        class _OkCloudinaryResp:
            status_code = 200
            text = "{}"

            def json(self):
                return {
                    "public_id": f"fix9ja/replays/live_{report_id}",
                    "secure_url": expected_url,
                    "resource_type": "video",
                    "format": "mp4",
                    "bytes": len(mp4_bytes),
                    "duration": 14.6,
                }

        class _OkHeadResp:
            status_code = 200
            headers = {"Content-Length": str(len(mp4_bytes))}

        with override_settings(
            IS_PRODUCTION=True,
            CLOUDINARY_CLOUD_NAME="demo-cloud",
            CLOUDINARY_API_KEY="demo-key",
            CLOUDINARY_API_SECRET="demo-secret",
            CLOUDINARY_VIDEO_FOLDER="fix9ja/replays",
            SUPABASE_URL="https://full-bucket.supabase.co",
            SUPABASE_SERVICE_ROLE_KEY="srv-secret",
        ):
            with patch("reports.video_storage.requests.post", return_value=_OkCloudinaryResp()) as mock_post, patch(
                "reports.video_storage.requests.head", return_value=_OkHeadResp()
            ):
                ok_res = client_a.post(
                    f"/api/reports/{report_id}/replay-upload/",
                    {
                        "video": SimpleUploadedFile("live_replay.mp4", mp4_bytes, content_type="video/mp4"),
                    },
                    format="multipart",
                )

        self.assertEqual(ok_res.status_code, 200, ok_res.data)
        self.assertIn("api.cloudinary.com/v1_1/demo-cloud/video/upload", mock_post.call_args.args[0])
        self.assertEqual(ok_res.data.get("replayStatus"), "SAVED")
        saved_rep = ok_res.data["report"]
        self.assertEqual(saved_rep["videoUrl"], expected_url)
        self.assertEqual(saved_rep["videoStorageProvider"], "cloudinary")
        self.assertEqual(saved_rep["videoStorageKey"], f"fix9ja/replays/live_{report_id}")
        self.assertEqual(saved_rep["videoSizeBytes"], len(mp4_bytes))
        self.assertEqual(saved_rep["videoDurationSeconds"], 15)
        self.assertTrue(saved_rep["hasReplay"])

        # 4. Retrieve saved report & stream endpoint
        detail_res = client_a.get(f"/api/reports/{report_id}/")
        self.assertEqual(detail_res.status_code, 200)
        self.assertEqual(detail_res.data["report"]["videoUrl"], expected_url)

        stream_res = self.client.get(f"/api/reports/{report_id}/video/")
        self.assertEqual(stream_res.status_code, 302)
        self.assertEqual(stream_res["Location"], expected_url)

    def test_editable_comments_user_flagging_admin_only_moderation_and_warning_email(self):
        from django.core import mail
        from django.test import override_settings
        from core.models import Notification

        staff_only_user = User.objects.create_user(
            email="field_staff@fix9ja.test",
            password="Password123!",
            name="Field Staff",
            role="STAFF",
        )
        client_a = self._client_for(self.resident_a)
        client_b = self._client_for(self.resident_b)
        staff_client = self._client_for(staff_only_user)
        admin_client = self._client_for(self.staff_admin)

        # 1. Create a report and post a comment as resident_a
        rep_res = client_a.post(
            "/api/reports/",
            {
                "title": "Blocked Culvert on Allen Avenue",
                "description": "Needs urgent clearing before rain.",
                "categoryId": str(self.category.id),
                "severity": "HIGH",
                "publicArea": "Ikeja, Lagos State",
            },
            format="json",
        )
        self.assertEqual(rep_res.status_code, 201)
        report_id = rep_res.data["report"]["id"]

        cmt_res = client_a.post(
            f"/api/reports/{report_id}/comments/",
            {"content": "Initial comment text"},
            format="json",
        )
        self.assertEqual(cmt_res.status_code, 201)
        comment_id = cmt_res.data["comment"]["id"]

        # 2. Only the comment author can edit their comment
        bad_edit = client_b.patch(
            f"/api/reports/{report_id}/comments/{comment_id}/",
            {"content": "Hijacked text"},
            format="json",
        )
        self.assertEqual(bad_edit.status_code, 403)

        good_edit = client_a.patch(
            f"/api/reports/{report_id}/comments/{comment_id}/",
            {"content": "Updated comment text"},
            format="json",
        )
        self.assertEqual(good_edit.status_code, 200, good_edit.data)
        self.assertEqual(good_edit.data["comment"]["content"], "Updated comment text")

        # 3. Resident B reports the comment for HATE_SPEECH / FRAUD
        flag_res = client_b.post(
            f"/api/reports/{report_id}/flag/",
            {
                "category": "FRAUD",
                "reason": "Impersonating an agency official",
                "commentId": comment_id,
            },
            format="json",
        )
        self.assertEqual(flag_res.status_code, 201, flag_res.data)
        flag_id = flag_res.data["flagId"]

        # 4. Staff CANNOT access moderation queue, warn users, or delete other users' comments
        self.assertEqual(staff_client.get("/api/reports/moderation-flags/").status_code, 403)
        self.assertEqual(
            staff_client.patch(
                f"/api/reports/moderation-flags/{flag_id}/",
                {"status": "DISMISSED"},
                format="json",
            ).status_code,
            403,
        )
        self.assertEqual(
            staff_client.post(
                f"/api/users/{self.resident_a.id}/warn/",
                {"category": "FRAUD", "reason": "Unauthorized staff warn"},
                format="json",
            ).status_code,
            403,
        )
        self.assertEqual(
            staff_client.delete(f"/api/reports/{report_id}/comments/{comment_id}/").status_code,
            403,
        )

        # 5. Admin CAN view moderation queue, warn user (in-app + email), and resolve flag
        flags_res = admin_client.get("/api/reports/moderation-flags/?status=OPEN")
        self.assertEqual(flags_res.status_code, 200)
        self.assertTrue(any(f["id"] == flag_id and f["category"] == "FRAUD" for f in flags_res.data["flags"]))

        mail.outbox.clear()
        with override_settings(
            EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
            EMAIL_HOST_USER="alerts@fix9ja.org",
            EMAIL_HOST_PASSWORD="app-password",
            IS_PRODUCTION=False,
        ):
            warn_res = admin_client.post(
                f"/api/users/{self.resident_a.id}/warn/",
                {
                    "category": "FRAUD",
                    "reason": "Please do not impersonate officials.",
                    "reportId": report_id,
                    "commentId": comment_id,
                },
                format="json",
            )
        self.assertEqual(warn_res.status_code, 200, warn_res.data)
        self.assertTrue(warn_res.data.get("emailSent"))
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, [self.resident_a.email])
        self.assertIn("Official Caution", mail.outbox[0].subject)
        self.assertTrue(
            Notification.objects.filter(recipient=self.resident_a, type="MODERATION_WARNING").exists()
        )

        resolve_res = admin_client.patch(
            f"/api/reports/moderation-flags/{flag_id}/",
            {"status": "RESOLVED", "reviewNote": "Warned user"},
            format="json",
        )
        self.assertEqual(resolve_res.status_code, 200)
        self.assertEqual(resolve_res.data["status"], "RESOLVED")



