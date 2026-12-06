from rest_framework import permissions

class IsAuthenticatedCustom(permissions.BasePermission):
    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated)

class IsAdminUserRole(permissions.BasePermission):
    def has_permission(self, request, view):
        if not (request.user and request.user.is_authenticated):
            return False
        return request.user.role in ['ADMIN', 'SUPERADMIN'] or bool(getattr(request.user, 'is_superuser', False))

class IsStaffOrAdmin(permissions.BasePermission):
    def has_permission(self, request, view):
        if not (request.user and request.user.is_authenticated):
            return False
        return request.user.role in ['STAFF', 'SUPERVISOR', 'MODERATOR', 'ADMIN', 'SUPERADMIN']

class IsSupervisorOrAdmin(permissions.BasePermission):
    def has_permission(self, request, view):
        if not (request.user and request.user.is_authenticated):
            return False
        return request.user.role in ['SUPERVISOR', 'ADMIN', 'SUPERADMIN']
