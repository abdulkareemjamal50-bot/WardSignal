import sqlite3
import os
from django.core.management.base import BaseCommand
from django.db import transaction
from datetime import timezone as dt_tz
from django.utils.dateparse import parse_datetime
from django.utils import timezone
from core.models import User, StaffProfile, AuditLog
from reports.models import (
    Department, Category, Report, GeoLocation, ReportImage,
    ReportStatusHistory, InternalNote, PublicResponse, ReportComment, ReportReaction
)

def parse_iso(dt_str):
    if not dt_str:
        return timezone.now()
    parsed = parse_datetime(dt_str)
    if not parsed:
        return timezone.now()
    if timezone.is_naive(parsed):
        return timezone.make_aware(parsed, dt_tz.utc)
    return parsed

class Command(BaseCommand):
    help = "Safely import legacy data from packages/api/dev.db.backup_original into Django backend database"

    def add_arguments(self, parser):
        parser.add_argument(
            '--source',
            default='packages/api/dev.db.backup_original',
            help='Path to backup SQLite DB'
        )

    def handle(self, *args, **options):
        source_path = options['source']
        if not os.path.exists(source_path):
            self.stderr.write(f"Source file not found: {source_path}")
            return

        self.stdout.write(f"Connecting to source DB: {source_path} (read-only)...")
        src_conn = sqlite3.connect(f"file:{source_path}?mode=ro", uri=True)
        src_conn.row_factory = sqlite3.Row
        cur = src_conn.cursor()

        with transaction.atomic():
            # 1. Departments
            dept_rows = cur.execute("SELECT * FROM Department").fetchall()
            dept_count = 0
            for r in dept_rows:
                Department.objects.update_or_create(
                    id=r['id'],
                    defaults={'name': r['name']}
                )
                dept_count += 1
            self.stdout.write(f"Imported {dept_count} Departments.")

            # 2. Categories
            cat_rows = cur.execute("SELECT * FROM Category").fetchall()
            cat_count = 0
            for r in cat_rows:
                Category.objects.update_or_create(
                    id=r['id'],
                    defaults={
                        'name': r['name'],
                        'description': r['description']
                    }
                )
                cat_count += 1
            self.stdout.write(f"Imported {cat_count} Categories.")

            # 3. Users
            user_rows = cur.execute("SELECT * FROM User").fetchall()
            user_count = 0
            for r in user_rows:
                raw_hash = r['passwordHash'] or ''
                if ':' in raw_hash and not raw_hash.startswith('node_scrypt$'):
                    salt, key = raw_hash.split(':', 1)
                    django_pw = f"node_scrypt${salt}${key}"
                else:
                    django_pw = raw_hash

                role = r['role'] or 'RESIDENT'
                is_admin = role in ['ADMIN', 'SUPERADMIN']
                is_staff_role = role in ['ADMIN', 'STAFF', 'SUPERVISOR', 'MODERATOR']

                user, _ = User.objects.update_or_create(
                    id=r['id'],
                    defaults={
                        'email': (r['email'] or '').lower().strip(),
                        'password': django_pw,
                        'role': role,
                        'name': r['name'],
                        'avatar': r['avatar'],
                        'phone': r['phone'],
                        'community': r['community'] or 'Fix9ja Nigerian Civic Network',
                        'bio': r['bio'],
                        'is_active': True,
                        'is_staff': is_staff_role,
                        'is_superuser': is_admin,
                    }
                )
                if 'createdAt' in r.keys() and r['createdAt']:
                    User.objects.filter(id=user.id).update(
                        created_at=parse_iso(r['createdAt']),
                        updated_at=parse_iso(r['updatedAt']) if 'updatedAt' in r.keys() and r['updatedAt'] else parse_iso(r['createdAt'])
                    )
                user_count += 1
            self.stdout.write(f"Imported {user_count} Users.")

            # 4. Staff Profiles
            staff_rows = cur.execute("SELECT * FROM StaffProfile").fetchall()
            staff_count = 0
            for r in staff_rows:
                dept_id = r['departmentId'] if r['departmentId'] else None
                StaffProfile.objects.update_or_create(
                    id=r['id'],
                    defaults={
                        'user_id': r['userId'],
                        'department_id': dept_id,
                        'position': r['position'] or 'Field Operations Officer',
                        'employee_code': r['employeeCode'],
                        'is_active': bool(r['isActive']),
                    }
                )
                staff_count += 1
            self.stdout.write(f"Imported {staff_count} Staff Profiles.")

            # 5. Reports
            rep_rows = cur.execute("SELECT * FROM Report").fetchall()
            rep_count = 0
            for r in rep_rows:
                rep, _ = Report.objects.update_or_create(
                    id=r['id'],
                    defaults={
                        'title': r['title'],
                        'description': r['description'],
                        'severity': r['severity'] or 'MEDIUM',
                        'status': r['status'] or 'SUBMITTED',
                        'reporter_id': r['reporterId'],
                        'category_id': r['categoryId'],
                        'department_id': r['departmentId'] if r['departmentId'] else None,
                        'assigned_staff_id': r['assignedStaffId'] if r['assignedStaffId'] else None,
                        'video_url': r['videoUrl'] if 'videoUrl' in r.keys() else None,
                        'audio_url': r['audioUrl'] if 'audioUrl' in r.keys() else None,
                        'is_live': bool(r['isLive']) if 'isLive' in r.keys() and r['isLive'] else False,
                    }
                )
                if 'createdAt' in r.keys() and r['createdAt']:
                    Report.objects.filter(id=rep.id).update(
                        created_at=parse_iso(r['createdAt']),
                        updated_at=parse_iso(r['updatedAt']) if 'updatedAt' in r.keys() and r['updatedAt'] else parse_iso(r['createdAt'])
                    )
                rep_count += 1
            self.stdout.write(f"Imported {rep_count} Reports.")

            # 6. GeoLocations
            geo_rows = cur.execute("SELECT * FROM GeoLocation").fetchall()
            geo_count = 0
            for r in geo_rows:
                GeoLocation.objects.update_or_create(
                    id=r['id'],
                    defaults={
                        'report_id': r['reportId'],
                        'latitude': float(r['latitude']),
                        'longitude': float(r['longitude']),
                        'public_area': r['publicArea'],
                    }
                )
                geo_count += 1
            self.stdout.write(f"Imported {geo_count} GeoLocations.")

            # 7. Report Images
            img_rows = cur.execute("SELECT * FROM ReportImage").fetchall()
            img_count = 0
            for r in img_rows:
                ReportImage.objects.update_or_create(
                    id=r['id'],
                    defaults={
                        'report_id': r['reportId'],
                        'url': r['url'],
                    }
                )
                img_count += 1
            self.stdout.write(f"Imported {img_count} Report Images.")

            # 8. Report Status History
            hist_rows = cur.execute("SELECT * FROM ReportStatusHistory").fetchall()
            hist_count = 0
            for r in hist_rows:
                h, _ = ReportStatusHistory.objects.update_or_create(
                    id=r['id'],
                    defaults={
                        'report_id': r['reportId'],
                        'status': r['status'],
                        'changed_by_id': r['changedById'],
                        'note': r['note'],
                    }
                )
                if 'timestamp' in r.keys() and r['timestamp']:
                    ReportStatusHistory.objects.filter(id=h.id).update(
                        timestamp=parse_iso(r['timestamp'])
                    )
                hist_count += 1
            self.stdout.write(f"Imported {hist_count} Report Status History entries.")

            # 9. Internal Notes
            note_rows = cur.execute("SELECT * FROM InternalNote").fetchall()
            note_count = 0
            for r in note_rows:
                n, _ = InternalNote.objects.update_or_create(
                    id=r['id'],
                    defaults={
                        'report_id': r['reportId'],
                        'author_id': r['authorId'],
                        'content': r['content'],
                    }
                )
                if 'createdAt' in r.keys() and r['createdAt']:
                    InternalNote.objects.filter(id=n.id).update(
                        created_at=parse_iso(r['createdAt'])
                    )
                note_count += 1
            self.stdout.write(f"Imported {note_count} Internal Notes.")

            # 10. Public Responses
            resp_rows = cur.execute("SELECT * FROM PublicResponse").fetchall()
            resp_count = 0
            for r in resp_rows:
                p, _ = PublicResponse.objects.update_or_create(
                    id=r['id'],
                    defaults={
                        'report_id': r['reportId'],
                        'author_id': r['authorId'],
                        'content': r['content'],
                    }
                )
                if 'createdAt' in r.keys() and r['createdAt']:
                    PublicResponse.objects.filter(id=p.id).update(
                        created_at=parse_iso(r['createdAt'])
                    )
                resp_count += 1
            self.stdout.write(f"Imported {resp_count} Public Responses.")

            # 11. Report Comments
            com_rows = cur.execute("SELECT * FROM ReportComment").fetchall()
            com_count = 0
            for r in com_rows:
                c, _ = ReportComment.objects.update_or_create(
                    id=r['id'],
                    defaults={
                        'report_id': r['reportId'],
                        'user_id': r['userId'] if r['userId'] else None,
                        'user_name': r['userName'],
                        'user_avatar': r['userAvatar'],
                        'content': r['content'],
                    }
                )
                if 'createdAt' in r.keys() and r['createdAt']:
                    ReportComment.objects.filter(id=c.id).update(
                        created_at=parse_iso(r['createdAt'])
                    )
                com_count += 1
            self.stdout.write(f"Imported {com_count} Report Comments.")

            # 12. Report Reactions
            react_rows = cur.execute("SELECT * FROM ReportReaction").fetchall()
            react_count = 0
            for r in react_rows:
                rx, _ = ReportReaction.objects.update_or_create(
                    id=r['id'],
                    defaults={
                        'report_id': r['reportId'],
                        'user_id': r['userId'],
                        'reaction_type': r['reactionType'] or 'LIKE',
                    }
                )
                if 'createdAt' in r.keys() and r['createdAt']:
                    ReportReaction.objects.filter(id=rx.id).update(
                        created_at=parse_iso(r['createdAt'])
                    )
                react_count += 1
            self.stdout.write(f"Imported {react_count} Report Reactions.")

            # 13. Audit Logs
            audit_rows = cur.execute("SELECT * FROM AuditLog").fetchall()
            audit_count = 0
            for r in audit_rows:
                uid = r['userId']
                # Check if user exists, otherwise keep None
                valid_uid = uid if uid and User.objects.filter(id=uid).exists() else None
                a, _ = AuditLog.objects.update_or_create(
                    id=r['id'],
                    defaults={
                        'user_id': valid_uid,
                        'action': r['action'],
                        'target_id': r['targetId'],
                        'payload': r['payload'],
                    }
                )
                if 'createdAt' in r.keys() and r['createdAt']:
                    AuditLog.objects.filter(id=a.id).update(
                        created_at=parse_iso(r['createdAt'])
                    )
                audit_count += 1
            self.stdout.write(f"Imported {audit_count} Audit Logs.")

        src_conn.close()
        self.stdout.write(self.style.SUCCESS("All legacy data imported successfully!"))
