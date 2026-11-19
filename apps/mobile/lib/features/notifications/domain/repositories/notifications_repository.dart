
abstract class INotificationsRepository {
  Future<Map<String, dynamic>> getNotifications();
  Future<void> markAsRead(String id);
  Future<void> markAllAsRead();
  Future<void> registerDeviceToken(String token);
}
