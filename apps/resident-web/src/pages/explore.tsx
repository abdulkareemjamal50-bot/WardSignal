import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Layout } from '../components/Layout';
import { Button, Input, Card, Badge } from '@design-system/react';
import { api } from '../api/client';
import { RealCommunityMap } from '../components/RealCommunityMap';
import { Icon } from '../components/Icon';
import { getDistinctReportPhoto } from '../utils/reportImages';

export default function ExploreReportsPage() {
  const [reports, setReports] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'map' | 'list'>('map'); // Default to real map!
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

  const getCategoryFallbackPhoto = (name?: string) => {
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
    <Layout title="Explore Community Defect Map & Registry — Fix9ja">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        {/* Top Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center pb-6 border-b border-slate-200 mb-8 gap-4">
          <div>
            <div className="flex items-center space-x-2.5">
              <div className="p-2 rounded-xl bg-emerald-50 text-[#008751] shadow-xs border border-emerald-100 flex items-center justify-center">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
                </svg>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-[#0F172A] tracking-tight">
                Community Infrastructure Map & Registry
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-2xl">
              Inspect citizen-reported public defects, coordinate locks, and physical agency repair progression across Nigerian communities and states.
            </p>
          </div>

          <div className="flex items-center space-x-3 w-full sm:w-auto justify-between sm:justify-end">
            {/* View Mode Toggle */}
            <div className="inline-flex rounded-2xl shadow-xs border border-slate-200 p-1 bg-slate-100">
              <button
                type="button"
                onClick={() => setViewMode('map')}
                className={`px-4 py-2 text-xs font-bold rounded-xl transition-all flex items-center space-x-1.5 ${
                  viewMode === 'map'
                    ? 'bg-white text-[#008751] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon name="map" className="w-4 h-4" />
                <span>Live GIS Map</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`px-4 py-2 text-xs font-bold rounded-xl transition-all flex items-center space-x-1.5 ${
                  viewMode === 'list'
                    ? 'bg-white text-[#008751] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon name="grid" className="w-4 h-4" />
                <span>Community Cards</span>
              </button>
            </div>

            <Link href="/report/new">
              <Button size="md" className="bg-[#008751] hover:bg-[#00663C] text-white font-bold shadow-md">
                + Report Defect
              </Button>
            </Link>
          </div>
        </div>

        {/* Filters Bar */}
        <div className="bg-white p-4 rounded-3xl border border-slate-200 shadow-sm mb-8 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Input
            placeholder="Search community street, landmark, or defect..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <select
            className="w-full px-3 py-2 text-xs text-slate-900 bg-white border border-slate-300 rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#008751] font-semibold"
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
          >
            <option value="">All Community Defect Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>

          <select
            className="w-full px-3 py-2 text-xs text-slate-900 bg-white border border-slate-300 rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#008751] font-semibold"
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
          >
            <option value="">All Resolution Statuses</option>
            <option value="SUBMITTED">Submitted (New Report)</option>
            <option value="ACKNOWLEDGED">Acknowledged by Agency</option>
            <option value="ASSIGNED">Assigned to Field Unit</option>
            <option value="IN_PROGRESS">Crews Active On-Site</option>
            <option value="RESOLVED">Verified Fixed</option>
            <option value="CLOSED">Archived / Closed</option>
          </select>
        </div>

        {/* Dynamic Display Area */}
        {loading ? (
          <div className="py-28 text-center">
            <div className="w-10 h-10 border-4 border-[#008751] border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
            <p className="text-xs text-slate-400 font-medium">Loading community defect telemetry...</p>
          </div>
        ) : reports.length === 0 ? (
          <div className="py-24 text-center text-slate-400 text-xs bg-white rounded-3xl border border-slate-200 p-8">
            No public community defects match your filter criteria.
          </div>
        ) : viewMode === 'map' ? (
          /* REAL INTERACTIVE MAP VIEW */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8">
              <RealCommunityMap
                reports={reports}
                selectedReport={selectedMapReport}
                onSelectReport={(rep) => setSelectedMapReport(rep)}
                getCategoryPhoto={getCategoryFallbackPhoto}
              />
            </div>

            {/* Selected Map Card Panel */}
            <div className="lg:col-span-4">
              {selectedMapReport ? (
                <Card className="p-6 sticky top-24 border-2 border-emerald-500/40 shadow-xl bg-white rounded-3xl transition-all duration-300">
                  <div className="flex justify-between items-start mb-3">
                    <span className="text-[11px] font-extrabold text-[#008751] bg-emerald-50 px-3 py-1 rounded-full uppercase tracking-wider border border-emerald-200">
                      {selectedMapReport.categoryName || 'Community Defect'}
                    </span>
                    <Badge status={selectedMapReport.status} />
                  </div>

                  <div className="aspect-video w-full rounded-2xl overflow-hidden bg-slate-900 mb-4 border border-slate-100 shadow-inner">
                    <img
                      src={selectedMapReport.coverImage || getDistinctReportPhoto(selectedMapReport.categoryName, selectedMapReport.id || selectedMapReport.title)}
                      alt={selectedMapReport.title}
                      className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = getDistinctReportPhoto(selectedMapReport.categoryName, selectedMapReport.id || selectedMapReport.title);
                      }}
                    />
                  </div>

                  <h3 className="text-base font-extrabold text-slate-900 mb-2 leading-tight">
                    {selectedMapReport.title}
                  </h3>

                  <p className="text-xs text-slate-600 line-clamp-3 mb-4 leading-relaxed bg-slate-50 p-3.5 rounded-2xl border border-slate-100">
                    {selectedMapReport.description}
                  </p>

                  <div className="space-y-2.5 text-xs text-slate-500 pb-4 mb-4 border-b border-slate-100">
                    <div className="flex justify-between items-center">
                      <span>Community Location:</span>
                      <strong className="text-slate-800 font-bold truncate max-w-[180px]">
                        {selectedMapReport.publicArea || 'Nigerian Community'}
                      </strong>
                    </div>
                    <div className="flex justify-between items-center">
                      <span>Severity Priority:</span>
                      <Badge status={selectedMapReport.severity} />
                    </div>
                    <div className="flex justify-between items-center">
                      <span>Date Lodged:</span>
                      <span className="font-mono text-slate-700 font-bold">
                        {new Date(selectedMapReport.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>

                  <Link href={`/report/${selectedMapReport.id}`}>
                    <Button size="md" className="w-full bg-[#008751] hover:bg-[#00663C] text-white font-bold shadow-md py-3 text-xs">
                      Inspect Complete Community Case →
                    </Button>
                  </Link>
                </Card>
              ) : (
                <Card className="p-8 text-center text-xs text-slate-400 bg-white rounded-3xl border border-slate-200">
                  Click any numbered pin on the map to inspect incident details across Nigeria.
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
                <Card
                  key={report.id}
                  hoverable
                  className="flex flex-col h-full overflow-hidden border border-slate-200 bg-white rounded-3xl shadow-xs hover:shadow-xl hover:-translate-y-1 transition-all duration-300"
                >
                  <div className="aspect-video w-full overflow-hidden bg-slate-100 border-b border-slate-100 relative group">
                    <img
                      src={photo}
                      alt={report.title}
                      onError={() => handleImageError(report.id)}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute top-3 left-3">
                      <span className="text-[10px] font-black text-[#008751] bg-white/95 backdrop-blur-md px-3 py-1 rounded-full uppercase tracking-wider shadow-sm">
                        {report.categoryName}
                      </span>
                    </div>
                    <div className="absolute top-3 right-3">
                      <Badge status={report.status} />
                    </div>
                  </div>

                  <div className="p-6 flex-1 flex flex-col">
                    <h3 className="text-sm font-bold text-slate-900 mb-2 line-clamp-2 leading-snug">
                      <Link href={`/report/${report.id}`} className="hover:text-[#008751] transition-colors">
                        {report.title}
                      </Link>
                    </h3>

                    <p className="text-xs text-slate-600 line-clamp-2 mb-4 leading-relaxed">
                      {report.description}
                    </p>

                    <div className="mt-auto pt-4 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
                      <span className="truncate max-w-[160px] font-semibold text-slate-600 flex items-center space-x-1">
                        <Icon name="pin" className="w-3.5 h-3.5 text-[#008751] shrink-0" />
                        <span className="truncate">{report.publicArea || 'Nigerian Community'}</span>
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
