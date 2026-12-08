from django.urls import re_path
from .views import (
    UserListAllView, StaffListView, AdminCreateUserView,
    UserRoleUpdateView, UserDeleteView, AdminWarnUserView,
    UserAvatarStreamView,
    NotificationListView, NotificationMarkReadView, NotificationReadAllView,
    DeviceTokenRegisterView
)

urlpatterns = [
    re_path(r'^notifications/read-all/?$', NotificationReadAllView.as_view(), name='users-notifications-read-all'),
    re_path(r'^notifications/(?P<id>[^/]+)/read/?$', NotificationMarkReadView.as_view(), name='users-notifications-mark-read'),
    re_path(r'^notifications/?$', NotificationListView.as_view(), name='users-notifications'),
    re_path(r'^device-token/?$', DeviceTokenRegisterView.as_view(), name='users-device-token'),
    re_path(r'^all/?$', UserListAllView.as_view(), name='users-all'),
    re_path(r'^staff/?$', StaffListView.as_view(), name='users-staff'),
    re_path(r'^create/?$', AdminCreateUserView.as_view(), name='users-create'),
    re_path(r'^(?P<id>[^/]+)/avatar/?$', UserAvatarStreamView.as_view(), name='users-avatar'),
    re_path(r'^(?P<id>[^/]+)/warn/?$', AdminWarnUserView.as_view(), name='users-warn'),
    re_path(r'^(?P<id>[^/]+)/role/?$', UserRoleUpdateView.as_view(), name='users-role-update'),
    re_path(r'^(?P<id>[^/]+)/?$', UserDeleteView.as_view(), name='users-delete'),
]
