import React, { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { Layout } from '../components/Layout';
import { api } from '../api/client';
import { SocialReportCard } from '../components/SocialReportCard';
import { InstagramLiveModal } from '../components/InstagramLiveModal';
import { Icon, IconName } from '../components/Icon';
import {
  NIGERIAN_LANGUAGES,
  NigerianLanguageCode,
  getPlatformGuideText,
  speakNigerianText,
  stopNigerianSpeech
} from '../utils/nigerianSpeech';

const STORY_CATEGORIES: {
  id: string;
  label: string;
  icon: IconName;
  image: string;
  match: string;
}[] = [
  {
    id: 'ALL',
    label: 'All Feed',
    icon: 'grid',
    image: '/images/fixed-road.jpg',
    match: ''
  },
  {
    id: 'cat-roads',
    label: 'Roads & Craters',
    icon: 'road',
    image: '/images/awolowo-crater.jpg',
    match: 'road'
  },
  {
    id: 'cat-drainage',
    label: 'Drainage & Flood',
    icon: 'water',
    image: '/images/drainage.jpg',
    match: 'drain'
  },
  {
    id: 'cat-lighting',
    label: 'Power & Lights',
    icon: 'bulb',
    image: '/images/streetlight.jpg',
    match: 'light'
  },
  {
    id: 'cat-waste',
    label: 'Sanitation',
    icon: 'trash',
    image: '/images/waste-sanitation.jpg',
    match: 'waste'
  },
  {
    id: 'cat-water',
    label: 'Water Supply',
    icon: 'water',
    image: '/images/drainage.jpg',
    match: 'water'
  }
];

export default function HomePage() {
  const [reports, setReports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [areaSearch, setAreaSearch] = useState('');
  const [activeLiveModalReport, setActiveLiveModalReport] = useState<any | null>(null);

  // Multi-Language Platform Voice Guide State
  const [guideLang, setGuideLang] = useState<NigerianLanguageCode>('pidgin');
  const [speakingGuide, setSpeakingGuide] = useState(false);

  const loadReports = async () => {
    try {
      const repData = await api.reports.list({ limit: 50 }).catch(() => ({ items: [] }));
      setReports(repData.items || []);
    } catch (err) {
      console.error('Failed to load community feed', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, []);

  const filteredReports = useMemo(() => {
    return reports.filter((r) => {
      if (selectedCategory !== 'ALL') {
        const filterObj = STORY_CATEGORIES.find((c) => c.id === selectedCategory);
        const catText = `${r.categoryId || ''} ${r.categoryName || ''}`.toLowerCase();
        if (r.categoryId !== selectedCategory && (!filterObj?.match || !catText.includes(filterObj.match))) {
          return false;
        }
      }

      if (statusFilter === 'FIXED' && r.status !== 'RESOLVED' && r.status !== 'CLOSED') return false;
      if (statusFilter === 'WORKING' && r.status !== 'IN_PROGRESS' && r.status !== 'ASSIGNED') return false;
      if (statusFilter === 'WAITING' && r.status !== 'SUBMITTED' && r.status !== 'ACKNOWLEDGED' && r.status !== 'OPEN')
        return false;

      if (areaSearch.trim()) {
        const q = areaSearch.toLowerCase();
        const hay = `${r.title || ''} ${r.description || ''} ${r.publicArea || ''} ${r.categoryName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [reports, selectedCategory, statusFilter, areaSearch]);

  const liveReports = useMemo(() => reports.filter((r) => Boolean(r.isLive)), [reports]);

  const stats = useMemo(() => {
    const total = reports.length;
    const fixed = reports.filter((r) => r.status === 'RESOLVED' || r.status === 'CLOSED').length;
    const working = reports.filter((r) => r.status === 'IN_PROGRESS' || r.status === 'ASSIGNED').length;
    return { total, fixed, working };
  }, [reports]);

  const handleToggleGuideAudio = (lang: NigerianLanguageCode = guideLang) => {
    if (speakingGuide && lang === guideLang) {
      stopNigerianSpeech();
      setSpeakingGuide(false);
      return;
    }
    setGuideLang(lang);
    setSpeakingGuide(true);
    speakNigerianText(getPlatformGuideText(lang), lang, () => {
      setSpeakingGuide(false);
    });
  };

  return (
    <Layout title="Fix9ja Nigeria — Community Infrastructure Network">
      {/* Clean, Modern Social Civic Header Banner */}
      <section className="bg-white border-b border-slate-200/80 py-7 sm:py-9">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200/80 text-[#008751] text-xs font-semibold">
                <span className="w-2 h-2 rounded-full bg-[#008751]" />
                <span>Nigerian Community Infrastructure Feed</span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight leading-snug">
                See What Needs Fixing in Your Community.{' '}
                <span className="text-[#008751]">Post Photos, 5-Min Videos, Voice, or Go Live.</span>
              </h1>

              <p className="text-sm text-slate-600 leading-relaxed">
                Share real-time updates on roads, drainage, streetlights, and sanitation. Endorse reports, join the conversation, and track field crew repairs.
              </p>
            </div>

            {/* Multi-Language Audio Guide Player Card (Pidgin, Yorùbá, Hausa, Igbo, English) */}
            <div className="bg-slate-900 text-white rounded-2xl p-4 sm:w-96 shrink-0 border border-slate-800 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <div className="w-8 h-8 rounded-full bg-[#008751] flex items-center justify-center">
                    <Icon name="volume" className="w-4 h-4 text-white" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-white">Voice Guide Player</div>
                    <div className="text-[11px] text-slate-400">Listen in your preferred language</div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleToggleGuideAudio(guideLang)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center space-x-1.5 transition-colors ${
                    speakingGuide
                      ? 'bg-red-600 text-white'
                      : 'bg-[#008751] hover:bg-[#006B3F] text-white'
                  }`}
                >
                  <Icon
                    name={speakingGuide ? 'stop' : 'play'}
                    fill="currentColor"
                    className="w-3.5 h-3.5"
                  />
                  <span>{speakingGuide ? 'Stop' : 'Play Audio'}</span>
                </button>
              </div>

              {/* Language Switcher Pills */}
              <div className="flex items-center space-x-1.5 overflow-x-auto pb-0.5">
                {NIGERIAN_LANGUAGES.map((l) => {
                  const active = guideLang === l.code;
                  return (
                    <button
                      key={l.code}
                      type="button"
                      onClick={() => handleToggleGuideAudio(l.code)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap transition-colors ${
                        active
                          ? 'bg-white text-slate-900'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {l.label}
                    </button>
                  );
                })}
              </div>

              {speakingGuide && (
                <p className="text-[11px] text-emerald-300 leading-relaxed bg-slate-800/90 p-2.5 rounded-xl border border-slate-700">
                  {getPlatformGuideText(guideLang)}
                </p>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Main Social Layout */}
      <section className="py-8 bg-[#F4F6F8] min-h-screen">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left/Center Column: Stories + Composer + Feed (7 cols) */}
            <div className="lg:col-span-7 xl:col-span-8 space-y-6">
              {/* 1. Instagram-Style Story Rings with Real Photography & SVG Overlay */}
              <div className="bg-white border border-slate-200/90 rounded-3xl p-4 shadow-2xs">
                <div className="flex items-center space-x-4 sm:space-x-6 overflow-x-auto pb-1">
                  {/* Active Instagram Live Stream Story Circle (Click to join live room) */}
                  {liveReports.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setActiveLiveModalReport(liveReports[0])}
                      className="flex flex-col items-center space-y-1.5 shrink-0 group"
                      title="Tap to join live incident room"
                    >
                      <div className="p-0.5 rounded-full bg-gradient-to-tr from-yellow-400 via-pink-600 to-red-600 ring-2 ring-red-500/40 animate-pulse transition-transform group-hover:scale-105">
                        <div className="relative w-16 h-16 rounded-full overflow-hidden border-2 border-white bg-slate-950">
                          <img
                            src={liveReports[0].coverImage || '/images/awolowo-crater.jpg'}
                            alt="Live Incident Stream"
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute inset-0 bg-red-900/30 flex items-center justify-center">
                            <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-ping absolute" />
                            <Icon name="radio" className="w-5 h-5 text-white drop-shadow relative" />
                          </div>
                          <div className="absolute bottom-0 inset-x-0 bg-red-600 text-[8px] font-black text-white text-center py-0.5 tracking-widest uppercase">
                            LIVE
                          </div>
                        </div>
                      </div>
                      <span className="text-xs font-bold text-red-600 tracking-tight flex items-center space-x-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-red-600 animate-ping" />
                        <span>Live Now</span>
                      </span>
                    </button>
                  )}

                  {STORY_CATEGORIES.map((cat) => {
                    const active = selectedCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setSelectedCategory(cat.id)}
                        className="flex flex-col items-center space-y-1.5 shrink-0 group"
                      >
                        <div
                          className={`p-0.5 rounded-full transition-transform group-hover:scale-105 ${
                            active
                              ? 'bg-gradient-to-tr from-[#008751] via-emerald-500 to-teal-400 ring-2 ring-[#008751]/30'
                              : 'bg-slate-200 group-hover:bg-slate-300'
                          }`}
                        >
                          <div className="relative w-16 h-16 rounded-full overflow-hidden border-2 border-white bg-slate-900">
                            <img
                              src={cat.image}
                              alt={cat.label}
                              className="w-full h-full object-cover opacity-80 group-hover:opacity-95 transition-opacity"
                            />
                            <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                              <Icon name={cat.icon} className="w-5 h-5 text-white drop-shadow" strokeWidth={2} />
                            </div>
                          </div>
                        </div>
                        <span
                          className={`text-xs tracking-tight ${
                            active ? 'font-bold text-[#008751]' : 'font-medium text-slate-600'
                          }`}
                        >
                          {cat.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Social Post Composer Card (Facebook / Instagram Style with Vector SVGs) */}
              <div className="bg-white border border-slate-200/90 rounded-3xl p-5 shadow-2xs">
                <div className="flex items-center space-x-3.5">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#008751] to-emerald-500 text-white font-bold flex items-center justify-center text-sm shrink-0">
                    <Icon name="user" className="w-5 h-5 text-white" />
                  </div>
                  <Link
                    href="/report/new"
                    className="flex-1 px-4 py-2.5 rounded-full bg-slate-100 hover:bg-slate-200/70 text-slate-500 text-sm font-medium transition-colors"
                  >
                    Share an infrastructure issue or update from your area...
                  </Link>
                </div>

                <div className="grid grid-cols-4 gap-2 mt-4 pt-3.5 border-t border-slate-100">
                  <Link
                    href="/report/new?mode=photo"
                    className="flex items-center justify-center space-x-2 py-2 rounded-xl hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors"
                  >
                    <Icon name="camera" className="w-4 h-4 text-[#008751]" />
                    <span>Photo</span>
                  </Link>

                  <Link
                    href="/report/new?mode=video"
                    className="flex items-center justify-center space-x-2 py-2 rounded-xl hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors"
                  >
                    <Icon name="video" className="w-4 h-4 text-blue-600" />
                    <span>5m Video</span>
                  </Link>

                  <Link
                    href="/report/new?mode=voice"
                    className="flex items-center justify-center space-x-2 py-2 rounded-xl hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors"
                  >
                    <Icon name="mic" className="w-4 h-4 text-amber-600" />
                    <span>Voice / AI</span>
                  </Link>

                  <Link
                    href="/report/new?live=1"
                    className="flex items-center justify-center space-x-2 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-xs font-semibold text-red-600 transition-colors"
                  >
                    <Icon name="radio" className="w-4 h-4 text-red-600" />
                    <span>Go Live</span>
                  </Link>
                </div>
              </div>

              {/* 3. Search & Status Filter Bar */}
              <div className="bg-white border border-slate-200/90 rounded-2xl p-3.5 shadow-2xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="relative flex-1 flex items-center">
                  <Icon name="search" className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Search street, ward, or community (e.g. Surulere, Lekki, Ikeja)..."
                    value={areaSearch}
                    onChange={(e) => setAreaSearch(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 rounded-xl bg-slate-50 border border-slate-200/80 text-xs text-slate-800 focus:bg-white focus:outline-none focus:border-[#008751]"
                  />
                </div>

                <div className="flex items-center space-x-1.5 overflow-x-auto">
                  {[
                    { id: 'ALL', label: 'All Posts', dot: '' },
                    { id: 'WORKING', label: 'Work Underway', dot: 'bg-blue-500' },
                    { id: 'FIXED', label: 'Fixed', dot: 'bg-emerald-500' },
                    { id: 'WAITING', label: 'Awaiting Crew', dot: 'bg-amber-500' }
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setStatusFilter(tab.id)}
                      className={`inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors ${
                        statusFilter === tab.id
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
                      }`}
                    >
                      {tab.dot && <span className={`w-1.5 h-1.5 rounded-full ${tab.dot}`} />}
                      <span>{tab.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* 4. Social Feed Posts */}
              {loading ? (
                <div className="bg-white border border-slate-200/90 rounded-3xl p-12 text-center text-sm text-slate-500">
                  Loading community feed...
                </div>
              ) : filteredReports.length === 0 ? (
                <div className="bg-white border border-slate-200/90 rounded-3xl p-12 text-center space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-[#008751] flex items-center justify-center mx-auto">
                    <Icon name="camera" className="w-6 h-6" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900">No posts match this filter</h3>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto">
                    Post a photo, 5-minute video, voice note, or live stream from your community.
                  </p>
                  <div className="pt-2">
                    <Link
                      href="/report/new"
                      className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-full bg-[#008751] text-white text-xs font-semibold"
                    >
                      <Icon name="plusSquare" className="w-4 h-4" />
                      <span>Create First Post</span>
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="space-y-6">
                  {filteredReports.map((report) => (
                    <SocialReportCard key={report.id} report={report} />
                  ))}
                </div>
              )}
            </div>

            {/* Right Sidebar: Live Metrics & Quick Actions (5 or 4 cols) */}
            <div className="lg:col-span-5 xl:col-span-4 space-y-6 lg:sticky lg:top-24">
              {/* Community Resolution Tracker */}
              <div className="bg-white border border-slate-200/90 rounded-3xl p-6 shadow-2xs space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-slate-900 flex items-center space-x-2">
                    <Icon name="chart" className="w-4 h-4 text-[#008751]" />
                    <span>Community Pulse</span>
                  </h2>
                  <span className="text-[11px] font-semibold text-[#008751] bg-emerald-50 px-2.5 py-0.5 rounded-full">
                    Live Feed
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2.5 text-center">
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                    <div className="text-xl font-extrabold text-slate-900">{stats.total}</div>
                    <div className="text-[11px] text-slate-500 font-medium mt-0.5">Total Posts</div>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-blue-50/60 border border-blue-100">
                    <div className="text-xl font-extrabold text-blue-700">{stats.working}</div>
                    <div className="text-[11px] text-blue-700 font-medium mt-0.5">In Progress</div>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-emerald-50/60 border border-emerald-100">
                    <div className="text-xl font-extrabold text-[#008751]">{stats.fixed}</div>
                    <div className="text-[11px] text-[#008751] font-medium mt-0.5">Resolved</div>
                  </div>
                </div>

                <Link
                  href="/explore"
                  className="flex items-center justify-center space-x-2 w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors"
                >
                  <Icon name="map" className="w-4 h-4 text-emerald-400" />
                  <span>Open Interactive Pinpoint Map</span>
                </Link>
              </div>

              {/* Clean How It Works Card with Vector Icons */}
              <div className="bg-white border border-slate-200/90 rounded-3xl p-6 shadow-2xs space-y-4">
                <h2 className="text-sm font-bold text-slate-900">How Fix9ja Works</h2>
                <div className="space-y-4 text-xs">
                  <div className="flex items-start space-x-3">
                    <div className="w-8 h-8 rounded-xl bg-emerald-50 text-[#008751] flex items-center justify-center shrink-0">
                      <Icon name="video" className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-bold text-slate-900">1. Capture Photo, 5-Min Video, or Live</div>
                      <p className="text-slate-500 mt-0.5 leading-relaxed">
                        Upload photos, up to a 5-minute video, record a voice note, or stream Live to alert field officers.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start space-x-3">
                    <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                      <Icon name="volume" className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-bold text-slate-900">2. Listen in Pidgin, Yorùbá, Hausa, or Igbo</div>
                      <p className="text-slate-500 mt-0.5 leading-relaxed">
                        Every post includes a multi-language voice reader and social sharing to WhatsApp, Facebook, and X.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start space-x-3">
                    <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                      <Icon name="checkCircle" className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-bold text-slate-900">3. Real-Time Field Dispatch</div>
                      <p className="text-slate-500 mt-0.5 leading-relaxed">
                        Assigned field staff receive pinpoint GPS alerts on their phones and update repair progress publicly.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Global Instagram Live Modal Viewer */}
      {activeLiveModalReport && (
        <InstagramLiveModal
          report={activeLiveModalReport}
          onClose={() => setActiveLiveModalReport(null)}
        />
      )}
    </Layout>
  );
}
