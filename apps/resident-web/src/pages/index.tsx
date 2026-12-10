import React, { useEffect, useState, useMemo, useRef } from 'react';
import Link from 'next/link';
import { Layout } from '../components/Layout';
import { api, LIVE_VIDEO_AND_REPLAY_ENABLED } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { SocialReportCard } from '../components/SocialReportCard';
import { StoriesBar } from '../components/StoriesBar';
import { UserStoryGroup } from '../components/StoryViewerModal';
import { InstagramLiveModal } from '../components/InstagramLiveModal';
import { Icon, IconName } from '../components/Icon';

export const NIGERIAN_STATES = [
  'Abia', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue', 'Borno',
  'Cross River', 'Delta', 'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'FCT - Abuja', 'Gombe',
  'Imo', 'Jigawa', 'Kaduna', 'Kano', 'Katsina', 'Kebbi', 'Kogi', 'Kwara', 'Lagos',
  'Nasarawa', 'Niger', 'Ogun', 'Ondo', 'Osun', 'Oyo', 'Plateau', 'Rivers', 'Sokoto',
  'Taraba', 'Yobe', 'Zamfara'
];

export const REGIONAL_HUBS: { id: string; label: string; icon: IconName }[] = [
  { id: 'ALL', label: 'All Nigeria', icon: 'globe' },
  { id: 'Abuja', label: 'Abuja (FCT)', icon: 'landmark' },
  { id: 'Lagos', label: 'Lagos', icon: 'building2' },
  { id: 'Rivers', label: 'Rivers (PH)', icon: 'droplets' },
  { id: 'Kano', label: 'Kano', icon: 'community' },
  { id: 'Oyo', label: 'Oyo (Ibadan)', icon: 'mapPinned' },
  { id: 'Enugu', label: 'Enugu', icon: 'zap' },
  { id: 'Kaduna', label: 'Kaduna', icon: 'pin' },
  { id: 'Edo', label: 'Edo (Benin)', icon: 'landmark' },
  { id: 'Delta', label: 'Delta', icon: 'navigation' }
];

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

export const NIGERIAN_STATE_COORDS: { state: string; city: string; lat: number; lng: number; keywords: string[] }[] = [
  { state: 'Lagos', city: 'Ikeja / Lagos', lat: 6.5244, lng: 3.3792, keywords: ['lagos', 'ikeja', 'ikoyi', 'lekki', 'surulere', 'yaba', 'oshodi', 'allen', 'victoria island', 'command', 'alimosho', 'agege', 'festac', 'ikorodu', 'badagry', 'epe', 'apapa', 'marina', 'falomo'] },
  { state: 'FCT - Abuja', city: 'Abuja (FCT)', lat: 9.0765, lng: 7.3986, keywords: ['abuja', 'fct', 'wuse', 'garki', 'maitama', 'asokoro', 'gwarinpa', 'kubwa', 'jabi', 'utako', 'lugbe', 'nyanya', 'karu', 'amac'] },
  { state: 'Rivers', city: 'Port Harcourt', lat: 4.8156, lng: 7.0498, keywords: ['rivers', 'port harcourt', 'trans-amadi', 'obio', 'akpor', 'gra', 'eleme', 'oyigbo', 'bonny'] },
  { state: 'Kano', city: 'Kano', lat: 12.0022, lng: 8.5920, keywords: ['kano', 'sabon gari', 'nassarawa', 'fagge', 'dala', 'gwale', 'tarauni'] },
  { state: 'Oyo', city: 'Ibadan', lat: 7.3775, lng: 3.9470, keywords: ['oyo', 'ibadan', 'bodija', 'challenge', 'agodi', 'dugbe', 'ogbomoso', 'ibafo'] },
  { state: 'Enugu', city: 'Enugu', lat: 6.4474, lng: 7.5100, keywords: ['enugu', 'independence layout', 'nsukka', 'ogui', 'abakpa', 'trans-ekulu'] },
  { state: 'Kaduna', city: 'Kaduna', lat: 10.5105, lng: 7.4165, keywords: ['kaduna', 'ahmadu bello', 'zaria', 'barnawa', 'kakuri', 'kawo'] },
  { state: 'Edo', city: 'Benin City', lat: 6.3350, lng: 5.6037, keywords: ['edo', 'benin', 'ring road', 'ugbowo', 'sapele road', 'ekpoma'] },
  { state: 'Delta', city: 'Warri / Asaba', lat: 5.5544, lng: 5.7932, keywords: ['delta', 'warri', 'asaba', 'effurun', 'sapele', 'ughelli'] },
  { state: 'Ogun', city: 'Abeokuta / Ota', lat: 7.1475, lng: 3.3619, keywords: ['ogun', 'abeokuta', 'sango', 'ota', 'ijebu', 'sagamu', 'mowe'] },
  { state: 'Anambra', city: 'Awka / Onitsha', lat: 6.2209, lng: 7.0722, keywords: ['anambra', 'awka', 'onitsha', 'nnewi'] },
  { state: 'Akwa Ibom', city: 'Uyo', lat: 5.0377, lng: 7.9128, keywords: ['akwa ibom', 'uyo', 'eket', 'ikot ekpene'] },
  { state: 'Plateau', city: 'Jos', lat: 9.8965, lng: 8.8583, keywords: ['plateau', 'jos', 'bukuru'] },
  { state: 'Kwara', city: 'Ilorin', lat: 8.4799, lng: 4.5418, keywords: ['kwara', 'ilorin', 'offa'] },
  { state: 'Imo', city: 'Owerri', lat: 5.4836, lng: 7.0333, keywords: ['imo', 'owerri', 'orlu', 'okigwe'] },
];

function getDistanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function resolveNearestNigerianHub(lat: number, lng: number) {
  let nearest = NIGERIAN_STATE_COORDS[0];
  let minKm = Infinity;
  for (const hub of NIGERIAN_STATE_COORDS) {
    const d = getDistanceKm(lat, lng, hub.lat, hub.lng);
    if (d < minKm) {
      minKm = d;
      nearest = hub;
    }
  }
  return { ...nearest, distanceKm: minKm };
}

const FEED_CACHE_KEY = 'fix9ja_feed_cache_v1';
let memoryCachedFeedReports: any[] | null = null;
let hasLoadedFeedOnce = false;

function sanitizeReportForFeedCache(r: any) {
  if (!r || typeof r !== 'object') return r;
  const trimLargeData = (val: any) =>
    typeof val === 'string' && val.startsWith('data:') && val.length > 60000 ? undefined : val;
  return {
    ...r,
    coverImage: trimLargeData(r.coverImage),
    videoUrl: trimLargeData(r.videoUrl),
    audioUrl: trimLargeData(r.audioUrl),
    images: Array.isArray(r.images)
      ? r.images.map((img: any) =>
          typeof img === 'string'
            ? trimLargeData(img)
            : img && typeof img === 'object'
            ? { ...img, url: trimLargeData(img.url) }
            : img
        ).filter(Boolean)
      : r.images,
    imageUrls: Array.isArray(r.imageUrls)
      ? r.imageUrls.map(trimLargeData).filter(Boolean)
      : r.imageUrls,
  };
}

function readCachedFeedReports(): any[] | null {
  if (memoryCachedFeedReports && memoryCachedFeedReports.length > 0) {
    return memoryCachedFeedReports;
  }
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(FEED_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      memoryCachedFeedReports = parsed;
      hasLoadedFeedOnce = true;
      return parsed;
    }
  } catch {}
  return null;
}

function writeCachedFeedReports(items: any[]) {
  memoryCachedFeedReports = items;
  hasLoadedFeedOnce = true;
  if (typeof window === 'undefined') return;
  try {
    const compact = items.slice(0, 30).map(sanitizeReportForFeedCache);
    localStorage.setItem(FEED_CACHE_KEY, JSON.stringify(compact));
  } catch {}
}

export default function HomePage() {
  const { user } = useAuth();
  const { isDark } = useTheme();
  const [reports, setReports] = useState<any[]>(() => memoryCachedFeedReports || []);
  const [loading, setLoading] = useState<boolean>(() => !hasLoadedFeedOnce && !(memoryCachedFeedReports && memoryCachedFeedReports.length > 0));
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [areaSearch, setAreaSearch] = useState('');
  const [selectedState, setSelectedState] = useState<string>('ALL');
  const [activeLiveModalReport, setActiveLiveModalReport] = useState<any | null>(null);
  const [storyGroups, setStoryGroups] = useState<UserStoryGroup[]>([]);
  const [externalStoryIndex, setExternalStoryIndex] = useState<number | null>(null);
  const [sortBy, setSortBy] = useState<'newest' | 'supported' | 'urgent' | 'fixed'>('newest');
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [detectedAreaLabel, setDetectedAreaLabel] = useState<string>('');
  const [prioritizeNearby, setPrioritizeNearby] = useState<boolean>(true);
  const [detectingLocation, setDetectingLocation] = useState<boolean>(false);
  const impactVideoRef = useRef<HTMLVideoElement | null>(null);
  const [isImpactMuted, setIsImpactMuted] = useState<boolean>(true);
  const [activeChapter, setActiveChapter] = useState<string>('intro');

  const detectUserLocation = () => {
    if (typeof window === 'undefined' || !navigator.geolocation) return;
    setDetectingLocation(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setUserCoords({ lat, lng });
        const nearest = resolveNearestNigerianHub(lat, lng);
        setDetectedAreaLabel(nearest.city);
        setPrioritizeNearby(true);
        setDetectingLocation(false);
      },
      () => {
        setDetectingLocation(false);
      },
      { enableHighAccuracy: false, timeout: 6000, maximumAge: 300000 }
    );
  };

  useEffect(() => {
    // Derive initial area from logged-in user's community if available
    if (user?.community && !user.community.toLowerCase().includes('fix9ja nigerian civic network')) {
      setDetectedAreaLabel(user.community);
    }
    detectUserLocation();
  }, [user?.community]);

  const handleToggleAnthemAudio = () => {
    const vid = impactVideoRef.current;
    if (!vid) return;
    const nextMuted = !isImpactMuted;
    vid.muted = nextMuted;
    vid.volume = 0.95;
    setIsImpactMuted(nextMuted);
    if (!nextMuted && vid.paused) {
      vid.play().catch(() => {});
    }
  };

  const handleJumpChapter = (chapterId: string, timeSec: number) => {
    const vid = impactVideoRef.current;
    setActiveChapter(chapterId);
    if (!vid) return;
    vid.currentTime = timeSec;
    vid.muted = false;
    vid.volume = 0.95;
    setIsImpactMuted(false);
    vid.play().catch(() => {});
  };

  // Helper: check if a post author has an active story/status (WhatsApp / Instagram style)
  const findMatchingStoryGroupIndex = (reporterId?: string, reporterName?: string): number => {
    if (!storyGroups || storyGroups.length === 0) return -1;
    return storyGroups.findIndex((g) => {
      if (reporterId && g.userId && g.userId === reporterId) return true;
      if (reporterName && g.userName) {
        const normReporter = reporterName.toLowerCase().trim();
        const normGroup = g.userName.toLowerCase().trim();
        if (normReporter === normGroup) return true;
        const firstNameReporter = normReporter.split(' ')[0];
        const firstNameGroup = normGroup.split(' ')[0];
        if (firstNameReporter.length >= 3 && firstNameReporter === firstNameGroup) return true;
      }
      return false;
    });
  };

  const loadReports = async (isRetry = false) => {
    try {
      const repData = await api.reports.list({ limit: 50 });
      if (Array.isArray(repData?.items)) {
        setReports(repData.items);
        writeCachedFeedReports(repData.items);
      }
      hasLoadedFeedOnce = true;
      setLoading(false);
    } catch (err) {
      if (!isRetry) {
        setTimeout(() => {
          loadReports(true);
        }, 1500);
        return;
      }
      console.error('Failed to load community feed after retry; preserving existing feed state.', err);
      hasLoadedFeedOnce = true;
      setLoading(false);
    }
  };

  const [liveAlerts, setLiveAlerts] = useState<any[]>([]);
  const knownLiveIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const cached = readCachedFeedReports();
    if (cached && cached.length > 0) {
      setReports(cached);
      setLoading(false);
    }
    loadReports();
  }, []);

  // Poll live broadcasts every 10s so the small Live Now status circle updates and finished lives auto-save to feed
  useEffect(() => {
    let active = true;
    const pollLiveAlerts = async () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      try {
        const res = await api.reports.getLiveAlerts();
        if (!active || !Array.isArray(res?.alerts)) return;
        setLiveAlerts(res.alerts);
        const currentIds = new Set<string>(res.alerts.map((a: any) => a?.id).filter(Boolean));
        const hasNewLive = Array.from(currentIds).some((id) => !knownLiveIdsRef.current.has(id));
        const hadLiveThatEnded = Array.from(knownLiveIdsRef.current).some((id) => !currentIds.has(id));
        knownLiveIdsRef.current = currentIds;
        if (hasNewLive || hadLiveThatEnded) {
          loadReports(true);
        }
      } catch {}
    };
    pollLiveAlerts();
    const timer = setInterval(pollLiveAlerts, 25000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const filteredReports = useMemo(() => {
    let list = reports.filter((r) => {
      // 1. Infrastructure Category filter
      if (selectedCategory !== 'ALL') {
        const filterObj = STORY_CATEGORIES.find((c) => c.id === selectedCategory);
        const catText = `${r.categoryId || ''} ${r.categoryName || ''}`.toLowerCase();
        if (r.categoryId !== selectedCategory && (!filterObj?.match || !catText.includes(filterObj.match))) {
          return false;
        }
      }

      // 2. Lifecycle Status filter
      if (statusFilter === 'FIXED' && r.status !== 'RESOLVED' && r.status !== 'CLOSED') return false;
      if (statusFilter === 'WORKING' && r.status !== 'IN_PROGRESS' && r.status !== 'ASSIGNED') return false;
      if (statusFilter === 'WAITING' && r.status !== 'SUBMITTED' && r.status !== 'ACKNOWLEDGED' && r.status !== 'OPEN')
        return false;

      // 3. Pan-Nigeria State / Federal Territory filter
      if (selectedState !== 'ALL') {
        const target = selectedState.toLowerCase().replace('fct - ', '').replace('state', '').trim();
        const areaHay = `${r.publicArea || ''} ${r.location?.publicArea || ''} ${r.title || ''} ${r.description || ''}`.toLowerCase();
        if (target.includes('abuja')) {
          if (!areaHay.includes('abuja') && !areaHay.includes('fct')) return false;
        } else if (!areaHay.includes(target)) {
          return false;
        }
      }

      // 4. Keyword Area / Defect search (covers all Nigerian cities, LGAs, wards, landmarks)
      if (areaSearch.trim()) {
        const q = areaSearch.toLowerCase();
        const hay = `${r.title || ''} ${r.description || ''} ${r.publicArea || ''} ${r.categoryName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });

    // Helper: compute proximity rank for a report (0 = user's own post or exact area, 1 = nearby within state/50km, 2 = regional within 180km, 3 = national)
    const getReportProximityScore = (r: any): { tier: number; distKm: number } => {
      const areaHay = `${r.publicArea || ''} ${r.location?.publicArea || ''} ${r.title || ''} ${r.description || ''}`.toLowerCase();
      const rLat = Number(r.latitude ?? r.location?.latitude);
      const rLng = Number(r.longitude ?? r.location?.longitude);
      const hasValidCoords = !isNaN(rLat) && !isNaN(rLng) && (rLat !== 0 || rLng !== 0);

      let distKm = 9999;
      if (userCoords && hasValidCoords) {
        distKm = getDistanceKm(userCoords.lat, userCoords.lng, rLat, rLng);
      }

      // Check keyword match against detected area or user.community
      const activeAreaText = `${detectedAreaLabel || ''} ${user?.community || ''}`.toLowerCase();
      const matchedHub = NIGERIAN_STATE_COORDS.find((h) =>
        h.keywords.some((kw) => activeAreaText.includes(kw))
      );

      const isMyOwnRecentPost =
        user &&
        (r.reporterId === user.id ||
          (user.email && r.reporterEmail && r.reporterEmail.toLowerCase() === user.email.toLowerCase()) ||
          (user.name && r.reporterName && r.reporterName.toLowerCase() === user.name.toLowerCase()));

      // Fresh posts created within the last 6 hours by anyone ALWAYS appear at the very top of the feed (just like Facebook/Instagram)
      const createdMs = r.createdAt ? new Date(r.createdAt).getTime() : 0;
      const ageHours = createdMs > 0 ? (Date.now() - createdMs) / (1000 * 60 * 60) : 9999;
      if (ageHours <= 6 || isMyOwnRecentPost) {
        return { tier: 0, distKm: 0 };
      }

      if (matchedHub && matchedHub.keywords.some((kw) => areaHay.includes(kw))) {
        return { tier: 1, distKm: Math.min(distKm, 15) };
      }

      if (
        detectedAreaLabel &&
        detectedAreaLabel
          .toLowerCase()
          .split(/[\s,/()-]+/)
          .filter((w) => w.length >= 4)
          .some((word) => areaHay.includes(word))
      ) {
        return { tier: 1, distKm: Math.min(distKm, 20) };
      }

      if (distKm <= 45) {
        return { tier: 1, distKm };
      }
      if (distKm <= 180) {
        return { tier: 2, distKm };
      }

      return { tier: 3, distKm };
    };

    // 5. Civic Sorting Logic (with Location-Aware Nearby-First Prioritization)
    if (sortBy === 'supported') {
      list.sort((a, b) => (b.supportCount || b.reactionsCount || 0) - (a.supportCount || a.reactionsCount || 0));
    } else if (sortBy === 'urgent') {
      const getSeverityWeight = (s?: string) => {
        const up = (s || '').toUpperCase();
        if (up === 'CRITICAL') return 3;
        if (up === 'HIGH') return 2;
        if (up === 'MEDIUM') return 1;
        return 0;
      };
      list.sort((a, b) => {
        const diff = getSeverityWeight(b.severity) - getSeverityWeight(a.severity);
        if (diff !== 0) return diff;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
    } else if (sortBy === 'fixed') {
      const isFixed = (st?: string) => (st === 'RESOLVED' || st === 'CLOSED' ? 1 : 0);
      list.sort((a, b) => {
        const diff = isFixed(b.status) - isFixed(a.status);
        if (diff !== 0) return diff;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
    } else {
      list.sort((a, b) => {
        if (prioritizeNearby && selectedState === 'ALL' && !areaSearch.trim() && (userCoords || detectedAreaLabel || user)) {
          const proxA = getReportProximityScore(a);
          const proxB = getReportProximityScore(b);
          if (proxA.tier !== proxB.tier) {
            return proxA.tier - proxB.tier;
          }
          if (Math.abs(proxA.distKm - proxB.distKm) > 15) {
            return proxA.distKm - proxB.distKm;
          }
        }
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
    }

    return list;
  }, [reports, selectedCategory, statusFilter, selectedState, areaSearch, sortBy, userCoords, detectedAreaLabel, prioritizeNearby, user]);

  const liveReports = useMemo(() => reports.filter((r) => Boolean(r.isLive)), [reports]);

  const stats = useMemo(() => {
    const total = reports.length;
    const fixed = reports.filter((r) => r.status === 'RESOLVED' || r.status === 'CLOSED').length;
    const working = reports.filter((r) => r.status === 'IN_PROGRESS' || r.status === 'ASSIGNED').length;
    return { total, fixed, working };
  }, [reports]);

  return (
    <Layout title="Fix9ja Nigeria — Community Infrastructure Network">
      {/* Clean, Modern Social Civic Header Banner */}
      <section className="hero-banner bg-white border-b border-slate-200/80 py-7 sm:py-9">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200/80 text-[#008751] text-xs font-semibold">
                <span className="w-2 h-2 rounded-full bg-[#008751]" />
                <span>Nigerian Community Infrastructure Feed</span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight leading-snug">
                See What Needs Fixing in Your Community.{' '}
                <span className="text-[#008751]">
                  {LIVE_VIDEO_AND_REPLAY_ENABLED
                    ? 'Post Photos, 5-Min Videos, Voice, or Go Live.'
                    : 'Post Photos, Voice Notes & Civic Reports.'}
                </span>
              </h1>

              <p className="text-sm text-slate-600 leading-relaxed">
                Share real-time updates on roads, drainage, streetlights, and sanitation. Endorse reports, join the conversation, and track field crew repairs.
              </p>
            </div>

            {/* Fix9ja Community Impact Documentary Reel (App-Matched Palette + National Anthem) */}
            <div className="hero-impact-card bg-gradient-to-b from-white to-emerald-50/40 rounded-3xl p-3.5 sm:w-[490px] shrink-0 border border-emerald-200/90 shadow-[0_10px_35px_rgba(0,135,81,0.08)] space-y-2.5">
              <div className="flex items-center justify-between gap-2 px-1">
                <div className="flex items-center space-x-2.5 min-w-0">
                  <div className="px-2.5 py-1 rounded-xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-center shrink-0">
                    <img src={isDark ? '/logo-dark.png' : '/logo.png'} alt="Fix9ja" className="h-5 w-auto object-contain" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-slate-900 truncate flex items-center space-x-1.5">
                      <span>Fix9ja Community Impact</span>
                      <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#008751] animate-pulse" />
                    </div>
                    <div className="text-[10px] text-slate-500 font-medium truncate">
                      Step-by-Step • Before &amp; After • National Anthem
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleToggleAnthemAudio}
                  className={`px-3 py-1.5 rounded-full text-[11px] font-bold flex items-center space-x-1.5 transition-all cursor-pointer shrink-0 ${
                    isImpactMuted
                      ? 'bg-[#008751] hover:bg-[#006B3F] text-white shadow-xs'
                      : 'bg-emerald-100 hover:bg-emerald-200/80 text-[#008751] border border-emerald-300'
                  }`}
                  title="Toggle 'Nigeria, We Hail Thee' (First Stanza) Soundtrack"
                >
                  <Icon name="volume" className="w-3.5 h-3.5" />
                  <span>{isImpactMuted ? 'Play Anthem' : 'Anthem On'}</span>
                </button>
              </div>

              {/* 16:9 CapCut-Style Impact Video Player */}
              <div className="relative rounded-2xl overflow-hidden bg-slate-100 border border-emerald-200/80 aspect-video shadow-2xs">
                <video
                  ref={impactVideoRef}
                  src="/videos/fix9ja-impact.mp4?v=stanza1-clear"
                  poster="/images/fixed-road.jpg"
                  autoPlay
                  loop
                  muted={isImpactMuted}
                  playsInline
                  controls
                  onTimeUpdate={(e) => {
                    const sec = e.currentTarget.currentTime;
                    if (sec < 4.2 && activeChapter !== 'intro') setActiveChapter('intro');
                    else if (sec >= 4.2 && sec < 9.8 && activeChapter !== 'step1') setActiveChapter('step1');
                    else if (sec >= 9.8 && sec < 15.2 && activeChapter !== 'step2') setActiveChapter('step2');
                    else if (sec >= 15.2 && sec < 21.2 && activeChapter !== 'beforeAfter') setActiveChapter('beforeAfter');
                    else if (sec >= 21.2 && activeChapter !== 'verified') setActiveChapter('verified');
                  }}
                  className="w-full h-full object-cover"
                />
              </div>

              {/* Interactive Chapter Jump Pills Matching Fix9ja App Theme */}
              <div className="flex items-center justify-between gap-1 pt-0.5 overflow-x-auto scrollbar-none [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
                {[
                  { id: 'intro', label: 'Fix9ja Intro', sec: 0.1 },
                  { id: 'step1', label: '1. Report', sec: 4.3 },
                  { id: 'step2', label: '2. Dispatch', sec: 9.9 },
                  { id: 'beforeAfter', label: 'Before & After', sec: 15.3 },
                  { id: 'verified', label: '3. Impact', sec: 21.3 }
                ].map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => handleJumpChapter(ch.id, ch.sec)}
                    className={`px-2.5 py-1 rounded-xl text-[10px] font-bold whitespace-nowrap transition-all cursor-pointer ${
                      activeChapter === ch.id
                        ? 'bg-[#008751] text-white shadow-2xs'
                        : 'bg-white hover:bg-emerald-50 text-slate-600 hover:text-[#008751] border border-slate-200/90'
                    }`}
                  >
                    {ch.label}
                  </button>
                ))}
              </div>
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
              {/* 1. Instagram/Facebook Stories Bar: Add Status, Live Room Circle & Clickable Civic Stories */}
              <StoriesBar
                currentUser={user}
                liveReports={LIVE_VIDEO_AND_REPLAY_ENABLED ? (liveAlerts.length > 0 ? liveAlerts : liveReports) : []}
                reports={reports}
                onOpenLiveModal={(rep) => {
                  if (LIVE_VIDEO_AND_REPLAY_ENABLED) setActiveLiveModalReport(rep);
                }}
                onDeleteReport={(id) => setReports((prev) => prev.filter((r) => r.id !== id))}
                externalViewerIndex={externalStoryIndex}
                onCloseExternalViewer={() => setExternalStoryIndex(null)}
                onStoriesUpdated={(_stories, groups) => setStoryGroups(groups)}
              />

              {/* 2. Social Post Composer Card (Facebook / Instagram Style with Vector SVGs) */}
              <div className="bg-white border border-slate-200/90 rounded-3xl p-5 shadow-2xs">
                <div className="flex items-center space-x-3.5">
                  <div className="w-10 h-10 rounded-full overflow-hidden bg-gradient-to-tr from-[#008751] to-emerald-500 text-white font-bold flex items-center justify-center text-sm shrink-0 ring-2 ring-[#008751]/20">
                    {user?.avatar ? (
                      <img src={user.avatar} alt={user.name || 'You'} className="w-full h-full object-cover" />
                    ) : user?.name ? (
                      <span>{user.name.charAt(0).toUpperCase()}</span>
                    ) : (
                      <Icon name="user" className="w-5 h-5 text-white" />
                    )}
                  </div>
                  <Link
                    href="/report/new"
                    className="flex-1 px-4 py-2.5 rounded-full bg-slate-100 hover:bg-slate-200/70 text-slate-500 text-sm font-medium transition-colors"
                  >
                    Share an infrastructure issue or update from your area...
                  </Link>
                </div>

                <div
                  className={`grid gap-2 mt-4 pt-3.5 border-t border-slate-100 ${
                    LIVE_VIDEO_AND_REPLAY_ENABLED ? (user ? 'grid-cols-4' : 'grid-cols-3') : 'grid-cols-2'
                  }`}
                >
                  <Link
                    href="/report/new?mode=photo"
                    className="flex items-center justify-center space-x-2 py-2 rounded-xl hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors"
                  >
                    <Icon name="camera" className="w-4 h-4 text-[#008751]" />
                    <span>Photo</span>
                  </Link>

                  {LIVE_VIDEO_AND_REPLAY_ENABLED && (
                    <Link
                      href="/report/new?mode=video"
                      className="flex items-center justify-center space-x-2 py-2 rounded-xl hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors"
                    >
                      <Icon name="video" className="w-4 h-4 text-blue-600" />
                      <span>5m Video</span>
                    </Link>
                  )}

                  <Link
                    href="/report/new?mode=voice"
                    className="flex items-center justify-center space-x-2 py-2 rounded-xl hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors"
                  >
                    <Icon name="mic" className="w-4 h-4 text-amber-600" />
                    <span>Voice / AI</span>
                  </Link>

                  {LIVE_VIDEO_AND_REPLAY_ENABLED && user && (
                    <Link
                      href="/report/new?live=1"
                      className="flex items-center justify-center space-x-2 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-xs font-semibold text-red-600 transition-colors"
                    >
                      <Icon name="radio" className="w-4 h-4 text-red-600" />
                      <span>Go Live</span>
                    </Link>
                  )}
                </div>
              </div>

              {/* 3. Unified Pan-Nigeria Civic Feed Control Hub */}
              <div className="bg-white/95 backdrop-blur-md border border-slate-200/90 rounded-3xl p-4 sm:p-5 shadow-[0_8px_30px_rgb(0,0,0,0.04)] space-y-3.5">
                {/* Search & State Selector Row */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
                  <div className="flex-1 flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200/90 focus-within:bg-white focus-within:border-[#008751] focus-within:ring-2 focus-within:ring-[#008751]/15 transition-all shadow-2xs">
                    <Icon name="search" className="w-4 h-4 text-[#008751] shrink-0" />
                    <input
                      type="text"
                      placeholder="Search state, city, LGA, area, or issue (e.g. Abuja, Lagos, Port Harcourt, Kano, Ikeja)..."
                      value={areaSearch}
                      onChange={(e) => setAreaSearch(e.target.value)}
                      className="w-full bg-transparent border-0 p-0 text-xs sm:text-[13px] font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-0"
                    />
                    {areaSearch && (
                      <button
                        type="button"
                        onClick={() => setAreaSearch('')}
                        className="shrink-0 text-slate-400 hover:text-slate-600 p-1 rounded-full hover:bg-slate-200/70 cursor-pointer transition-colors"
                        title="Clear search"
                      >
                        <Icon name="x" className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Pan-Nigeria 36 States + FCT Dropdown */}
                  <div className="relative shrink-0">
                    <select
                      value={selectedState}
                      onChange={(e) => {
                        setSelectedState(e.target.value);
                        if (e.target.value !== 'ALL') setAreaSearch('');
                      }}
                      className="w-full sm:w-auto px-3.5 py-2.5 rounded-2xl bg-emerald-50/90 border border-emerald-300/80 text-xs font-bold text-[#008751] focus:outline-none focus:ring-2 focus:ring-[#008751]/20 cursor-pointer shadow-2xs transition-all hover:bg-emerald-100/70"
                    >
                      <option value="ALL">All 36 States + FCT</option>
                      {NIGERIAN_STATES.map((st) => (
                        <option key={st} value={st}>
                          {st} {st.includes('Abuja') ? '' : 'State'}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Primary Category Filter Pills */}
                <div
                  className="flex items-center space-x-2 overflow-x-auto pb-1 scrollbar-none [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden select-none"
                  style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
                >
                  {STORY_CATEGORIES.map((cat) => {
                    const active = selectedCategory === cat.id;
                    const count =
                      cat.id === 'ALL'
                        ? reports.length
                        : reports.filter((r) => r.categoryId === cat.id || (r.categoryName && r.categoryName.toLowerCase().includes(cat.match))).length;

                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setSelectedCategory(cat.id)}
                        className={`flex items-center space-x-2 px-3.5 py-2 rounded-2xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all cursor-pointer ${
                          active
                            ? 'bg-gradient-to-r from-[#008751] to-emerald-600 text-white shadow-md shadow-emerald-600/20 ring-2 ring-[#008751]/25 scale-[1.02]'
                            : 'bg-slate-100/90 hover:bg-slate-200/80 text-slate-700'
                        }`}
                      >
                        <Icon name={cat.icon} className={`w-4 h-4 ${active ? 'text-white' : 'text-[#008751]'}`} />
                        <span>{cat.label}</span>
                        <span
                          className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                            active ? 'bg-white/25 text-white' : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Pan-Nigeria Regional Hubs Quick Chips */}
                <div
                  className="flex items-center space-x-1.5 overflow-x-auto pb-0.5 scrollbar-none [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden text-[11px] select-none"
                  style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
                >
                  <span className="text-slate-400 font-bold uppercase tracking-wider text-[10px] shrink-0 mr-1 flex items-center space-x-1">
                    <Icon name="pin" className="w-3 h-3 text-[#008751]" />
                    <span>Hubs:</span>
                  </span>
                  {REGIONAL_HUBS.map((hub) => {
                    const isSelected =
                      hub.id === 'ALL'
                        ? selectedState === 'ALL' && !areaSearch
                        : selectedState.toLowerCase().includes(hub.id.toLowerCase()) ||
                          areaSearch.toLowerCase().includes(hub.id.toLowerCase());
                    return (
                      <button
                        key={hub.id}
                        type="button"
                        onClick={() => {
                          if (hub.id === 'ALL') {
                            setSelectedState('ALL');
                            setAreaSearch('');
                          } else {
                            setSelectedState(hub.id);
                            setAreaSearch('');
                          }
                        }}
                        className={`inline-flex items-center space-x-1 px-3 py-1 rounded-full font-bold transition-all shrink-0 cursor-pointer ${
                          isSelected
                            ? 'bg-[#008751] text-white shadow-xs'
                            : 'bg-slate-100/90 hover:bg-slate-200/90 text-slate-600'
                        }`}
                      >
                        <Icon name={hub.icon} className="w-3 h-3" />
                        <span>{hub.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Civic Status Tabs & Advanced Sort Bar */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 pt-2 border-t border-slate-100">
                  {/* Status Filter Tabs */}
                  <div
                    className="flex items-center space-x-1.5 overflow-x-auto scrollbar-none [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
                    style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
                  >
                    {[
                      { id: 'ALL', label: 'All Status', dot: '', icon: false },
                      { id: 'WORKING', label: 'Work Underway', dot: 'bg-blue-500 animate-ping', icon: false },
                      { id: 'FIXED', label: 'Fixed & Verified', dot: 'bg-emerald-500', icon: true },
                      { id: 'WAITING', label: 'Awaiting Crew', dot: 'bg-amber-500', icon: false }
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setStatusFilter(tab.id)}
                        className={`inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                          statusFilter === tab.id
                            ? 'bg-slate-900 text-white shadow-xs'
                            : 'bg-slate-100/90 text-slate-600 hover:bg-slate-200/80'
                        }`}
                      >
                        {tab.dot && (
                          <span className="relative flex h-2 w-2">
                            <span className={`absolute inline-flex h-full w-full rounded-full ${tab.dot} opacity-75`} />
                            <span className={`relative inline-flex rounded-full h-2 w-2 ${tab.dot.replace(' animate-ping', '')}`} />
                          </span>
                        )}
                        {tab.icon && <Icon name="check" className="w-3.5 h-3.5 text-emerald-500" strokeWidth={2.5} />}
                        <span>{tab.label}</span>
                      </button>
                    ))}
                  </div>

                  {/* Advanced Civic Sorting Segmented Bar & Reset Button */}
                  <div className="flex items-center justify-between sm:justify-end space-x-2 shrink-0">
                    <div
                      className="flex items-center space-x-1 p-1 bg-slate-100/90 rounded-2xl overflow-x-auto text-xs font-bold scrollbar-none [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
                      style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
                    >
                      <button
                        type="button"
                        onClick={() => setSortBy('newest')}
                        className={`inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                          sortBy === 'newest'
                            ? 'bg-white text-slate-900 shadow-2xs font-bold'
                            : 'text-slate-500 hover:text-slate-900'
                        }`}
                      >
                        <Icon name="clock" className="w-3.5 h-3.5" />
                        <span>Latest</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSortBy('supported')}
                        className={`inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                          sortBy === 'supported'
                            ? 'bg-white text-slate-900 shadow-2xs font-bold'
                            : 'text-slate-500 hover:text-slate-900'
                        }`}
                      >
                        <Icon name="flame" className="w-3.5 h-3.5 text-amber-500" />
                        <span>Most Supported</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSortBy('urgent')}
                        className={`inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                          sortBy === 'urgent'
                            ? 'bg-white text-red-600 shadow-2xs font-bold'
                            : 'text-slate-500 hover:text-slate-900'
                        }`}
                      >
                        <Icon name="zap" className="w-3.5 h-3.5 text-red-500" />
                        <span>High Urgency</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSortBy('fixed')}
                        className={`inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                          sortBy === 'fixed'
                            ? 'bg-white text-[#008751] shadow-2xs font-bold'
                            : 'text-slate-500 hover:text-slate-900'
                        }`}
                      >
                        <Icon name="checkCircle" className="w-3.5 h-3.5 text-[#008751]" />
                        <span>Solved</span>
                      </button>
                    </div>

                    {(selectedCategory !== 'ALL' || statusFilter !== 'ALL' || selectedState !== 'ALL' || areaSearch.trim() !== '' || sortBy !== 'newest') && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCategory('ALL');
                          setStatusFilter('ALL');
                          setSelectedState('ALL');
                          setAreaSearch('');
                          setSortBy('newest');
                        }}
                        className="px-2.5 py-1.5 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 flex items-center space-x-1 transition-colors cursor-pointer shrink-0"
                        title="Reset all filters"
                      >
                        <Icon name="refresh" className="w-3.5 h-3.5" />
                        <span>Reset</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* 5. Social Feed Posts */}
              {loading && reports.length === 0 ? (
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
                  {filteredReports.map((report) => {
                    const matchedStoryIndex = findMatchingStoryGroupIndex(report.reporterId, report.reporterName);
                    return (
                      <SocialReportCard
                        key={report.id}
                        report={report}
                        hasActiveStory={matchedStoryIndex >= 0}
                        onViewStory={() => setExternalStoryIndex(matchedStoryIndex)}
                        onDelete={(id) =>
                          setReports((prev) => {
                            const next = prev.filter((r) => r.id !== id);
                            writeCachedFeedReports(next);
                            return next;
                          })
                        }
                      />
                    );
                  })}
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
                      <Icon name={LIVE_VIDEO_AND_REPLAY_ENABLED ? 'video' : 'camera'} className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-bold text-slate-900">
                        {LIVE_VIDEO_AND_REPLAY_ENABLED
                          ? '1. Capture Photo, 5-Min Video, or Live'
                          : '1. Capture Photo or Voice Note'}
                      </div>
                      <p className="text-slate-500 mt-0.5 leading-relaxed">
                        {LIVE_VIDEO_AND_REPLAY_ENABLED
                          ? 'Upload photos, up to a 5-minute video, record a voice note, or stream Live to alert field officers.'
                          : 'Upload clear photos or record a voice note with your location to alert municipal field officers.'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start space-x-3">
                    <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                      <Icon name="volume" className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-bold text-slate-900">2. Track Progress &amp; Public Transparency</div>
                      <p className="text-slate-500 mt-0.5 leading-relaxed">
                        Follow status updates, official local responses, and verified repair proofs across your community.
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
          onDelete={(deletedId) => {
            setReports((prev) => prev.filter((r) => r.id !== deletedId));
            setActiveLiveModalReport(null);
          }}
        />
      )}
    </Layout>
  );
}
