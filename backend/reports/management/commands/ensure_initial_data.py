import os
import json
import uuid
from django.core.management.base import BaseCommand
from django.db.models import Q
from django.utils.dateparse import parse_datetime
from reports.models import Category, Department, Report, GeoLocation, ReportImage, ReportStatusHistory
from core.models import User, StaffProfile


class Command(BaseCommand):
    help = (
        'Purges all dummy/seeded resident accounts and dummy posts, ensures essential '
        'categories, departments, and base staff/admin accounts exist, and preserves/restores '
        'real registered resident accounts and their real posts.'
    )

    def handle(self, *args, **options):
        # 1. Purge all dummy/seeded resident accounts and any reports/comments/reactions attached to them
        dummy_emails = [
            'guest@fix9ja.org',
            'resident@fix9ja.org',
            'resident@wardsignal.org',
            'resident@wardsignal.ng',
        ]
        dummy_users_qs = User.objects.filter(
            Q(email__in=dummy_emails)
            | Q(email__startswith='resident.test')
            | Q(email__startswith='guest-')
            | Q(email__startswith='adewale.balogun.')
            | Q(email__startswith='ngozi.eze.')
            | Q(name__iexact='Chidi Okafor')
        )
        dummy_report_titles = [
            'Overflowing commercial refuse dump obstructing pedestrian walkway at Allen Roundabout',
            'Burst public water pipeline gushing clean drinking water onto Bodija Market Road',
            'Dark corridor & fallen solar streetlight pole on Sabon Gari Commercial Road',
            'Illegal roadside refuse heap near Tejuosho Market entrance',
            'Deep crater on Wuse 2 Expressway near Aminu Kano Crescent causing severe gridlock',
            'Severe crater on Awolowo Road near Falomo Roundabout',
        ]
        deleted_reports, _ = Report.objects.filter(
            Q(reporter__in=dummy_users_qs) | Q(title__in=dummy_report_titles)
        ).delete()
        deleted_users, _ = dummy_users_qs.delete()

        # 2. Ensure core Categories and Departments exist
        default_categories = [
            ('Potholes & Road Damage', 'Craters, asphalt peeling, and dangerous road defects'),
            ('Flooding & Drainage', 'Blocked gutters, storm drain overflows, and street flooding'),
            ('Streetlights & Signals', 'Non-functional lights, knocked-down poles, and traffic signals'),
            ('Water & Pipeline Leaks', 'Burst mains, open public hydrants, and contamination'),
            ('Waste & Sanitation', 'Illegal dumping, overflowing dumpsters, and environmental hazards'),
            ('Public Facilities & Parks', 'Damaged sidewalks, fallen trees, and vandalized public assets'),
        ]
        for name, desc in default_categories:
            Category.objects.get_or_create(name=name, defaults={'description': desc})

        default_departments = [
            'Public Works & Roads',
            'Drainage & Water Management',
            'Electrical & Lighting',
            'Environmental Sanitation',
        ]
        for dept_name in default_departments:
            Department.objects.get_or_create(name=dept_name)

        pw_dept = Department.objects.filter(name='Public Works & Roads').first()

        # 3. Ensure default Admin & Staff accounts exist with verified password so agency triage works
        admin_user, created_admin = User.objects.get_or_create(
            email='admin@fix9ja.org',
            defaults={
                'role': 'ADMIN',
                'name': 'Chief Operations Administrator',
                'community': 'Fix9ja Nigerian Civic Network',
                'is_staff': True,
                'is_superuser': True,
            },
        )
        if created_admin or not admin_user.check_password('password123'):
            admin_user.set_password('password123')
            admin_user.role = 'ADMIN'
            admin_user.is_staff = True
            admin_user.is_superuser = True
            admin_user.save()
        StaffProfile.objects.get_or_create(
            user=admin_user,
            defaults={
                'department': pw_dept,
                'position': 'National Operations Command',
                'employee_code': 'F9J-ADM-001',
                'is_active': True,
            },
        )

        staff_user, created_staff = User.objects.get_or_create(
            email='staff@fix9ja.org',
            defaults={
                'role': 'STAFF',
                'name': 'Engr. Tunde Bakare',
                'community': 'Fix9ja Nigerian Civic Network',
                'is_staff': True,
            },
        )
        if created_staff or not staff_user.check_password('password123'):
            staff_user.set_password('password123')
            staff_user.role = 'STAFF'
            staff_user.is_staff = True
            staff_user.save()
        StaffProfile.objects.get_or_create(
            user=staff_user,
            defaults={
                'department': pw_dept,
                'position': 'Senior Field Inspector',
                'employee_code': 'F9J-STF-101',
                'is_active': True,
            },
        )

        # 4. Ensure real registered user (Abdulkareem Jamal) and his real posts are present after SQLite -> PostgreSQL migration
        snapshot_path = os.path.join(os.path.dirname(__file__), 'real_user_snapshot.json')
        if os.path.exists(snapshot_path):
            try:
                with open(snapshot_path, 'r', encoding='utf-8') as f:
                    snap = json.load(f)
                u_info = snap.get('user')
                if u_info and u_info.get('email'):
                    real_user = User.objects.filter(email__iexact=u_info['email']).first()
                    if not real_user:
                        real_user = User(
                            id=uuid.UUID(u_info['id']),
                            email=u_info['email'].lower().strip(),
                            name=u_info.get('name') or 'Abdulkareem Jamal',
                            role=u_info.get('role') or 'RESIDENT',
                            phone=u_info.get('phone'),
                            community=u_info.get('community') or 'Command Road, Lagos State',
                            bio=u_info.get('bio'),
                            avatar=u_info.get('avatar'),
                            password=u_info.get('password'),
                            is_active=True,
                        )
                        real_user.save()
                    else:
                        updated_fields = []
                        if not real_user.name or real_user.name in ('Resident', 'Chidi Okafor'):
                            real_user.name = u_info.get('name') or 'Abdulkareem Jamal'
                            updated_fields.append('name')
                        if not real_user.avatar and u_info.get('avatar'):
                            real_user.avatar = u_info['avatar']
                            updated_fields.append('avatar')
                        if not real_user.phone and u_info.get('phone'):
                            real_user.phone = u_info['phone']
                            updated_fields.append('phone')
                        if updated_fields:
                            real_user.save(update_fields=updated_fields)

                    for r_info in snap.get('reports', []):
                        rep_uuid = uuid.UUID(r_info['id'])
                        if not Report.objects.filter(id=rep_uuid).exists():
                            cat = Category.objects.filter(name__icontains=r_info.get('category_name', 'Flooding')).first() or Category.objects.first()
                            rep = Report.objects.create(
                                id=rep_uuid,
                                title=r_info['title'],
                                description=r_info['description'],
                                severity=r_info.get('severity') or 'HIGH',
                                status=r_info.get('status') or 'SUBMITTED',
                                reporter=real_user,
                                category=cat,
                            )
                            if r_info.get('created_at'):
                                dt = parse_datetime(r_info['created_at'])
                                if dt:
                                    Report.objects.filter(id=rep.id).update(created_at=dt)
                            GeoLocation.objects.create(
                                report=rep,
                                public_area=r_info.get('public_area') or 'Command Road, Lagos State',
                                latitude=r_info.get('latitude') or 6.64965,
                                longitude=r_info.get('longitude') or 3.31368,
                            )
                            for img_data in r_info.get('images', []):
                                if img_data and img_data.startswith('data:image/'):
                                    ReportImage.objects.create(report=rep, url=img_data)
                            ReportStatusHistory.objects.create(
                                report=rep,
                                status=rep.status,
                                changed_by=real_user,
                                note='Citizen community report submitted on Fix9ja',
                            )
                        else:
                            # Remove any legacy stock '/images/...' ReportImage rows from real reports
                            ReportImage.objects.filter(report_id=rep_uuid, url__startswith='/images/').delete()
            except Exception as e:
                self.stderr.write(f"Warning syncing real user snapshot: {e}")

        self.stdout.write(
            self.style.SUCCESS(
                f"Purged {deleted_users} dummy users and {deleted_reports} dummy posts; verified real registered accounts."
            )
        )
