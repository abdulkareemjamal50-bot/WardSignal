import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Layout } from '../components/Layout';
import { Button, Input, Card, Badge } from '@design-system/react';
import { api } from '../api/client';

export default function ExploreReportsPage() {
  const [reports, setReports] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  const [selectedMapReport, setSelectedMapReport] = useState<any | null>(null);
  const [imgErrors, setImgErrors] = useState<{ [id: string]: boolean }>({});

  useEffect(() => {
    api.meta.getCategories()
      .then((data: any) => setCategories(data.categories || []))
      .catch((err: any) => console.error('Failed to load categories', err));
  }, []);

  useEffect(() => {
    setLoading(true);
    api.reports.list({
      search: search || undefined,
      categoryId: selectedCategory || undefined,
      status: selectedStatus || undefined,
      limit: 60
    })
      .then((data: any) => {
        setReports(data.items || []);
        if (data.items && data.items.length > 0) {
          setSelectedMapReport(data.items[0]);
        }
      })
      .catch((err: any) => console.error('Failed to load reports', err))
      .finally(() => setLoading(false));
  }, [search, selectedCategory, selectedStatus]);

  const handleImageError = (id: string) => {
    setImgErrors((prev) => ({ ...prev, [id]: true }));
  };

  const getCategoryFallbackPhoto = (name: string) => {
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

  return (
    <Layout title="Explore Public Reports — WardSignal Civic Registry">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        {/* Top Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center pb-6 border-b border-slate-200 mb-8 gap-4">
          <div>
            <div className="flex items-center space-x-2">
              <span className="p-1.5 rounded-lg bg-emerald-50 text-[#008751] font-bold text-sm">🗺️</span>
              <h1 className="text-2xl font-black text-[#0F172A] tracking-tight">
                Explore Public Ward Reports
              </h1>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Inspect reported infrastructure defects, status progression, and agency dispatches across Ward 04.
            </p>
          </div>

          <div className="flex items-center space-x-3 w-full sm:w-auto justify-between sm:justify-end">
            {/* View Mode Toggle */}
            <div className="inline-flex rounded-xl shadow-xs border border-slate-200 p-1 bg-slate-100">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all ${
                  viewMode === 'list'
                    ? 'bg-white text-[#008751] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                📋 Grid Cards
              </button>
              <button
                type="button"
                onClick={() => setViewMode('map')}
                className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all ${
                  viewMode === 'map'
                    ? 'bg-white text-[#008751] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                🗺️ Ward GIS Map
              </button>
            </div>

            <Link href="/report/new">
              <Button size="md" className="bg-[#008751] hover:bg-[#00663C] text-white font-bold shadow-sm">
                + Report an Issue
              </Button>
            </Link>
          </div>
        </div>

        {/* Filters Bar */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm mb-8 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Input
            placeholder="🔍 Search street, landmark, or keywords..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <select
            className="w-full px-3 py-2 text-xs text-slate-900 bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#008751] font-semibold"
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
          >
            <option value="">All Defect Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>

          <select
            className="w-full px-3 py-2 text-xs text-slate-900 bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#008751] font-semibold"
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
          >
            <option value="">All Triage Statuses</option>
            <option value="SUBMITTED">Submitted (New)</option>
            <option value="ACKNOWLEDGED">Acknowledged</option>
            <option value="ASSIGNED">Assigned</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="RESOLVED">Resolved</option>
            <option value="CLOSED">Closed</option>
          </select>
        </div>

        {/* Dynamic Display Area */}
        {loading ? (
          <div className="py-24 text-center text-xs text-slate-400">Loading civic reports...</div>
        ) : reports.length === 0 ? (
          <div className="py-24 text-center text-slate-400 text-xs bg-white rounded-2xl border border-slate-200 p-8">
            No public defects match your filter criteria.
          </div>
        ) : viewMode === 'map' ? (
          /* MAP VIEW */
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-slate-900 rounded-2xl overflow-hidden shadow-xl border border-slate-800 min-h-[500px] flex flex-col relative p-6">
              <div className="flex justify-between items-center z-10 bg-slate-800/90 backdrop-blur-sm px-4 py-3 rounded-xl border border-slate-700/60 mb-4">
                <div className="flex items-center space-x-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#008751] animate-pulse"></span>
                  <span className="text-xs font-bold text-white tracking-wide">
                    Ward 04 Municipal GIS Defect Coordinates
                  </span>
                </div>
                <span className="text-[11px] text-emerald-400 font-mono font-bold">
                  {reports.length} geocoded incidents
                </span>
              </div>

              {/* Vector Grid Map Simulation */}
              <div className="flex-1 bg-[#091E14] rounded-xl border border-emerald-900/40 relative overflow-hidden flex items-center justify-center p-4">
                <svg className="absolute inset-0 w-full h-full opacity-25" xmlns="http://www.w3.org/2000/svg">
                  <defs>
                    <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
                      <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#00C853" strokeWidth="0.8" />
                    </pattern>
                  </defs>
                  <rect width="100%" height="100%" fill="url(#grid)" />
                </svg>

                {/* Map Pins */}
                <div className="relative w-full h-full min-h-[380px]">
                  {reports.map((rep, idx) => {
                    const left = `${15 + ((idx * 22) % 70)}%`;
                    const top = `${20 + ((idx * 27) % 65)}%`;
                    const isSelected = selectedMapReport?.id === rep.id;

                    return (
                      <button
                        key={rep.id}
                        type="button"
                        onClick={() => setSelectedMapReport(rep)}
                        style={{ left, top }}
                        className={`absolute -translate-x-1/2 -translate-y-1/2 group transition-transform ${
                          isSelected ? 'scale-125 z-30' : 'hover:scale-110 z-20'
                        }`}
                        title={rep.title}
                      >
                        <div
                          className={`w-9 h-9 rounded-full flex items-center justify-center shadow-lg border-2 ${
                            rep.status === 'RESOLVED' || rep.status === 'CLOSED'
                              ? 'bg-[#008751] border-white text-white'
                              : rep.severity === 'CRITICAL' || rep.severity === 'HIGH'
                              ? 'bg-red-600 border-white text-white'
                              : 'bg-amber-500 border-white text-white'
                          }`}
                        >
                          <span className="text-[11px] font-black">{idx + 1}</span>
                        </div>
                        <div className="hidden group-hover:block absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 px-2.5 py-1 bg-slate-900 text-[10px] text-white rounded-lg whitespace-nowrap shadow-xl pointer-events-none border border-slate-700">
                          {rep.title.slice(0, 32)}...
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-[11px] text-slate-400">
                <div className="flex items-center space-x-4">
                  <span className="flex items-center space-x-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-red-600"></span>
                    <span>High / Critical</span>
                  </span>
                  <span className="flex items-center space-x-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
                    <span>Medium / Low</span>
                  </span>
                  <span className="flex items-center space-x-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#008751]"></span>
                    <span>Resolved</span>
                  </span>
                </div>
                <span>* Precise private residential coordinates obscured for citizen privacy</span>
              </div>
            </div>

            {/* Selected Map Card */}
            <div>
              {selectedMapReport ? (
                <Card className="p-6 sticky top-24 border-2 border-emerald-500/30 shadow-md bg-white rounded-2xl">
                  <div className="flex justify-between items-start mb-3">
                    <span className="text-[11px] font-bold text-[#008751] bg-emerald-50 px-2 py-0.5 rounded-full uppercase tracking-wider border border-emerald-200">
                      {selectedMapReport.categoryName}
                    </span>
                    <Badge status={selectedMapReport.status} />
                  </div>

                  <h3 className="text-base font-bold text-slate-900 mb-2">
                    {selectedMapReport.title}
                  </h3>

                  <p className="text-xs text-slate-600 line-clamp-3 mb-4 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-100">
                    {selectedMapReport.description}
                  </p>

                  <div className="space-y-2 text-xs text-slate-500 pb-4 mb-4 border-b border-slate-100">
                    <div className="flex justify-between">
                      <span>Area Landmark:</span>
                      <strong className="text-slate-800">{selectedMapReport.publicArea || 'Ward 04 Central'}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span>Severity Level:</span>
                      <Badge status={selectedMapReport.severity} />
                    </div>
                    <div className="flex justify-between">
                      <span>Logged Date:</span>
                      <span className="font-mono">{new Date(selectedMapReport.createdAt).toLocaleDateString()}</span>
                    </div>
                  </div>

                  <Link href={`/report/${selectedMapReport.id}`}>
                    <Button size="md" className="w-full bg-[#008751] hover:bg-[#00663C] text-white font-bold">
                      Open Full Ticket Detail →
                    </Button>
                  </Link>
                </Card>
              ) : (
                <Card className="p-8 text-center text-xs text-slate-400 bg-white rounded-2xl border border-slate-200">
                  Select a pin on the map to view ticket summary.
                </Card>
              )}
            </div>
          </div>
        ) : (
          /* GRID VIEW */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {reports.map((report) => {
              const hasBrokenImg = imgErrors[report.id];
              const photo = (!hasBrokenImg && report.coverImage)
                ? report.coverImage
                : getCategoryFallbackPhoto(report.categoryName);

              return (
                <Card key={report.id} hoverable className="flex flex-col h-full overflow-hidden border border-slate-200/80 bg-white rounded-2xl shadow-sm hover:shadow-md transition-shadow">
                  <div className="aspect-video w-full overflow-hidden bg-slate-100 border-b border-slate-100 relative group">
                    <img
                      src={photo}
                      alt={report.title}
                      onError={() => handleImageError(report.id)}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute top-3 left-3">
                      <span className="text-[10px] font-bold text-[#008751] bg-white/95 backdrop-blur-sm px-2.5 py-1 rounded-full uppercase tracking-wider shadow-sm">
                        {report.categoryName}
                      </span>
                    </div>
                    <div className="absolute top-3 right-3">
                      <Badge status={report.status} />
                    </div>
                  </div>

                  <div className="p-5 flex-1 flex flex-col">
                    <h3 className="text-sm font-bold text-slate-900 mb-2 line-clamp-2">
                      <Link href={`/report/${report.id}`} className="hover:text-[#008751] transition-colors">
                        {report.title}
                      </Link>
                    </h3>

                    <p className="text-xs text-slate-600 line-clamp-2 mb-4 leading-relaxed">
                      {report.description}
                    </p>

                    <div className="mt-auto pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
                      <span className="truncate max-w-[150px] font-medium text-slate-600">
                        📍 {report.publicArea || 'Ward 04 Central'}
                      </span>
                      <span className="font-mono">{new Date(report.createdAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </Layout>
  );
}
