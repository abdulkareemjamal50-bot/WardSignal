import uuid
from django.db import models
from django.contrib.auth.models import AbstractBaseUser, PermissionsMixin, BaseUserManager

class UserManager(BaseUserManager):
    def create_user(self, email, password=None, **extra_fields):
        if not email:
            raise ValueError("Email is required")
        email = self.normalize_email(email).lower().strip()
        user = self.model(email=email, **extra_fields)
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()
        user.save(using=self._db)
        return user

    def create_superuser(self, email, password=None, **extra_fields):
        extra_fields.setdefault('role', 'ADMIN')
        extra_fields.setdefault('is_staff', True)
        extra_fields.setdefault('is_superuser', True)
        return self.create_user(email, password, **extra_fields)

class User(AbstractBaseUser, PermissionsMixin):
    password = models.CharField(max_length=255)
    ROLE_CHOICES = (
        ('RESIDENT', 'Resident'),
        ('STAFF', 'Staff'),
        ('SUPERVISOR', 'Supervisor'),
        ('MODERATOR', 'Moderator'),
        ('ADMIN', 'Admin'),
    )

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    email = models.EmailField(unique=True, db_index=True)
    role = models.CharField(max_length=50, choices=ROLE_CHOICES, default='RESIDENT')
    name = models.CharField(max_length=255, null=True, blank=True)
    avatar = models.TextField(null=True, blank=True)
    phone = models.CharField(max_length=50, null=True, blank=True)
    community = models.CharField(max_length=255, default='Fix9ja Nigerian Civic Network')
    bio = models.TextField(null=True, blank=True)

    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    objects = UserManager()

    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = []

    class Meta:
        db_table = 'core_user'
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.email} ({self.role})"

    @property
    def is_admin(self):
        return self.role in ['ADMIN', 'SUPERADMIN'] or self.is_superuser

class StaffProfile(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='staff_profile')
    department = models.ForeignKey('reports.Department', null=True, blank=True, on_delete=models.SET_NULL, related_name='staff_members')
    position = models.CharField(max_length=255, default='Field Operations Officer')
    employee_code = models.CharField(max_length=100, null=True, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'core_staffprofile'

    def __str__(self):
        return f"{self.user.email} - {self.position}"

class AuditLog(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(User, null=True, blank=True, on_delete=models.SET_NULL, related_name='audit_logs')
    action = models.CharField(max_length=100)
    target_id = models.CharField(max_length=255, null=True, blank=True)
    payload = models.TextField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'core_auditlog'
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.action} by {self.user.email if self.user else 'System'} at {self.created_at}"

class Notification(models.Model):
    TYPE_CHOICES = (
        ('NEW_REPORT', 'New Civic Report'),
        ('STATUS_UPDATE', 'Status Update'),
        ('PUBLIC_RESPONSE', 'Public Response'),
        ('COMMENT', 'New Comment'),
        ('ASSIGNED', 'Report Assigned'),
        ('REPORT_REOPENED', 'Report Reopened'),
        ('REACTION', 'New Reaction'),
    )

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    recipient = models.ForeignKey(User, on_delete=models.CASCADE, related_name='notifications')
    actor = models.ForeignKey(User, null=True, blank=True, on_delete=models.SET_NULL, related_name='sent_notifications')
    report = models.ForeignKey('reports.Report', null=True, blank=True, on_delete=models.CASCADE, related_name='notifications')
    type = models.CharField(max_length=50, choices=TYPE_CHOICES, default='STATUS_UPDATE')
    title = models.CharField(max_length=255)
    message = models.TextField()
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        db_table = 'core_notification'
        ordering = ['-created_at']

    def __str__(self):
        return f"Notification for {self.recipient.email}: {self.title}"

class DeviceToken(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='device_tokens')
    token = models.CharField(max_length=500, unique=True)
    platform = models.CharField(max_length=20, default='android')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'core_devicetoken'

    def __str__(self):
        return f"{self.user.email} - {self.platform} ({self.token[:12]}...)"


class PasswordResetChallenge(models.Model):
    """
    Stores hashed, single-use, time-limited 6-digit password-reset verification
    challenges and cross-worker rate-limiting records (PostgreSQL-backed; no Redis).
    Plaintext reset codes are NEVER persisted.
    """
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        User,
        null=True,
        blank=True,
        on_delete=models.CASCADE,
        related_name='password_reset_challenges',
    )
    email_hash = models.CharField(max_length=64, db_index=True)
    request_ip_hash = models.CharField(max_length=64, db_index=True, blank=True, default='')
    code_salt = models.CharField(max_length=32, blank=True, default='')
    code_hash = models.CharField(max_length=64, blank=True, default='')
    attempts = models.PositiveSmallIntegerField(default=0)
    expires_at = models.DateTimeField(db_index=True)
    used_at = models.DateTimeField(null=True, blank=True)
    invalidated_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        db_table = 'core_passwordresetchallenge'
        ordering = ['-created_at']

    def __str__(self):
        return f"PasswordResetChallenge({self.id})"
