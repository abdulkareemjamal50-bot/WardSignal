import json
import uuid
import base64
import io
from PIL import Image
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import AllowAny
from django.db.models import Count, Q
from django.contrib.auth import authenticate
from .models import User, StaffProfile, AuditLog, Notification, DeviceToken
from reports.models import Report, Department, ReportComment, ReportReaction
from .serializers import UserSerializer, AuditLogSerializer
from .authentication import WardSignalJWTAuthentication, generate_jwt_token
from .permissions import IsAuthenticatedCustom, IsAdminUserRole, IsStaffOrAdmin

def optimize_avatar_data_uri(raw_avatar):
    if not raw_avatar or not isinstance(raw_avatar, str):
        return raw_avatar
    trimmed = raw_avatar.strip()
    if not trimmed.startswith('data:image/'):
        return trimmed
    try:
        _, b64_part = trimmed.split(',', 1)
        img_bytes = base64.b64decode(b64_part)
        im = Image.open(io.BytesIO(img_bytes)).convert('RGB')
        w, h = im.size
        side = min(w, h)
        left = (w - side) // 2
        top = (h - side) // 2
        im = im.crop((left, top, left + side, top + side))
        if side > 256:
            im = im.resize((256, 256), Image.Resampling.LANCZOS)
        buf = io.BytesIO()
        im.save(buf, format='JPEG', quality=84, optimize=True)
        encoded = base64.b64encode(buf.getvalue()).decode('ascii')
        return f"data:image/jpeg;base64,{encoded}"
    except Exception as e:
        print(f"Avatar optimize fallback: {e}")
        return trimmed


def log_audit_event(user_id, action, target_id=None, payload=None):
    try:
        AuditLog.objects.create(
            user_id=user_id if user_id and User.objects.filter(id=user_id).exists() else None,
            action=action,
            target_id=target_id,
            payload=payload if isinstance(payload, str) else json.dumps(payload) if payload else None
        )
    except Exception as e:
        print(f"Error logging audit event: {e}")

class RegisterView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        email = request.data.get('email')
        password = request.data.get('password')
        name = request.data.get('name') or request.data.get('displayName')
        first_name = request.data.get('firstName') or request.data.get('first_name')
        last_name = request.data.get('lastName') or request.data.get('last_name')
        if not name and (first_name or last_name):
            name = f"{(first_name or '').strip()} {(last_name or '').strip()}".strip()
        avatar = request.data.get('avatar')
        phone = request.data.get('phone')
        community = request.data.get('community') or 'Fix9ja Nigerian Civic Network'
        bio = request.data.get('bio')

        if not email or not isinstance(email, str) or '@' not in email:
            return Response({'error': 'Valid email is required'}, status=status.HTTP_400_BAD_REQUEST)
        if not password or not isinstance(password, str) or len(password) < 6:
            return Response({'error': 'Password must be at least 6 characters'}, status=status.HTTP_400_BAD_REQUEST)

        email = email.lower().strip()
        if User.objects.filter(email=email).exists():
            return Response({'error': 'An account with this email already exists'}, status=status.HTTP_409_CONFLICT)

        resolved_name = name.strip() if name and isinstance(name, str) and name.strip() else email.split('@')[0]

        user = User.objects.create_user(
            email=email,
            password=password,
            role='RESIDENT',
            name=resolved_name,
            avatar=optimize_avatar_data_uri(avatar),
            phone=phone.strip() if phone and isinstance(phone, str) else None,
            community=community.strip() if community and isinstance(community, str) else 'Fix9ja Nigerian Civic Network',
            bio=bio.strip() if bio and isinstance(bio, str) else None,
        )

        log_audit_event(user.id, 'USER_REGISTERED', str(user.id), {'email': email, 'role': user.role})

        token = generate_jwt_token(user)
        serializer = UserSerializer(user)

        return Response({
            'message': 'Registration successful',
            'token': token,
            'user': serializer.data
        }, status=status.HTTP_201_CREATED)

class LoginView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        email = request.data.get('email')
        password = request.data.get('password')

        if not email or not password:
            return Response({'error': 'Email and password are required'}, status=status.HTTP_400_BAD_REQUEST)

        email = str(email).lower().strip()
        user = User.objects.filter(email=email).first()

        # Check domain alias (@fix9ja.org <-> @wardsignal.org)
        if not user:
            if '@wardsignal.org' in email:
                user = User.objects.filter(email=email.replace('@wardsignal.org', '@fix9ja.org')).first()
            elif '@fix9ja.org' in email:
                user = User.objects.filter(email=email.replace('@fix9ja.org', '@wardsignal.org')).first()

        if not user:
            return Response(
                {'error': 'No Fix9ja account was found for this email address. Please check your email or Sign Up.'},
                status=status.HTTP_401_UNAUTHORIZED
            )
        if not user.check_password(password):
            return Response(
                {'error': 'Incorrect password for this account. Please check your password and try again.'},
                status=status.HTTP_401_UNAUTHORIZED
            )

        token = generate_jwt_token(user)
        log_audit_event(user.id, 'USER_LOGIN', str(user.id))

        serializer = UserSerializer(user)
        return Response({
            'message': 'Login successful',
            'token': token,
            'user': serializer.data
        })

class MeView(APIView):
    permission_classes = [IsAuthenticatedCustom]

    def get(self, request):
        serializer = UserSerializer(request.user)
        return Response({'user': serializer.data})

class ProfileView(APIView):
    permission_classes = [IsAuthenticatedCustom]

    def put(self, request):
        user = request.user
        data = request.data

        incoming_name = data.get('name') or data.get('displayName')
        first_name = data.get('firstName') or data.get('first_name')
        last_name = data.get('lastName') or data.get('last_name')
        if incoming_name is None and (first_name is not None or last_name is not None):
            current_parts = (user.name or '').split()
            fn = str(first_name).strip() if first_name is not None else (current_parts[0] if current_parts else '')
            ln = str(last_name).strip() if last_name is not None else (' '.join(current_parts[1:]) if len(current_parts) > 1 else '')
            incoming_name = f"{fn} {ln}".strip()

        if incoming_name is not None:
            cleaned_name = str(incoming_name).strip()
            if not cleaned_name:
                return Response({'error': 'Display name cannot be empty.'}, status=status.HTTP_400_BAD_REQUEST)
            user.name = cleaned_name
        if 'avatar' in data:
            user.avatar = optimize_avatar_data_uri(data['avatar']) if data['avatar'] else None
        if 'phone' in data and data['phone'] is not None:
            user.phone = str(data['phone']).strip()
        if 'community' in data and data['community'] is not None:
            user.community = str(data['community']).strip()
        if 'bio' in data and data['bio'] is not None:
            user.bio = str(data['bio']).strip()

        user.save()

        # Sync comment author updates across all persisted comments by this user
        ReportComment.objects.filter(user_id=user.id).update(
            user_name=user.name,
            user_avatar=user.avatar
        )

        serializer = UserSerializer(user)
        return Response({'message': 'Profile updated successfully', 'user': serializer.data})

    patch = put

class ForgotPasswordView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        email = (request.data.get('email') or '').lower().strip()
        if not email:
            return Response({'error': 'Please enter your email address.'}, status=status.HTTP_400_BAD_REQUEST)
        user = User.objects.filter(email=email).first()
        if not user:
            return Response({'error': 'No Fix9ja account was found with that email address.'}, status=status.HTTP_404_NOT_FOUND)
        return Response({
            'message': 'Account verified. You can now set a new password.',
            'email': email,
        })

class ResetPasswordView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        email = (request.data.get('email') or '').lower().strip()
        new_password = request.data.get('newPassword') or request.data.get('password')
        if not email:
            return Response({'error': 'Email address is required.'}, status=status.HTTP_400_BAD_REQUEST)
        if not new_password or len(new_password) < 6:
            return Response({'error': 'New password must be at least 6 characters.'}, status=status.HTTP_400_BAD_REQUEST)
        user = User.objects.filter(email=email).first()
        if not user:
            return Response({'error': 'No Fix9ja account was found with that email address.'}, status=status.HTTP_404_NOT_FOUND)
        user.set_password(new_password)
        user.save()
        return Response({'message': 'Password has been reset successfully. You can now sign in.'})

class UserListAllView(APIView):
    permission_classes = [IsAdminUserRole]

    def get(self, request):
        users = User.objects.all().order_by('-created_at')
        result = []
        for u in users:
            staff_prof = getattr(u, 'staff_profile', None)
            assigned_count = 0
            resolved_count = 0
            if staff_prof:
                assigned_count = Report.objects.filter(assigned_staff_id=staff_prof.id).count()
                resolved_count = Report.objects.filter(
                    assigned_staff_id=staff_prof.id,
                    status__in=['RESOLVED', 'CLOSED']
                ).count()

            reports_submitted = Report.objects.filter(reporter_id=u.id).count()
            comments_count = ReportComment.objects.filter(user_id=u.id).count()
            reactions_count = ReportReaction.objects.filter(user_id=u.id).count()

            u_data = UserSerializer(u).data
            u_data.update({
                'assignedCount': assigned_count,
                'resolvedCount': resolved_count,
                'reportsSubmitted': reports_submitted,
                'commentsCount': comments_count,
                'reactionsCount': reactions_count,
            })
            result.append(u_data)

        return Response({'users': result})

class StaffListView(APIView):
    permission_classes = [IsStaffOrAdmin]

    def get(self, request):
        staff_users = User.objects.filter(
            role__in=['STAFF', 'SUPERVISOR', 'MODERATOR', 'ADMIN']
        ).select_related('staff_profile', 'staff_profile__department').order_by('-created_at')

        staff_list = []
        for u in staff_users:
            prof = getattr(u, 'staff_profile', None)
            dept = prof.department if prof else None
            assigned_count = 0
            resolved_count = 0
            if prof:
                assigned_count = Report.objects.filter(assigned_staff_id=prof.id).count()
                resolved_count = Report.objects.filter(
                    assigned_staff_id=prof.id,
                    status__in=['RESOLVED', 'CLOSED']
                ).count()

            staff_list.append({
                'id': str(u.id),
                'email': u.email,
                'name': u.name,
                'role': u.role,
                'avatar': u.avatar,
                'phone': u.phone,
                'community': u.community,
                'bio': u.bio,
                'createdAt': u.created_at.isoformat() if u.created_at else None,
                'staffProfileId': str(prof.id) if prof else None,
                'departmentId': str(dept.id) if dept else None,
                'departmentName': dept.name if dept else None,
                'position': prof.position if prof else None,
                'employeeCode': prof.employee_code if prof else None,
                'isActive': prof.is_active if prof else True,
                'assignedCount': assigned_count,
                'resolvedCount': resolved_count,
            })

        return Response({'staff': staff_list})

    def post(self, request):
        if request.user.role != 'ADMIN':
            return Response({'error': 'Anti-Fraud Security Policy: Only System Administrators are authorized to commission Staff.'}, status=status.HTTP_403_FORBIDDEN)
        return AdminCreateUserView().post(request)

class AdminCreateUserView(APIView):
    permission_classes = [IsAdminUserRole]

    def post(self, request):
        data = request.data
        email = data.get('email')
        password = data.get('password')
        name = data.get('name')
        role = data.get('role', 'STAFF')
        department_id = data.get('departmentId')
        position = data.get('position')
        employee_code = data.get('employeeCode')
        community = data.get('community') or 'Fix9ja Nigerian Civic Network'
        phone = data.get('phone')
        avatar = data.get('avatar')
        bio = data.get('bio')

        if not email or '@' not in email:
            return Response({'error': 'Valid email address is required'}, status=status.HTTP_400_BAD_REQUEST)
        if not password or len(password) < 6:
            return Response({'error': 'Initial password must be at least 6 characters'}, status=status.HTTP_400_BAD_REQUEST)

        email = email.lower().strip()
        if User.objects.filter(email=email).exists():
            return Response({'error': 'An account with this email address already exists'}, status=status.HTTP_409_CONFLICT)

        valid_roles = ['RESIDENT', 'STAFF', 'SUPERVISOR', 'MODERATOR', 'ADMIN']
        assigned_role = role if role in valid_roles else 'STAFF'

        user = User.objects.create_user(
            email=email,
            password=password,
            role=assigned_role,
            name=name.strip() if name else None,
            avatar=optimize_avatar_data_uri(avatar),
            phone=phone.strip() if phone else None,
            community=community.strip() if community else 'Fix9ja Nigerian Civic Network',
            bio=bio.strip() if bio else None,
        )

        if assigned_role != 'RESIDENT':
            badge_code = employee_code.strip() if employee_code else f"F9J-{'ADM' if assigned_role == 'ADMIN' else 'STF'}-{uuid.uuid4().hex[:4].upper()}"
            dept = Department.objects.filter(id=department_id).first() if department_id else None
            StaffProfile.objects.create(
                user=user,
                department=dept,
                position=position.strip() if position else 'Field Operations Officer',
                employee_code=badge_code,
                is_active=True
            )

        log_audit_event(
            request.user.id,
            'USER_CREATED_BY_ADMIN' if assigned_role == 'RESIDENT' else 'STAFF_COMMISSIONED',
            str(user.id),
            {'email': email, 'role': assigned_role, 'commissionedBy': str(request.user.id)}
        )

        serializer = UserSerializer(user)
        return Response({
            'message': f"{'Citizen account' if assigned_role == 'RESIDENT' else 'Officer credentials'} created successfully by Administrator",
            'user': serializer.data
        }, status=status.HTTP_201_CREATED)

class UserRoleUpdateView(APIView):
    permission_classes = [IsAdminUserRole]

    def patch(self, request, id):
        role = request.data.get('role')
        department_id = request.data.get('departmentId')
        position = request.data.get('position')

        valid_roles = ['RESIDENT', 'STAFF', 'SUPERVISOR', 'MODERATOR', 'ADMIN']
        if not role or role not in valid_roles:
            return Response({'error': f"Valid role required ({', '.join(valid_roles)})"}, status=status.HTTP_400_BAD_REQUEST)

        user = User.objects.filter(id=id).first()
        if not user:
            return Response({'error': 'Account not found'}, status=status.HTTP_404_NOT_FOUND)

        old_role = user.role
        user.role = role
        user.is_staff = role in ['ADMIN', 'STAFF', 'SUPERVISOR', 'MODERATOR']
        user.is_superuser = role == 'ADMIN'
        user.save()

        if role != 'RESIDENT':
            profile, _ = StaffProfile.objects.get_or_create(
                user=user,
                defaults={
                    'position': position.strip() if position else 'Field Operations Officer',
                    'employee_code': f"WS-STF-{uuid.uuid4().hex[:4].upper()}"
                }
            )
            if department_id is not None:
                profile.department = Department.objects.filter(id=department_id).first() if department_id else None
            if position is not None:
                profile.position = position.strip()
            profile.save()

        log_audit_event(request.user.id, 'ROLE_UPDATED', str(user.id), {'oldRole': old_role, 'newRole': role})

        serializer = UserSerializer(user)
        return Response({'message': 'Account role and clearance updated successfully', 'user': serializer.data})

    def put(self, request, id):
        return self.patch(request, id)

class UserDeleteView(APIView):
    permission_classes = [IsAdminUserRole]

    def delete(self, request, id):
        if str(id) == str(request.user.id):
            return Response({'error': 'You cannot delete your own active Administrator account.'}, status=status.HTTP_400_BAD_REQUEST)

        target = User.objects.filter(id=id).first()
        if not target:
            return Response({'error': 'User account not found'}, status=status.HTTP_404_NOT_FOUND)

        target_email = target.email
        target_role = target.role
        target.delete()

        log_audit_event(request.user.id, 'USER_REMOVED_BY_ADMIN', str(id), {'removedEmail': target_email, 'removedRole': target_role})

        return Response({'message': f"Account {target_email} ({target_role}) has been permanently removed."})

def notify_users(recipients, notification_type, title, message, report=None, actor=None):
    try:
        notifs = []
        upper_title = (title or '').upper()
        is_live_end_event = bool(report and ('ENDED' in upper_title or 'REPLAY' in upper_title))
        is_live_start_event = bool(report and 'LIVE' in upper_title and not is_live_end_event)

        seen_recipient_ids = set()
        for r in recipients:
            if not r or str(r.id) in seen_recipient_ids:
                continue
            seen_recipient_ids.add(str(r.id))

            # Strict event-level idempotency per (recipient, report, event_type):
            # guarantees EXACTLY ONE live-start and EXACTLY ONE live-end notification.
            if is_live_end_event:
                if Notification.objects.filter(
                    recipient=r,
                    report=report,
                ).filter(
                    Q(title__icontains='ENDED') | Q(title__icontains='REPLAY')
                ).exists():
                    continue
            elif is_live_start_event:
                if Notification.objects.filter(
                    recipient=r,
                    report=report,
                    title__icontains='LIVE',
                ).exclude(
                    Q(title__icontains='ENDED') | Q(title__icontains='REPLAY')
                ).exists():
                    continue

            notifs.append(
                Notification(
                    recipient=r,
                    actor=actor,
                    report=report,
                    type=notification_type,
                    title=title,
                    message=message,
                )
            )
        if notifs:
            Notification.objects.bulk_create(notifs)
            try:
                from .email_service import send_notification_emails_async
                send_notification_emails_async(notifs)
            except Exception as email_err:
                print(f"Email notification dispatch warning: {email_err}")
    except Exception as e:
        print(f"Error creating notifications: {e}")

class NotificationListView(APIView):
    permission_classes = [IsAuthenticatedCustom]

    def get(self, request):
        user = request.user
        notifs = Notification.objects.filter(recipient=user).select_related('actor', 'report').order_by('-created_at')[:50]
        unread_count = Notification.objects.filter(recipient=user, is_read=False).count()

        results = []
        for n in notifs:
            results.append({
                'id': str(n.id),
                'recipientId': str(n.recipient_id),
                'actorId': str(n.actor_id) if n.actor_id else None,
                'actorName': n.actor.name if n.actor else 'Fix9ja Municipal Desk',
                'reportId': str(n.report_id) if n.report_id else None,
                'type': n.type,
                'title': n.title,
                'message': n.message,
                'isRead': n.is_read,
                'createdAt': n.created_at.isoformat() if n.created_at else None,
            })

        return Response({
            'unreadCount': unread_count,
            'notifications': results
        })

class NotificationMarkReadView(APIView):
    permission_classes = [IsAuthenticatedCustom]

    def post(self, request, id):
        notif = Notification.objects.filter(id=id, recipient=request.user).first()
        if not notif:
            return Response({'error': 'Notification not found'}, status=status.HTTP_404_NOT_FOUND)

        notif.is_read = True
        notif.save(update_fields=['is_read'])
        return Response({'message': 'Notification marked as read', 'id': str(id)})

class NotificationReadAllView(APIView):
    permission_classes = [IsAuthenticatedCustom]

    def post(self, request):
        Notification.objects.filter(recipient=request.user, is_read=False).update(is_read=True)
        return Response({'message': 'All notifications marked as read'})

class DeviceTokenRegisterView(APIView):
    permission_classes = [IsAuthenticatedCustom]

    def post(self, request):
        token = request.data.get('token')
        platform = request.data.get('platform', 'android')

        if not token or not isinstance(token, str) or not token.strip():
            return Response({'error': 'Device token is required'}, status=status.HTTP_400_BAD_REQUEST)

        DeviceToken.objects.update_or_create(
            token=token.strip(),
            defaults={'user': request.user, 'platform': platform}
        )
        return Response({'message': 'Device token registered successfully'})

