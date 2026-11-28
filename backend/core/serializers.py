from rest_framework import serializers
from .models import User, StaffProfile, AuditLog

class UserSerializer(serializers.ModelSerializer):
    createdAt = serializers.DateTimeField(source='created_at', read_only=True)
    updatedAt = serializers.DateTimeField(source='updated_at', read_only=True)
    firstName = serializers.SerializerMethodField()
    lastName = serializers.SerializerMethodField()
    displayName = serializers.SerializerMethodField()
    departmentId = serializers.SerializerMethodField()
    departmentName = serializers.SerializerMethodField()
    position = serializers.SerializerMethodField()
    employeeCode = serializers.SerializerMethodField()
    staffProfileId = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            'id', 'email', 'role', 'name', 'firstName', 'lastName', 'displayName',
            'avatar', 'phone', 'community', 'bio',
            'createdAt', 'updatedAt', 'created_at', 'updated_at',
            'staffProfileId', 'departmentId', 'departmentName', 'position', 'employeeCode'
        ]

    def _clean_full_name(self, obj):
        raw = (obj.name or '').strip()
        if raw:
            return raw
        return (obj.email or '').split('@')[0]

    def get_displayName(self, obj):
        return self._clean_full_name(obj)

    def get_firstName(self, obj):
        full = self._clean_full_name(obj)
        parts = full.split()
        return parts[0] if parts else full

    def get_lastName(self, obj):
        full = self._clean_full_name(obj)
        parts = full.split()
        return ' '.join(parts[1:]) if len(parts) > 1 else ''

    def get_staffProfileId(self, obj):
        profile = getattr(obj, 'staff_profile', None)
        return str(profile.id) if profile else None

    def get_departmentId(self, obj):
        profile = getattr(obj, 'staff_profile', None)
        return str(profile.department_id) if profile and profile.department_id else None

    def get_departmentName(self, obj):
        profile = getattr(obj, 'staff_profile', None)
        return profile.department.name if profile and profile.department else None

    def get_position(self, obj):
        profile = getattr(obj, 'staff_profile', None)
        return profile.position if profile else None

    def get_employeeCode(self, obj):
        profile = getattr(obj, 'staff_profile', None)
        return profile.employee_code if profile else None

class StaffProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = StaffProfile
        fields = '__all__'

class AuditLogSerializer(serializers.ModelSerializer):
    createdAt = serializers.DateTimeField(source='created_at', read_only=True)

    class Meta:
        model = AuditLog
        fields = ['id', 'user_id', 'action', 'target_id', 'payload', 'created_at', 'createdAt']
