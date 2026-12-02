import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:geolocator/geolocator.dart';
import 'package:go_router/go_router.dart';
import 'package:latlong2/latlong.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/constants/app_radius.dart';
import '../../../../core/widgets/fix9ja_button.dart';
import '../../../../core/widgets/fix9ja_status_badge.dart';
import '../../../../core/widgets/fix9ja_top_navbar.dart';
import 'package:fix9ja/features/reports/data/models/report_model.dart';
import 'package:fix9ja/features/reports/presentation/controllers/reports_controller.dart';

class ExploreScreen extends ConsumerStatefulWidget {
  const ExploreScreen({super.key});

  @override
  ConsumerState<ExploreScreen> createState() => _ExploreScreenState();
}

class _ExploreScreenState extends ConsumerState<ExploreScreen> {
  final MapController _mapController = MapController();
  LatLng _center = const LatLng(9.0765, 7.3986); // Nigeria center (Abuja)
  ReportModel? _selectedReport;

  Future<void> _locateUser() async {
    try {
      LocationPermission permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied) {
        permission = await Geolocator.requestPermission();
      }
      if (permission == LocationPermission.whileInUse || permission == LocationPermission.always) {
        final pos = await Geolocator.getCurrentPosition(desiredAccuracy: LocationAccuracy.medium);
        final userLatLng = LatLng(pos.latitude, pos.longitude);
        setState(() => _center = userLatLng);
        _mapController.move(userLatLng, 13.0);
      }
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    final feedState = ref.watch(feedReportsProvider);
    final reports = feedState.reports;

    // Filter reports with valid coordinates
    final geotaggedReports = reports.where((r) => r.latitude != null && r.longitude != null).toList();

    return Scaffold(
      appBar: const Fix9jaTopNavbar(title: 'Explore'),
      body: Stack(
        children: [
          FlutterMap(
            mapController: _mapController,
            options: MapOptions(
              initialCenter: _center,
              initialZoom: 6.5,
              onTap: (_, __) => setState(() => _selectedReport = null),
            ),
            children: [
              TileLayer(
                urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                userAgentPackageName: 'org.fix9ja.fix9ja',
              ),
              MarkerLayer(
                markers: geotaggedReports.map((r) {
                  Color pinColor = AppColors.primary;
                  if (r.status == 'SUBMITTED') pinColor = AppColors.accentAmber;
                  if (r.status == 'UNDER_REVIEW') pinColor = AppColors.accentBlue;
                  if (r.status == 'RESOLVED') pinColor = AppColors.statusResolved;

                  return Marker(
                    point: LatLng(r.latitude!, r.longitude!),
                    width: 40,
                    height: 40,
                    child: GestureDetector(
                      onTap: () => setState(() => _selectedReport = r),
                      child: Container(
                        decoration: BoxDecoration(
                          color: pinColor,
                          shape: BoxShape.circle,
                          border: Border.all(color: Colors.white, width: 2.5),
                          boxShadow: [
                            BoxShadow(
                              color: Colors.black.withValues(alpha: 0.25),
                              blurRadius: 6,
                              offset: const Offset(0, 3),
                            ),
                          ],
                        ),
                        child: const Icon(Icons.campaign_rounded, color: Colors.white, size: 20),
                      ),
                    ),
                  );
                }).toList(),
              ),
            ],
          ),

          // Floating GPS Locate Me Button on Map Canvas
          Positioned(
            right: 16,
            bottom: _selectedReport != null ? 196 : 20,
            child: Tooltip(
              message: 'Center on my location',
              child: Material(
                color: Theme.of(context).brightness == Brightness.dark
                    ? AppColors.surfaceDark
                    : Colors.white,
                elevation: 3,
                shape: const CircleBorder(),
                child: InkWell(
                  customBorder: const CircleBorder(),
                  onTap: _locateUser,
                  child: const SizedBox(
                    width: 46,
                    height: 46,
                    child: Icon(
                      Icons.my_location_rounded,
                      color: AppColors.primary,
                      size: 22,
                    ),
                  ),
                ),
              ),
            ),
          ),

          // Selected Marker Preview Card
          if (_selectedReport != null)
            Positioned(
              left: 16,
              right: 16,
              bottom: 20,
              child: Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: AppColors.surfaceLight,
                  borderRadius: AppRadius.radiusLg,
                  boxShadow: [
                    BoxShadow(
                      color: Colors.black.withValues(alpha: 0.15),
                      blurRadius: 16,
                      offset: const Offset(0, 4),
                    ),
                  ],
                ),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            _selectedReport!.title,
                            style: TextStyle(
                              fontSize: 16,
                              fontWeight: FontWeight.w700,
                              color: AppColors.textPrimaryLight,
                            ),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                        const SizedBox(width: 8),
                        Fix9jaStatusBadge(status: _selectedReport!.status),
                      ],
                    ),
                    const SizedBox(height: 6),
                    Text(
                      '${_selectedReport!.publicArea ?? 'Nigeria'} • Reported by ${_selectedReport!.reporterName ?? 'Resident'}',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(fontSize: 12, color: AppColors.textSecondaryLight),
                    ),
                    const SizedBox(height: 12),
                    Fix9jaButton(
                      label: 'View Report Details',
                      height: 40,
                      onPressed: () {
                        context.push('/app/report/${_selectedReport!.id}');
                      },
                    ),
                  ],
                ),
              ),
            ),
        ],
      ),
    );
  }
}