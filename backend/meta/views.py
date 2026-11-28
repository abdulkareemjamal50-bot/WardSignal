import re
import urllib.parse
import requests
from django.utils import timezone
from django.http import HttpResponse, JsonResponse
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import AllowAny
from reports.models import Department, Category, Report
from core.models import User, AuditLog
from core.permissions import IsStaffOrAdmin, IsAdminUserRole

PIDGIN_PHONETIC_DICT = {
    'how': 'hau', 'far': 'fa', 'my': 'mai', 'people': 'pipul', 'welcome': 'welkom',
    'to': 'tu', 'wardsignal': 'ward-signal', 'nigeria': 'naijiria', 'this': 'dis',
    'dis': 'dis', 'that': 'dat', 'dat': 'dat', 'app': 'ap', 'for': 'fo',
    'everybody': 'evribodi', 'somebody': 'sombodi', 'nobody': 'nobodi',
    'everything': 'evritin', 'something': 'somtin', 'nothing': 'notin',
    'our': 'awa', 'your': 'yo', 'their': 'dia', 'there': 'dia', 'where': 'wia',
    'here': 'hia', 'community': 'komuniti', 'communities': 'komunitis',
    'if': 'if', 'you': 'yu', 'see': 'si', 'bad': 'bad', 'road': 'rod',
    'roads': 'rods', 'pothole': 'pothol', 'potholes': 'pothols', 'crater': 'kreta',
    'gutter': 'gota', 'drainage': 'dreinij', 'wey': 'wei', 'block': 'blok',
    'blocked': 'blokt', 'water': 'wota', 'flood': 'flod', 'flooding': 'flodin',
    'light': 'lait', 'streetlight': 'strit-lait', 'pole': 'pol', 'power': 'pawa',
    'spoil': 'spoil', 'broken': 'brokin', 'or': 'o', 'plenty': 'plenti',
    'dirty': 'deti', 'refuse': 'refius', 'waste': 'weist', 'dump': 'domp',
    'street': 'strit', 'just': 'jost', 'snap': 'snap', 'picture': 'pikcho',
    'photo': 'foto', 'upload': 'oplod', 'five': 'faiv', 'minute': 'minit',
    'minutes': 'minits', 'video': 'vidio', 'record': 'rekod', 'voice': 'vois',
    'go': 'go', 'live': 'laiv', 'field': 'fild', 'worker': 'woka',
    'workers': 'wokas', 'officer': 'ofisa', 'officers': 'ofisas', 'get': 'get',
    'alert': 'alat', 'phone': 'fon', 'come': 'kom', 'fix': 'fiks',
    'fixed': 'fikst', 'am': 'am', 'sharp': 'shap', 'tori': 'tori',
    'from': 'from', 'matter': 'mata', 'wetin': 'wetin', 'what': 'wetin',
    'happen': 'hapun', 'be': 'bi', 'say': 'sei', 'better': 'beta',
    'good': 'gud', 'news': 'nius', 'don': 'don', 'already': 'olredi',
    'problem': 'problem', 'finish': 'finish', 'reach': 'rich', 'ground': 'graund',
    'dey': 'dei', 'work': 'wok', 'working': 'wokin', 'on': 'on', 'top': 'top',
    'right': 'rait', 'now': 'nau', 'we': 'wi', 'send': 'send', 'give': 'gif',
    'make': 'meik', 'dem': 'dem', 'they': 'dem', 'urgent': 'ojent',
    'massive': 'masiv', 'heavy': 'hevi', 'traffic': 'trafik', 'causing': 'kosin',
    'near': 'nia', 'junction': 'jonkshon', 'bridge': 'brij', 'market': 'maket',
    'island': 'ailand', 'mainland': 'meinland', 'lagos': 'legos', 'ikoyi': 'ikoyi',
    'lekki': 'leki', 'victoria': 'viktoria', 'awolowo': 'awolowo', 'pipe': 'paip', 'burst': 'bost'
}

def normalize_pidgin_text(raw_text):
    words = raw_text.split()
    out = []
    for w in words:
        clean = re.sub(r'[^a-zA-Z0-9]', '', w).lower()
        if clean in PIDGIN_PHONETIC_DICT:
            out.append(PIDGIN_PHONETIC_DICT[clean])
        else:
            out.append(w)
    return ' '.join(out)

def split_text_chunks(text, max_len=160):
    sentences = re.split(r'([.?!,;\n]+)', text)
    chunks = []
    curr = ''
    for part in sentences:
        if len(curr) + len(part) <= max_len:
            curr += part
        else:
            if curr.strip():
                chunks.append(curr.strip())
            curr = part
    if curr.strip():
        chunks.append(curr.strip())
    return chunks or [text[:max_len]]

class CategoriesView(APIView):
    def get_permissions(self):
        if self.request.method in ['POST', 'DELETE']:
            return [IsAdminUserRole()]
        return [AllowAny()]

    def get(self, request):
        cats = Category.objects.all().order_by('name')
        data = [{'id': str(c.id), 'name': c.name, 'description': c.description} for c in cats]
        return Response({'categories': data})

    def post(self, request):
        name = (request.data.get('name') or '').strip()
        description = (request.data.get('description') or '').strip()
        if not name:
            return Response({'error': 'Category name is required'}, status=400)
        existing = Category.objects.filter(name__iexact=name).first()
        if existing:
            return Response({'error': 'A category with this name already exists'}, status=409)
        cat = Category.objects.create(name=name, description=description or f'{name} infrastructure reports')
        AuditLog.objects.create(user=request.user, action='CATEGORY_CREATED', target_id=str(cat.id), payload=name)
        return Response({
            'message': 'Category created successfully',
            'category': {'id': str(cat.id), 'name': cat.name, 'description': cat.description}
        }, status=201)

    def delete(self, request, id=None):
        cat_id = id or request.data.get('id') or request.query_params.get('id')
        if not cat_id:
            return Response({'error': 'Category ID is required'}, status=400)
        cat = Category.objects.filter(id=cat_id).first()
        if not cat:
            return Response({'error': 'Category not found'}, status=404)
        cat_name = cat.name
        cat.delete()
        AuditLog.objects.create(user=request.user, action='CATEGORY_DELETED', target_id=str(cat_id), payload=cat_name)
        return Response({'message': f'Category "{cat_name}" deleted'})

class DepartmentsView(APIView):
    def get_permissions(self):
        if self.request.method in ['POST', 'DELETE']:
            return [IsAdminUserRole()]
        return [AllowAny()]

    def get(self, request):
        depts = Department.objects.all().order_by('name')
        data = [{'id': str(d.id), 'name': d.name} for d in depts]
        return Response({'departments': data})

    def post(self, request):
        name = (request.data.get('name') or '').strip()
        if not name:
            return Response({'error': 'Department name is required'}, status=400)
        existing = Department.objects.filter(name__iexact=name).first()
        if existing:
            return Response({'error': 'A department with this name already exists'}, status=409)
        dept = Department.objects.create(name=name)
        AuditLog.objects.create(user=request.user, action='DEPARTMENT_CREATED', target_id=str(dept.id), payload=name)
        return Response({
            'message': 'Department created successfully',
            'department': {'id': str(dept.id), 'name': dept.name}
        }, status=201)

    def delete(self, request, id=None):
        dept_id = id or request.data.get('id') or request.query_params.get('id')
        if not dept_id:
            return Response({'error': 'Department ID is required'}, status=400)
        dept = Department.objects.filter(id=dept_id).first()
        if not dept:
            return Response({'error': 'Department not found'}, status=404)
        dept_name = dept.name
        dept.delete()
        AuditLog.objects.create(user=request.user, action='DEPARTMENT_DELETED', target_id=str(dept_id), payload=dept_name)
        return Response({'message': f'Department "{dept_name}" deleted'})

class StatsView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        total_reports = Report.objects.count()
        total_users = User.objects.count()
        total_staff = User.objects.filter(role__in=['STAFF', 'SUPERVISOR', 'MODERATOR', 'ADMIN']).count()
        total_residents = User.objects.filter(role='RESIDENT').count()
        total_audit = AuditLog.objects.count()
        total_supports = AuditLog.objects.filter(action='REPORT_SUPPORTED').count()
        total_responses = Report.objects.filter(public_responses__isnull=False).distinct().count()

        # byStatus counts
        status_counts = []
        for s in Report.STATUS_CHOICES:
            cnt = Report.objects.filter(status=s[0]).count()
            if cnt > 0:
                status_counts.append({'status': s[0], 'count': cnt})

        # byCategory counts
        cat_counts = []
        for c in Category.objects.all():
            cnt = c.reports.count()
            cat_counts.append({'categoryName': c.name, 'count': cnt})

        total_impressions = max(1240, total_reports * 185 + total_supports * 42 + total_responses * 95 + total_audit * 18)

        stats = {
            'total': total_reports,
            'totalUsers': total_users,
            'totalStaff': total_staff,
            'totalResidents': total_residents,
            'totalSupports': total_supports,
            'totalResponses': total_responses,
            'totalImpressions': total_impressions,
            'byStatus': status_counts,
            'byCategory': cat_counts
        }
        return Response({'stats': stats})

class AuditLogsView(APIView):
    permission_classes = [IsStaffOrAdmin]

    def get(self, request):
        limit = int(request.query_params.get('limit', 50))
        offset = int(request.query_params.get('offset', 0))

        logs_qs = AuditLog.objects.select_related('user').order_by('-created_at')[offset:offset + limit]
        logs = [
            {
                'id': str(a.id),
                'userId': str(a.user_id) if a.user_id else None,
                'userName': a.user.name if a.user else None,
                'userEmail': a.user.email if a.user else None,
                'userRole': a.user.role if a.user else None,
                'action': a.action,
                'targetId': a.target_id,
                'payload': a.payload,
                'createdAt': a.created_at.isoformat() if a.created_at else None
            }
            for a in logs_qs
        ]
        return Response({'logs': logs})

class NativeTtsView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        raw_text = (request.query_params.get('text') or '').strip()
        lang = (request.query_params.get('lang') or 'pidgin').lower()

        if not raw_text:
            return Response({'error': 'text query parameter is required'}, status=400)

        prepared = raw_text
        voice_tl = 'sw'
        speed = '0.88'

        if lang == 'ha':
            voice_tl = 'ha'
            speed = '1'
        elif lang == 'yo':
            voice_tl = 'sw'
            speed = '0.92'
        elif lang == 'ig':
            voice_tl = 'id'
            speed = '0.88'
        elif lang == 'pidgin':
            prepared = normalize_pidgin_text(raw_text)
            voice_tl = 'sw'
            speed = '0.88'
        else:
            voice_tl = 'en'
            speed = '0.92'

        chunks = split_text_chunks(prepared, 160)
        audio_buffers = []

        headers = {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            'Referer': 'https://translate.google.com/'
        }

        for chunk in chunks:
            params = {
                'ie': 'UTF-8',
                'q': chunk,
                'tl': voice_tl,
                'total': 1,
                'idx': 0,
                'textlen': len(chunk),
                'client': 'tw-ob',
                'ttsspeed': speed
            }
            try:
                resp = requests.get('https://translate.googleapis.com/translate_tts', params=params, headers=headers, timeout=5)
                if resp.status_code == 200 and len(resp.content) > 100:
                    audio_buffers.append(resp.content)
            except Exception:
                pass

        if not audio_buffers:
            return Response({'error': 'Voice synthesis stream unavailable'}, status=502)

        combined = b''.join(audio_buffers)
        response = HttpResponse(combined, content_type='audio/mpeg')
        response['Content-Length'] = len(combined)
        response['Access-Control-Allow-Origin'] = '*'
        response['Cross-Origin-Resource-Policy'] = 'cross-origin'
        response['Cache-Control'] = 'no-store'
        return response

class HealthView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        from django.db import connection
        from django.db.migrations.recorder import MigrationRecorder

        db_engine = connection.settings_dict.get('ENGINE', 'unknown')
        is_postgres = 'postgresql' in db_engine or 'psycopg' in db_engine
        db_connected = False
        applied_migrations = 0
        try:
            connection.ensure_connection()
            db_connected = True
            applied_migrations = MigrationRecorder.Migration.objects.count()
        except Exception:
            db_connected = False

        return Response({
            'status': 'ok' if db_connected else 'degraded',
            'timestamp': timezone.now().isoformat(),
            'backend': 'Django REST Framework',
            'database': {
                'engine': 'postgresql' if is_postgres else ('sqlite' if 'sqlite' in db_engine else db_engine),
                'djangoEngine': db_engine,
                'isPostgres': is_postgres,
                'connected': db_connected,
                'appliedMigrations': applied_migrations,
            }
        })
