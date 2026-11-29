from django.db import migrations


def fix_placeholder_resident_names(apps, schema_editor):
    User = apps.get_model('core', 'User')
    ReportComment = apps.get_model('reports', 'ReportComment')

    placeholder_names = {
        '',
        'Community Resident',
        'Community Guest',
        'Verified Resident',
        'Citizen',
        'Citizen Resident',
        'Community Neighbor',
        'Chidi Okafor',
    }

    for u in User.objects.all():
        raw_name = (u.name or '').strip()
        if not raw_name or raw_name in placeholder_names:
            email_local = (u.email or '').split('@')[0]
            if 'abdulkareem' in email_local.lower():
                u.name = 'Abdulkareem Jamal'
            elif 'admin' in email_local.lower():
                u.name = 'Chief Operations Administrator'
            elif 'staff' in email_local.lower():
                u.name = 'Engr. Tunde Bakare'
            else:
                u.name = email_local.replace('.', ' ').replace('_', ' ').title() or 'Resident'
            u.save(update_fields=['name'])

    for c in ReportComment.objects.select_related('user').all():
        cname = (c.user_name or '').strip()
        if not cname or cname in placeholder_names:
            if c.user and c.user.name and c.user.name.strip() not in placeholder_names:
                c.user_name = c.user.name.strip()
            elif c.user and c.user.email:
                c.user_name = c.user.email.split('@')[0].replace('.', ' ').title()
            else:
                c.user_name = 'Resident'
            c.save(update_fields=['user_name'])


class Migration(migrations.Migration):

    dependencies = [
        ('reports', '0002_alter_report_status'),
        ('core', '0001_initial'),
    ]

    operations = [
        migrations.RunPython(fix_placeholder_resident_names, migrations.RunPython.noop),
    ]
