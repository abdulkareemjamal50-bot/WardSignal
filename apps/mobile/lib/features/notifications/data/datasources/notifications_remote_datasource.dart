import '../../../../core/network/dio_client.dart';
import '../models/notification_model.dart';

abstract class INotificationsRemoteDataSource {
  Future<Map<String, dynamic>> getNotifications();
  Future<void> markAsRead(String id);
  Future<void> markAllAsRead();
  Future<void> registerDeviceToken(String token, {String platform = 'android'});
}

class NotificationsRemoteDataSource implements INotificationsRemoteDataSource {
  final DioClient _dioClient;

  NotificationsRemoteDataSource(this._dioClient);

  @override
  Future<Map<String, dynamic>> getNotifications() async {
    try {
      final response = await _dioClient.dio.get('/api/users/notifications/');
      final data = response.data as Map<String, dynamic>;
      final rawList = (data['notifications'] ?? []) as List;
      final unreadCount = int.tryParse(data['unreadCount']?.toString() ?? '0') ?? 0;

      final notifications = rawList
          .map((n) => NotificationModel.fromJson(n as Map<String, dynamic>))
          .toList();

      return {
        'unreadCount': unreadCount,
        'notifications': notifications,
      };
    } catch (e) {
      throw _dioClient.handleDioError(e);
    }
  }

  @override
  Future<void> markAsRead(String id) async {
    try {
      await _dioClient.dio.post('/api/users/notifications/$id/read/');
    } catch (e) {
      throw _dioClient.handleDioError(e);
    }
  }

  @override
  Future<void> markAllAsRead() async {
    try {
      await _dioClient.dio.post('/api/users/notifications/read-all/');
    } catch (e) {
      throw _dioClient.handleDioError(e);
    }
  }

  @override
  Future<void> registerDeviceToken(String token, {String platform = 'android'}) async {
    try {
      await _dioClient.dio.post(
        '/api/users/device-token/',
        data: {'token': token, 'platform': platform},
      );
    } catch (e) {
      throw _dioClient.handleDioError(e);
    }
  }
}
