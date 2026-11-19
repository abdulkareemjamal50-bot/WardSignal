import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fix9ja/main.dart';

void main() {
  testWidgets('Fix9jaApp smoke test renders without throwing', (WidgetTester tester) async {
    await tester.pumpWidget(
      const ProviderScope(
        child: Fix9jaApp(),
      ),
    );
    // Advance timers past the splash screen transition
    await tester.pumpAndSettle(const Duration(milliseconds: 2500));
    expect(find.byType(Fix9jaApp), findsOneWidget);
  });
}
