import json
import logging
import uuid
import base64
import io
from PIL import Image

logger = logging.getLogger(__name__)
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
        logger.warning("Avatar optimize fallback: %s", e)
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
        logger.warning("Error logging audit event: %s", e)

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


class FirebaseAuthView(APIView):
    """
    Verifies a Firebase Authentication ID token (Google Sign-In on Android or Web),
    associates it with an existing Fix9ja PostgreSQL user by verified email without
    creating duplicates or altering existing staff/admin roles, or creates a new
    RESIDENT account, and returns a standard Fix9ja JWT.
    """
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        from .firebase_auth import FirebaseTokenError, verify_firebase_id_token

        id_token = request.data.get('idToken') or request.data.get('id_token')
        if not id_token or not isinstance(id_token, str):
            return Response(
                {'error': 'Firebase ID token is required.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            claims = verify_firebase_id_token(id_token)
        except FirebaseTokenError as exc:
            return Response({'error': str(exc)}, status=status.HTTP_401_UNAUTHORIZED)

        email = claims['email'].lower().strip()
        google_name = claims.get('name') or ''
        google_picture = claims.get('picture') or ''
        firebase_uid = claims['uid']

        # Associate with existing Fix9ja user account by verified email (no duplicates!)
        user = User.objects.filter(email__iexact=email).first()
        created = False

        if user is not None:
            if not user.is_active:
                return Response(
                    {'error': 'This Fix9ja account has been deactivated.'},
                    status=status.HTTP_403_FORBIDDEN,
                )
            updated_fields = []
            generic_names = {
                '', 'resident', 'community resident', 'community guest', 'citizen',
                email.split('@')[0].lower(),
            }
            if google_name and (user.name or '').strip().lower() in generic_names:
                user.name = google_name
                updated_fields.append('name')
            # Only fill avatar if user does not already have a saved Fix9ja avatar
            if google_picture and not (user.avatar and str(user.avatar).strip()):
                user.avatar = google_picture
                updated_fields.append('avatar')
            if updated_fields:
                user.save(update_fields=updated_fields)
        else:
            # New Google user ALWAYS starts as RESIDENT — never allow client role escalation
            resolved_name = google_name or email.split('@')[0]
            user = User.objects.create_user(
                email=email,
                password=None,
                role='RESIDENT',
                is_staff=False,
                is_superuser=False,
                name=resolved_name,
                avatar=google_picture or None,
                community='Fix9ja Nigerian Civic Network',
            )
            created = True

        token = generate_jwt_token(user)
        log_audit_event(
            user.id,
            'FIREBASE_GOOGLE_REGISTER' if created else 'FIREBASE_GOOGLE_LOGIN',
            str(user.id),
            {'provider': claims.get('provider'), 'firebaseUid': firebase_uid},
        )

        serializer = UserSerializer(user)
        return Response(
            {
                'message': 'Google Sign-In successful',
                'token': token,
                'user': serializer.data,
                'created': created,
            },
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )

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
        if request.user.role not in ['ADMIN', 'SUPERADMIN'] and not getattr(request.user, 'is_superuser', False):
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

class AdminWarnUserView(APIView):
    """Admin-only moderation action: issue an official hate-speech or community guidelines warning."""
    permission_classes = [IsAdminUserRole]

    def post(self, request, id):
        if str(id) == str(request.user.id):
            return Response({'error': 'You cannot issue a moderation warning to yourself.'}, status=status.HTTP_400_BAD_REQUEST)

        target = User.objects.filter(id=id).first()
        if not target:
            return Response({'error': 'User account not found'}, status=status.HTTP_404_NOT_FOUND)

        category = str(request.data.get('category') or 'HATE_SPEECH').strip().upper()
        raw_reason = str(request.data.get('reason') or '').strip()
        report_id = request.data.get('reportId')
        comment_id = request.data.get('commentId')

        if category == 'HATE_SPEECH':
            title = 'Official Warning: Hate Speech Policy Violation'
            default_msg = (
                'An Administrator has issued an official warning regarding hate speech or abusive language '
                'associated with your Fix9ja account. Please keep community discussions respectful. '
                'Repeated violations may lead to permanent account removal.'
            )
        else:
            title = 'Official Community Guidelines Warning'
            default_msg = (
                'An Administrator has issued an official moderation warning on your Fix9ja account '
                'for violating community guidelines. Continued violations may lead to account removal.'
            )

        message = raw_reason if raw_reason else default_msg
        linked_report = None
        if report_id:
            try:
                linked_report = Report.objects.filter(id=report_id).first()
            except Exception:
                linked_report = None

        notify_users(
            [target],
            'MODERATION_WARNING',
            title,
            message,
            report=linked_report,
            actor=request.user,
        )

        log_audit_event(
            request.user.id,
            'USER_WARNED_BY_ADMIN',
            str(target.id),
            {
                'targetEmail': target.email,
                'category': category,
                'reason': message,
                'reportId': str(report_id) if report_id else None,
                'commentId': str(comment_id) if comment_id else None,
                'warnedBy': str(request.user.id),
            },
        )

        return Response({
            'message': f"Moderation warning sent to {target.name or target.email}.",
            'userId': str(target.id),
            'category': category,
        })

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
                logger.warning("Email notification dispatch warning: %s", email_err)
            try:
                from .fcm_service import send_fcm_notifications_async
                send_fcm_notifications_async(notifs)
            except Exception as fcm_err:
                logger.warning("FCM notification dispatch warning: %s", fcm_err)
    except Exception as e:
        logger.warning("Error creating notifications: %s", e)

class NotificationListView(APIView):
    permission_classes = [IsAuthenticatedCustom]

    def get(self, request):
        user = request.user
        notifs = Notification.objects.filter(recipient=user).select_related('actor', 'report').order_by('-created_at')[:50]
        unread_count = Notification.objects.filter(recipient=user, is_read=False).count()

        results = []
        for n in notifs:
            actor = n.actor
            if actor:
                raw_name = (actor.name or '').strip()
                resolved_actor_name = (
                    raw_name
                    if raw_name and raw_name.lower() not in ('user', 'community guest', 'community resident')
                    else (actor.email.split('@')[0] if actor.email else 'Fix9ja Resident')
                )
                actor_avatar = actor.avatar if actor.avatar else None
            else:
                resolved_actor_name = 'Fix9ja Municipal Desk'
                actor_avatar = None

            results.append({
                'id': str(n.id),
                'recipientId': str(n.recipient_id),
                'actorId': str(n.actor_id) if n.actor_id else None,
                'actorName': resolved_actor_name,
                'actorAvatar': actor_avatar,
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

