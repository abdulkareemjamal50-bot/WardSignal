from django.urls import re_path
from .views import (
    RegisterView, LoginView, FirebaseAuthView, MeView, ProfileView,
    ForgotPasswordView, ResetPasswordView
)

urlpatterns = [
    re_path(r'^register/?$', RegisterView.as_view(), name='auth-register'),
    re_path(r'^login/?$', LoginView.as_view(), name='auth-login'),
    re_path(r'^firebase/?$', FirebaseAuthView.as_view(), name='auth-firebase'),
    re_path(r'^me/?$', MeView.as_view(), name='auth-me'),
    re_path(r'^profile/?$', ProfileView.as_view(), name='auth-profile'),
    re_path(r'^forgot-password/?$', ForgotPasswordView.as_view(), name='auth-forgot-password'),
    re_path(r'^reset-password/?$', ResetPasswordView.as_view(), name='auth-reset-password'),
]
