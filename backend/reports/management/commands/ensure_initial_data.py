from django.core.management.base import BaseCommand
from reports.models import Category, Department
from core.models import User, StaffProfile


class Command(BaseCommand):
    help = 'Ensures essential infrastructure categories, departments, and base staff/admin accounts exist without overwriting existing data.'

    def handle(self, *args, **options):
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

        # Ensure default Admin & Staff accounts exist so role-based triage works immediately on a fresh PostgreSQL instance
        if not User.objects.filter(email='admin@fix9ja.org').exists():
            admin_user = User.objects.create_user(
                email='admin@fix9ja.org',
                password='password123',
                role='ADMIN',
                name='Chief Operations Administrator',
                community='Fix9ja Nigerian Civic Network',
                is_staff=True,
                is_superuser=True,
            )
            StaffProfile.objects.get_or_create(
                user=admin_user,
                defaults={
                    'department': pw_dept,
                    'position': 'National Operations Command',
                    'employee_code': 'F9J-ADM-001',
                    'is_active': True,
                },
            )

        if not User.objects.filter(email='staff@fix9ja.org').exists():
            staff_user = User.objects.create_user(
                email='staff@fix9ja.org',
                password='password123',
                role='STAFF',
                name='Engr. Tunde Bakare',
                community='Fix9ja Nigerian Civic Network',
                is_staff=True,
            )
            StaffProfile.objects.get_or_create(
                user=staff_user,
                defaults={
                    'department': pw_dept,
                    'position': 'Senior Field Inspector',
                    'employee_code': 'F9J-STF-101',
                    'is_active': True,
                },
            )

        self.stdout.write(self.style.SUCCESS('Verified core categories, departments, and base staff/admin accounts.'))
