from django.urls import re_path
from .views import CategoriesView, DepartmentsView, StatsView, AuditLogsView, NativeTtsView, HealthView

urlpatterns = [
    re_path(r'^categories/(?P<id>[^/]+)/?$', CategoriesView.as_view(), name='meta-category-detail'),
    re_path(r'^categories/?$', CategoriesView.as_view(), name='meta-categories'),
    re_path(r'^departments/(?P<id>[^/]+)/?$', DepartmentsView.as_view(), name='meta-department-detail'),
    re_path(r'^departments/?$', DepartmentsView.as_view(), name='meta-departments'),
    re_path(r'^stats/?$', StatsView.as_view(), name='meta-stats'),
    re_path(r'^audit-logs/?$', AuditLogsView.as_view(), name='meta-audit-logs'),
    re_path(r'^tts/?$', NativeTtsView.as_view(), name='meta-tts'),
    re_path(r'^health/?$', HealthView.as_view(), name='meta-health'),
]
