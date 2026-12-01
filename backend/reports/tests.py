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
