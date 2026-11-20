import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { AgencyLayout } from '../../components/AgencyLayout';
import { Button, Card, Badge } from '@design-system/react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { StaffPinpointMap } from '../../components/StaffPinpointMap';
import { Icon } from '../../components/Icon';
import { getDistinctReportPhoto } from '../../utils/reportImages';
import {
  AnimatedNumber,
  AnimatedDonutChart,
  AnimatedColumnChart
} from '../../components/AnimatedCharts';

export default function StaffDashboardPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState<any | null>(null);
  const [reports, setReports] = useState<any[]>([]);
  const [selectedPinReport, setSelectedPinReport] = useState<any | null>(null);
  const [filterMode, setFilterMode] = useState<'all' | 'mine' | 'pending' | 'active' | 'resolved'>('all');
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState('');
  const [showFieldGuide, setShowFieldGuide] = useState(true);

  const isAdmin = user ? ['ADMIN', 'SUPERADMIN'].includes(user.role) : false;

  const getCategoryPhoto = (name?: string) => {
    const n = (name || '').toLowerCase();
    if (n.includes('road') || n.includes('pothole') || n.includes('traffic')) {
      return '/images/awolowo-crater.jpg';
    }
    if (n.includes('drain') || n.includes('flood') || n.includes('water')) {
      return '/images/drainage.jpg';
    }
    if (n.includes('waste') || n.includes('refuse') || n.includes('sanitation')) {
      return '/images/waste-sanitation.jpg';
    }
    if (n.includes('light') || n.includes('power') || n.includes('electric')) {
      return '/images/streetlight.jpg';
    }
    return '/images/fixed-road.jpg';
  };

  const loadData = async () => {
    try {
      const [statsData, repData] = await Promise.all([
        api.meta.getStats().catch(() => ({ stats: null })),
        api.reports.list({ limit: 80 }).catch(() => ({ items: [] }))
      ]);
      setStats(statsData.stats);
      const items = repData.items || [];
      setReports(items);
      if (items.length > 0) {
        setSelectedPinReport((prev: any) => {
          if (prev) {
            const refreshed = items.find((x: any) => x.id === prev.id);
            if (refreshed) return refreshed;
          }
          return items[0];
        });
      }
    } catch (err) {
      console.error('Failed to load staff operations data', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleQuickWorkUpdate = async (reportId: string, newStatus: string, note: string) => {
    setUpdatingId(reportId);
    try {
      await api.reports.updateStatus(reportId, { status: newStatus, note });
      setToastMsg(`Pinpoint location updated to ${newStatus}. Residents reporting in this area will now see this live work status.`);
      setTimeout(() => setToastMsg(''), 5000);
      await loadData();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to update report work status');
    } finally {
      setUpdatingId(null);
    }
  };

  const filteredReports = reports.filter((r) => {
    if (filterMode === 'mine') {
      return (
        r.assignedStaffUserId === user?.id ||
        (r.assignedStaffName && user?.name && r.assignedStaffName === user.name)
      );
    }
    if (filterMode === 'pending') {
      return ['SUBMITTED', 'ACKNOWLEDGED', 'INFO_REQUESTED'].includes(r.status);
    }
    if (filterMode === 'active') {
      return ['ASSIGNED', 'IN_PROGRESS'].includes(r.status);
    }
    if (filterMode === 'resolved') {
      return ['RESOLVED', 'CLOSED'].includes(r.status);
    }
    return true;
  });

  const getStatusCount = (st: string) => {
    if (!stats?.byStatus) return 0;
    const found = stats.byStatus.find((x: any) => x.status === st);
    return found ? found.count : 0;
  };

  const pendingCount = getStatusCount('SUBMITTED') + getStatusCount('ACKNOWLEDGED');
  const inProgressCount = getStatusCount('IN_PROGRESS') + getStatusCount('ASSIGNED');
  const resolvedCount = getStatusCount('RESOLVED') + getStatusCount('CLOSED');
  const myAssignedCount = reports.filter(
    (r) =>
      r.assignedStaffUserId === user?.id ||
      (r.assignedStaffName && user?.name && r.assignedStaffName === user.name)
  ).length;

  return (
    <AgencyLayout title="Field Staff Operations & Pinpoint GIS — Fix9ja">
      <div className="space-y-6 max-w-7xl mx-auto p-4 sm:p-6 lg:p-8">
        {/* Top Hero Banner */}
        <div className="bg-gradient-to-r from-[#062E22] via-[#0A3D2E] to-[#041F17] rounded-3xl p-6 sm:p-8 text-white relative overflow-hidden border border-emerald-500/30 shadow-xl">
          <div className="relative z-10 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
            <div className="space-y-2.5 max-w-2xl">
              <div className="inline-flex items-center space-x-2 px-3.5 py-1 rounded-full bg-white/20 backdrop-blur-md text-[11px] font-extrabold tracking-wider text-white border border-white/35 shadow-xs">
                <span className="w-2 h-2 rounded-full bg-emerald-300 animate-ping" />
                <span>FIELD STAFF OPERATIONS &bull; PINPOINT LOCATION GIS</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white drop-shadow-xs">
                Field Staff Work Assignments &amp; Pinpoint Incident Map
              </h1>
              <p className="text-emerald-100/90 text-xs sm:text-sm leading-relaxed font-medium">
                Inspect every pinpoint location where residents reported defects on the live GIS map, view your assigned field work, and update on-site repair progress in real time.
              </p>
            </div>

            <div className="flex flex-wrap gap-3 shrink-0">
              {isAdmin && (
                <Link href="/admin">
                  <Button
                    size="md"
                    className="bg-white hover:bg-emerald-50 text-[#008751] font-bold shadow-md rounded-xl h-10 px-4 inline-flex items-center justify-center whitespace-nowrap"
                  >
                    Admin Console
                  </Button>
                </Link>
              )}
              <Link href="/staff/reports">
                <Button
                  size="md"
                  className="bg-[#008751] hover:bg-[#006B3F] text-white font-bold shadow-md rounded-xl border border-white/30 h-10 px-4 inline-flex items-center justify-center whitespace-nowrap"
                >
                  All Reports ({reports.length})
                </Button>
              </Link>
            </div>
          </div>
        </div>

        {/* Plain Language & Relatable Nigerian Field Guide */}
        <div className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-[#008751] flex items-center justify-center shrink-0">
                <Icon name="sparkle" className="w-5 h-5 text-[#008751]" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center space-x-2">
                  <span>How Staff Operations Works (Plain, Relatable Terms)</span>
                  <span className="text-[10px] bg-emerald-100 text-[#008751] px-2 py-0.5 rounded-full font-bold">
                    Quick Guide
                  </span>
                </h2>
                <p className="text-xs text-slate-500">
                  Everything you need to know about receiving resident complaints and updating work progress.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowFieldGuide(!showFieldGuide)}
              className="text-xs font-semibold text-[#008751] hover:text-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-3 py-1.5 rounded-xl transition-colors"
            >
              {showFieldGuide ? 'Hide Guide ▲' : 'Show Guide ▼'}
            </button>
          </div>

          {showFieldGuide && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 pt-2 border-t border-slate-100">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-1.5">
                <div className="flex items-center space-x-2 text-xs font-bold text-slate-900">
                  <span className="w-6 h-6 rounded-lg bg-emerald-100 text-[#008751] flex items-center justify-center text-xs">
                    1
                  </span>
                  <span>Pinpoint GPS Map</span>
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  Every complaint sent by a resident has an exact GPS street pin. You don't need to ask for directions — just tap any pin on the map to see the street name and photo.
                </p>
                <div className="text-[10px] text-emerald-700 font-medium bg-emerald-50 px-2 py-1 rounded-lg">
                  💡 Tip: Exact GPS coordinates and street landmark of the reported defect.
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-1.5">
                <div className="flex items-center space-x-2 text-xs font-bold text-slate-900">
                  <span className="w-6 h-6 rounded-lg bg-emerald-100 text-[#008751] flex items-center justify-center text-xs">
                    2
                  </span>
                  <span>Awaiting Crew (Pending)</span>
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  A resident just submitted a defect (pothole, blocked gutter, or streetlight). No maintenance worker has been sent yet.
                </p>
                <div className="text-[10px] text-[#008751] font-medium bg-emerald-50 px-2 py-1 rounded-lg">
                  💡 Status: Resident is waiting for your agency to dispatch team.
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-1.5">
                <div className="flex items-center space-x-2 text-xs font-bold text-slate-900">
                  <span className="w-6 h-6 rounded-lg bg-emerald-100 text-[#008751] flex items-center justify-center text-xs">
                    3
                  </span>
                  <span>Work Begun (In Progress)</span>
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  Technicians or repair trucks are on ground right now. The resident gets a live SMS/notification saying "Maintenance crew is on site!"
                </p>
                <div className="text-[10px] text-[#008751] font-medium bg-emerald-50 px-2 py-1 rounded-lg">
                  💡 Status: Field maintenance crew is actively working on site.
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-1.5">
                <div className="flex items-center space-x-2 text-xs font-bold text-slate-900">
                  <span className="w-6 h-6 rounded-lg bg-emerald-100 text-[#008751] flex items-center justify-center text-xs">
                    4
                  </span>
                  <span>Fixed &amp; Resolved</span>
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  The pothole is patched or the gutter is cleared. The case is completed and shown publicly as a civic success story.
                </p>
                <div className="text-[10px] text-[#008751] font-medium bg-emerald-50 px-2 py-1 rounded-lg">
                  💡 Status: Repair work completed, verified, and closed.
                </div>
              </div>
            </div>
          )}
        </div>

        {toastMsg && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-[#008751] font-bold flex items-center justify-between shadow-sm">
            <div className="flex items-center space-x-2">
              <Icon name="checkCircle" className="w-4 h-4 text-[#008751]" />
              <span>{toastMsg}</span>
            </div>
            <button onClick={() => setToastMsg('')} className="text-slate-400 hover:text-slate-600">✕</button>
          </div>
        )}

        {/* Staff KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card
            onClick={() => setFilterMode('all')}
            className="p-5 border-l-4 border-l-[#008751] bg-white rounded-2xl shadow-xs hover:shadow-md cursor-pointer transition-all"
          >
            <div className="flex justify-between items-start">
              <div>
                <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  Pinpoint Map Incidents
                </div>
                <div className="text-3xl font-black text-slate-900 mt-1.5 font-mono">
                  <AnimatedNumber value={reports.length} />
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-emerald-50 text-[#008751]">
                <Icon name="pin" className="w-5 h-5" />
              </div>
            </div>
            <div className="flex items-center justify-between text-[11px] mt-3 pt-2.5 border-t border-slate-100">
              <span className="text-[#008751] font-semibold">All Geotagged Locations</span>
              <span className="text-slate-400">Show All Pins</span>
            </div>
          </Card>

          <Card
            onClick={() => setFilterMode('mine')}
            className="p-5 border-l-4 border-l-[#008751] bg-white rounded-2xl shadow-xs hover:shadow-md cursor-pointer transition-all"
          >
            <div className="flex justify-between items-start">
              <div>
                <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  My Assigned Work
                </div>
                <div className="text-3xl font-black text-[#008751] mt-1.5 font-mono">
                  <AnimatedNumber value={myAssignedCount} />
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-emerald-50 text-[#008751]">
                <Icon name="user" className="w-5 h-5" />
              </div>
            </div>
            <div className="flex items-center justify-between text-[11px] mt-3 pt-2.5 border-t border-slate-100">
              <span className="text-[#008751] font-semibold">Dispatched to Officer</span>
              <span className="text-slate-400">Filter Mine →</span>
            </div>
          </Card>

          <Card
            onClick={() => setFilterMode('pending')}
            className="p-5 border-l-4 border-l-[#008751] bg-white rounded-2xl shadow-xs hover:shadow-md cursor-pointer transition-all"
          >
            <div className="flex justify-between items-start">
              <div>
                <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  Awaiting Field Work
                </div>
                <div className="text-3xl font-black text-[#008751] mt-1.5 font-mono">
                  <AnimatedNumber value={pendingCount} />
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-emerald-50 text-[#008751]">
                <Icon name="clock" className="w-5 h-5" />
              </div>
            </div>
            <div className="flex items-center justify-between text-[11px] mt-3 pt-2.5 border-t border-slate-100">
              <span className="text-[#008751] font-semibold">Needs Crew on Site</span>
              <span className="text-slate-400">Filter Pending →</span>
            </div>
          </Card>

          <Card
            onClick={() => setFilterMode('active')}
            className="p-5 border-l-4 border-l-[#008751] bg-white rounded-2xl shadow-xs hover:shadow-md cursor-pointer transition-all"
          >
            <div className="flex justify-between items-start">
              <div>
                <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  Work Started / Resolved
                </div>
                <div className="text-3xl font-black text-slate-900 mt-1.5 font-mono">
                  <AnimatedNumber value={inProgressCount} />{' '}
                  <span className="text-sm text-slate-400 font-normal">
                    / <AnimatedNumber value={resolvedCount} /> fixed
                  </span>
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-emerald-50 text-[#008751]">
                <Icon name="checkCircle" className="w-5 h-5" />
              </div>
            </div>
            <div className="flex items-center justify-between text-[11px] mt-3 pt-2.5 border-t border-slate-100">
              <span className="text-[#008751] font-semibold">Live Citizen Progress</span>
              <span className="text-slate-400">Filter Active →</span>
            </div>
          </Card>
        </div>

        {/* Map Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center space-x-2">
            <Icon name="map" className="w-5 h-5 text-[#008751]" />
            <div>
              <h2 className="text-sm font-black text-slate-900">
                Interactive Pinpoint Location Map of Reported Incidents
              </h2>
              <p className="text-[11px] text-slate-500">
                Click any numbered pin on the map or select a report below to zoom into the exact street coordinates and update field work status.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'all', label: `All Locations (${reports.length})` },
              { id: 'mine', label: `Assigned to Me (${myAssignedCount})` },
              { id: 'pending', label: `Work Not Started (${pendingCount})` },
              { id: 'active', label: `Work Begun (${inProgressCount})` },
              { id: 'resolved', label: `Resolved (${resolvedCount})` }
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFilterMode(tab.id as any)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  filterMode === tab.id
                    ? 'bg-[#008751] text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Main Interactive Pinpoint Map + Selected Location Inspector */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <StaffPinpointMap
              reports={filteredReports}
              selectedReport={selectedPinReport}
              onSelectReport={(rep) => setSelectedPinReport(rep)}
              getCategoryPhoto={getCategoryPhoto}
            />
          </div>

          {/* Right Panel: Selected Pinpoint Location Details & Field Work Controls */}
          <Card className="p-6 bg-white border border-slate-200 shadow-md rounded-2xl flex flex-col justify-between">
            {selectedPinReport ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <span className="text-[10px] font-mono font-bold text-[#008751] bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                    PINPOINT LOCATION INSPECTOR
                  </span>
                  <div className="flex items-center space-x-1.5">
                    <Badge status={selectedPinReport.severity} />
                    <Badge status={selectedPinReport.status} />
                  </div>
                </div>

                {/* Location Photo Preview */}
                <div className="relative h-40 rounded-xl overflow-hidden border border-slate-200 bg-slate-900">
                  <img
                    src={selectedPinReport.coverImage || getDistinctReportPhoto(selectedPinReport.categoryName, selectedPinReport.id || selectedPinReport.title)}
                    alt={selectedPinReport.title}
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = '/images/fixed-road.jpg';
                    }}
                  />
                  <div className="absolute bottom-2 left-2 right-2 bg-slate-900/85 backdrop-blur-xs text-white px-3 py-1.5 rounded-lg text-[11px] font-bold flex items-center justify-between">
                    <span className="truncate">📍 {selectedPinReport.publicArea || 'Nigerian Community Area'}</span>
                    <span className="font-mono text-emerald-400 text-[10px] shrink-0 ml-2">
                      {selectedPinReport.latitude
                        ? `${Number(selectedPinReport.latitude).toFixed(4)}, ${Number(selectedPinReport.longitude).toFixed(4)}`
                        : 'GIS Verified'}
                    </span>
                  </div>
                </div>

                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#008751]">
                    {selectedPinReport.categoryName || 'Infrastructure Defect'}
                  </span>
                  <h3 className="text-base font-black text-slate-900 leading-snug mt-0.5">
                    {selectedPinReport.title}
                  </h3>
                  <p className="text-xs text-slate-600 mt-1.5 line-clamp-3 bg-slate-50 p-3 rounded-xl border border-slate-100">
                    {selectedPinReport.description}
                  </p>
                </div>

                {/* Work Progress Indicator */}
                <div
                  className={`p-3 rounded-xl border text-xs ${
                    ['IN_PROGRESS', 'ASSIGNED'].includes(selectedPinReport.status)
                      ? 'bg-emerald-50 border-blue-200 text-blue-900'
                      : ['RESOLVED', 'CLOSED'].includes(selectedPinReport.status)
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-emerald-50 border-amber-200 text-amber-900'
                  }`}
                >
                  <div className="font-bold flex items-center space-x-1.5">
                    <span>
                      {['IN_PROGRESS', 'ASSIGNED'].includes(selectedPinReport.status)
                        ? '🚜 WORK HAS BEGUN ON THIS LOCATION'
                        : ['RESOLVED', 'CLOSED'].includes(selectedPinReport.status)
                        ? '✅ REPAIR WORK COMPLETED'
                        : '⏳ WORK NOT YET STARTED'}
                    </span>
                  </div>
                  <p className="text-[11px] mt-1 opacity-90">
                    {['IN_PROGRESS', 'ASSIGNED'].includes(selectedPinReport.status)
                      ? 'Residents reporting in this area are automatically notified that engineering field work has begun.'
                      : ['RESOLVED', 'CLOSED'].includes(selectedPinReport.status)
                      ? 'Residents reporting in this area are notified that repairs have been completed.'
                      : 'Residents reporting this same area will see it is logged and awaiting field work start.'}
                  </p>
                </div>

                {/* 1-Click Field Staff Work Status Controls */}
                <div className="pt-3 border-t border-slate-100 space-y-2">
                  <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                    Update Location Work Status (Notifies Residents)
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={updatingId === selectedPinReport.id}
                      onClick={() =>
                        handleQuickWorkUpdate(
                          selectedPinReport.id,
                          'IN_PROGRESS',
                          `Field work commenced at ${selectedPinReport.publicArea || 'location'} by ${user?.name || 'Field Staff'}`
                        )
                      }
                      className="h-10 px-3 rounded-xl bg-white hover:bg-emerald-50 text-[#008751] border border-[#008751] font-bold text-xs shadow-xs transition-colors inline-flex items-center justify-center whitespace-nowrap"
                    >
                      🚜 Start Field Work
                    </button>
                    <button
                      type="button"
                      disabled={updatingId === selectedPinReport.id}
                      onClick={() =>
                        handleQuickWorkUpdate(
                          selectedPinReport.id,
                          'RESOLVED',
                          `Defect physically resolved and verified at ${selectedPinReport.publicArea || 'location'} by ${user?.name || 'Field Staff'}`
                        )
                      }
                      className="h-10 px-3 rounded-xl bg-[#008751] hover:bg-[#00663C] text-white font-bold text-xs shadow-xs transition-colors inline-flex items-center justify-center whitespace-nowrap"
                    >
                      ✅ Mark Work Completed
                    </button>
                  </div>
                  <Link href={`/staff/reports/${selectedPinReport.id}`} className="block pt-1">
                    <Button variant="outline" size="sm" className="w-full text-xs font-bold">
                      Open Full Case Workspace & Notes →
                    </Button>
                  </Link>
                </div>
              </div>
            ) : (
              <div className="py-20 text-center text-xs text-slate-400">
                Select any pinpoint marker on the map to inspect location details and update field work status.
              </div>
            )}
          </Card>
        </div>

        {/* Animated Field Staff Analytics & Category Breakdown Row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <AnimatedDonutChart
            pending={pendingCount}
            inProgress={inProgressCount}
            resolved={resolvedCount}
            title="Field Work Progress & Status Ring"
          />

          <AnimatedColumnChart
            title="Pinpoint Incidents by Infrastructure Category"
            subtitle="Animated breakdown of active reports across community sectors"
            items={
              stats?.byCategory && stats.byCategory.length > 0
                ? stats.byCategory.map((c: any, idx: number) => ({
                    label: c.categoryName,
                    value: c.count,
                    sublabel: 'Active Reports',
                    color:
                      idx % 2 === 0
                        ? 'bg-gradient-to-t from-[#008751] to-emerald-400'
                        : 'bg-gradient-to-t from-[#008751] to-emerald-400'
                  }))
                : [
                    { label: 'Roads & Potholes', value: 4, sublabel: 'Arterial Corridors' },
                    { label: 'Flooding & Drain', value: 3, sublabel: 'Culvert Channels' },
                    { label: 'Streetlights', value: 2, sublabel: 'Solar Grid' },
                    { label: 'Sanitation', value: 2, sublabel: 'Community Hubs' }
                  ]
            }
          />
        </div>

        {/* Bottom Section: Pinpoint Location Reports Table */}
        <Card className="bg-white border border-slate-200 shadow-sm overflow-hidden rounded-2xl">
          <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div>
              <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider">
                Reported Pinpoint Locations & Field Work Ledger ({filteredReports.length})
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Click &ldquo;Focus on Map&rdquo; on any row to zoom directly to that pinpoint area on the interactive map above.
              </p>
            </div>
          </div>

          {loading ? (
            <div className="py-12 text-center text-xs text-slate-400">Loading pinpoint reports...</div>
          ) : filteredReports.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">
              No reports match the current filter.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-100 text-left text-xs">
                <thead className="bg-slate-50 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <tr>
                    <th className="px-5 py-3.5">Pin # & Defect</th>
                    <th className="px-5 py-3.5">Pinpoint Location / Area</th>
                    <th className="px-5 py-3.5">Assigned Staff</th>
                    <th className="px-5 py-3.5">Work Status</th>
                    <th className="px-5 py-3.5">Severity</th>
                    <th className="px-5 py-3.5 text-right">Field Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredReports.map((r, idx) => {
                    const isSelected = selectedPinReport?.id === r.id;
                    const thumb = r.coverImage || getDistinctReportPhoto(r.categoryName, r.id || r.title);
                    return (
                      <tr
                        key={r.id}
                        className={`transition-colors ${
                          isSelected ? 'bg-emerald-50/60' : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="px-5 py-3.5">
                          <div className="flex items-center space-x-3">
                            <span className="w-6 h-6 rounded-full bg-[#008751] text-white text-[11px] font-black flex items-center justify-center shrink-0">
                              {idx + 1}
                            </span>
                            <img
                              src={thumb}
                              alt=""
                              className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0"
                            />
                            <div>
                              <Link
                                href={`/staff/reports/${r.id}`}
                                className="font-bold text-slate-900 hover:text-[#008751] block truncate max-w-[220px]"
                              >
                                {r.title}
                              </Link>
                              <span className="text-[10px] text-slate-400 font-semibold">
                                {r.categoryName}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="font-bold text-slate-800">{r.publicArea || 'Nigerian Community'}</div>
                          <div className="text-[10px] font-mono text-slate-400">
                            {r.latitude ? `${Number(r.latitude).toFixed(4)}, ${Number(r.longitude).toFixed(4)}` : 'Community Pin'}
                          </div>
                        </td>
                        <td className="px-5 py-3.5">
                          <span className="font-semibold text-slate-700">
                            {r.assignedStaffName || 'Open / Unassigned'}
                          </span>
                        </td>
                        <td className="px-5 py-3.5">
                          <Badge status={r.status} />
                        </td>
                        <td className="px-5 py-3.5">
                          <Badge status={r.severity} />
                        </td>
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedPinReport(r);
                              window.scrollTo({ top: 220, behavior: 'smooth' });
                            }}
                            className="h-8 px-3 rounded-lg bg-white hover:bg-emerald-50 text-[#008751] border border-[#008751]/30 font-bold text-[11px] inline-flex items-center justify-center whitespace-nowrap transition-colors"
                          >
                            📍 Focus Pin on Map
                          </button>
                          <Link
                            href={`/staff/reports/${r.id}`}
                            className="h-8 px-3 rounded-lg bg-[#008751] hover:bg-[#006B3F] text-white font-bold text-[11px] inline-flex items-center justify-center whitespace-nowrap transition-colors"
                          >
                            Case File →
                          </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </AgencyLayout>
  );
}
