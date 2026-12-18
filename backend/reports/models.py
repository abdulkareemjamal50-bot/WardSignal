import uuid
from django.db import models
from django.conf import settings

class Department(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=255, unique=True)

    class Meta:
        db_table = 'reports_department'
        ordering = ['name']

    def __str__(self):
        return self.name

class Category(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=255, unique=True)
    description = models.TextField(null=True, blank=True)

    class Meta:
        db_table = 'reports_category'
        ordering = ['name']

    def __str__(self):
        return self.name

class Report(models.Model):
    SEVERITY_CHOICES = (
        ('LOW', 'Low Severity'),
        ('MEDIUM', 'Medium Severity'),
        ('HIGH', 'High Severity'),
        ('CRITICAL', 'Critical Hazard'),
    )

    STATUS_CHOICES = (
        ('SUBMITTED', 'Submitted'),
        ('UNDER_REVIEW', 'Under Review'),
        ('ACKNOWLEDGED', 'Acknowledged'),
        ('INFO_REQUESTED', 'Info Requested'),
        ('ASSIGNED', 'Assigned'),
        ('IN_PROGRESS', 'In Progress'),
        ('RESOLVED', 'Resolved'),
        ('CLOSED', 'Closed'),
        ('REJECTED', 'Rejected'),
        ('REOPENED', 'Reopened'),
    )

    REPLAY_STATUS_CHOICES = (
        ('NONE', 'None'),
        ('RECORDING', 'Recording'),
        ('PROCESSING', 'Processing'),
        ('SAVED', 'Saved'),
        ('FAILED', 'Failed'),
    )

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    title = models.CharField(max_length=500)
    description = models.TextField()
    severity = models.CharField(max_length=20, choices=SEVERITY_CHOICES, default='MEDIUM')
    status = models.CharField(max_length=30, choices=STATUS_CHOICES, default='SUBMITTED')

    reporter = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='reports')
    assigned_staff = models.ForeignKey('core.StaffProfile', null=True, blank=True, on_delete=models.SET_NULL, related_name='assigned_reports')
    department = models.ForeignKey(Department, null=True, blank=True, on_delete=models.SET_NULL, related_name='reports')
    category = models.ForeignKey(Category, on_delete=models.CASCADE, related_name='reports')

    video_url = models.TextField(null=True, blank=True)
    audio_url = models.TextField(null=True, blank=True)
    is_live = models.BooleanField(default=False)

    # Durable replay lifecycle & persistent object-storage metadata
    replay_status = models.CharField(max_length=24, choices=REPLAY_STATUS_CHOICES, default='NONE', db_index=True)
    video_storage_provider = models.CharField(max_length=32, null=True, blank=True)
    video_storage_key = models.CharField(max_length=512, null=True, blank=True)
    video_size_bytes = models.BigIntegerField(null=True, blank=True)
    video_duration_seconds = models.IntegerField(null=True, blank=True)
    video_mime_type = models.CharField(max_length=64, null=True, blank=True)
    replay_error = models.TextField(null=True, blank=True)
    peak_viewers = models.IntegerField(default=0)
    live_ended_at = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'reports_report'
        ordering = ['-created_at']

    def __str__(self):
        return f"#{str(self.id)[:8]} - {self.title}"

class GeoLocation(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    report = models.OneToOneField(Report, on_delete=models.CASCADE, related_name='location')
    latitude = models.FloatField(default=9.0765)
    longitude = models.FloatField(default=7.3986)
    public_area = models.CharField(max_length=500, null=True, blank=True)

    class Meta:
        db_table = 'reports_geolocation'

    def __str__(self):
        return f"{self.public_area or 'GPS'} ({self.latitude}, {self.longitude})"

class ReportImage(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    report = models.ForeignKey(Report, on_delete=models.CASCADE, related_name='images')
    url = models.TextField()

    class Meta:
        db_table = 'reports_reportimage'

    def __str__(self):
        return f"Image for {self.report_id}"

class ReportStatusHistory(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    report = models.ForeignKey(Report, on_delete=models.CASCADE, related_name='history')
    status = models.CharField(max_length=30)
    changed_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='status_changes')
    note = models.TextField(null=True, blank=True)
    timestamp = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'reports_reportstatushistory'
        ordering = ['timestamp']

class InternalNote(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    report = models.ForeignKey(Report, on_delete=models.CASCADE, related_name='internal_notes')
    author = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='internal_notes')
    content = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'reports_internalnote'
        ordering = ['created_at']

class PublicResponse(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    report = models.ForeignKey(Report, on_delete=models.CASCADE, related_name='public_responses')
    author = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='public_responses')
    content = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'reports_publicresponse'
        ordering = ['created_at']

class ReportComment(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    report = models.ForeignKey(Report, on_delete=models.CASCADE, related_name='comments')
    user = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name='comments')
    user_name = models.CharField(max_length=255, null=True, blank=True)
    user_avatar = models.TextField(null=True, blank=True)
    content = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'reports_reportcomment'
        ordering = ['created_at']

class ReportReaction(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    report = models.ForeignKey(Report, on_delete=models.CASCADE, related_name='reactions')
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='reactions')
    reaction_type = models.CharField(max_length=50, default='LIKE')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'reports_reportreaction'
        unique_together = ('report', 'user', 'reaction_type')


class ModerationFlag(models.Model):
    CATEGORY_CHOICES = (
        ('HATE_SPEECH', 'Hate Speech'),
        ('FRAUD', 'Fraud / Scam'),
        ('HARASSMENT', 'Harassment / Abuse'),
        ('SPAM', 'Spam / Misleading'),
        ('OTHER', 'Other Policy Violation'),
    )
    STATUS_CHOICES = (
        ('OPEN', 'Open'),
        ('RESOLVED', 'Resolved'),
        ('DISMISSED', 'Dismissed'),
    )

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    report = models.ForeignKey(Report, on_delete=models.CASCADE, related_name='moderation_flags')
    comment = models.ForeignKey(ReportComment, null=True, blank=True, on_delete=models.CASCADE, related_name='moderation_flags')
    reported_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='submitted_flags')
    target_user = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name='received_flags')
    category = models.CharField(max_length=32, choices=CATEGORY_CHOICES, default='OTHER')
    reason = models.TextField(blank=True, default='')
    status = models.CharField(max_length=24, choices=STATUS_CHOICES, default='OPEN', db_index=True)
    reviewed_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name='reviewed_flags')
    review_note = models.TextField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    reviewed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = 'reports_moderationflag'
        ordering = ['-created_at']
