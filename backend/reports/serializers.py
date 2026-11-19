from rest_framework import serializers
from .models import (
    Department, Category, Report, GeoLocation, ReportImage,
    ReportStatusHistory, InternalNote, PublicResponse, ReportComment, ReportReaction
)
from core.models import User

class DepartmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Department
        fields = ['id', 'name']

class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ['id', 'name', 'description']

class ReportCommentSerializer(serializers.ModelSerializer):
    reportId = serializers.CharField(source='report_id', read_only=True)
    userId = serializers.CharField(source='user_id', read_only=True)
    userName = serializers.CharField(source='user_name')
    userAvatar = serializers.CharField(source='user_avatar', required=False, allow_null=True)
    createdAt = serializers.DateTimeField(source='created_at', read_only=True)

    class Meta:
        model = ReportComment
        fields = ['id', 'reportId', 'userId', 'userName', 'userAvatar', 'content', 'createdAt']

class GeoLocationSerializer(serializers.ModelSerializer):
    reportId = serializers.CharField(source='report_id', read_only=True)
    publicArea = serializers.CharField(source='public_area')

    class Meta:
        model = GeoLocation
        fields = ['id', 'latitude', 'longitude', 'publicArea', 'reportId']

class ReportImageSerializer(serializers.ModelSerializer):
    reportId = serializers.CharField(source='report_id', read_only=True)

    class Meta:
        model = ReportImage
        fields = ['id', 'url', 'reportId']

class ReportStatusHistorySerializer(serializers.ModelSerializer):
    reportId = serializers.CharField(source='report_id', read_only=True)
    changedById = serializers.CharField(source='changed_by_id', read_only=True)
    changedByName = serializers.CharField(source='changed_by.name', read_only=True)
    changedByRole = serializers.CharField(source='changed_by.role', read_only=True)

    class Meta:
        model = ReportStatusHistory
        fields = ['id', 'status', 'changedById', 'changedByName', 'changedByRole', 'note', 'timestamp', 'reportId']

class PublicResponseSerializer(serializers.ModelSerializer):
    reportId = serializers.CharField(source='report_id', read_only=True)
    authorId = serializers.CharField(source='author_id', read_only=True)
    authorName = serializers.CharField(source='author.name', read_only=True)
    authorRole = serializers.CharField(source='author.role', read_only=True)
    createdAt = serializers.DateTimeField(source='created_at', read_only=True)

    class Meta:
        model = PublicResponse
        fields = ['id', 'content', 'authorId', 'authorName', 'authorRole', 'createdAt', 'reportId']

class InternalNoteSerializer(serializers.ModelSerializer):
    reportId = serializers.CharField(source='report_id', read_only=True)
    authorId = serializers.CharField(source='author_id', read_only=True)
    authorName = serializers.CharField(source='author.name', read_only=True)
    authorRole = serializers.CharField(source='author.role', read_only=True)
    createdAt = serializers.DateTimeField(source='created_at', read_only=True)

    class Meta:
        model = InternalNote
        fields = ['id', 'content', 'authorId', 'authorName', 'authorRole', 'createdAt', 'reportId']
