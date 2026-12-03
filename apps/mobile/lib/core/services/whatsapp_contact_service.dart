import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../constants/app_colors.dart';

/// Launches the official Fix9ja WhatsApp support desk directly using the
/// international Nigerian WhatsApp number (`2349024759576`, local `09024759576`).
class WhatsAppContactService {
  static const MethodChannel _channel =
      MethodChannel('org.fix9ja.fix9ja/native_links');

  static const String officialInternationalNumber = '2349024759576';
  static const String defaultSupportMessage =
      'Hello Fix9ja Support Desk, I would like assistance with a civic report.';

  static Uri buildWhatsAppUri({String? message}) {
    final text = (message != null && message.trim().isNotEmpty)
        ? message.trim()
        : defaultSupportMessage;
    return Uri.https(
      'wa.me',
      '/$officialInternationalNumber',
      {'text': text},
    );
  }

  static Future<bool> openFix9jaWhatsAppSupport(
    BuildContext context, {
    String? message,
  }) async {
    final text = (message != null && message.trim().isNotEmpty)
        ? message.trim()
        : defaultSupportMessage;
    final webUri = buildWhatsAppUri(message: text);

    try {
      final launched = await _channel.invokeMethod<bool>('openWhatsApp', {
        'phone': officialInternationalNumber,
        'message': text,
      });
      if (launched == true) {
        return true;
      }
    } catch (_) {
      // Falls through to graceful fallback below
    }

    // Graceful fallback if WhatsApp or a browser is unavailable on the device
    await Clipboard.setData(ClipboardData(text: webUri.toString()));
    if (context.mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'WhatsApp is unavailable on this device. Official Fix9ja WhatsApp link copied to clipboard.',
          ),
          backgroundColor: AppColors.primaryDark,
        ),
      );
    }
    return false;
  }
}
