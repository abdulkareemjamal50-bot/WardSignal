import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Layout } from '../components/Layout';
import { Icon, IconName } from '../components/Icon';
import { RealCommunityMap } from '../components/RealCommunityMap';
import { api } from '../api/client';
import { getDistinctReportPhoto } from '../utils/reportImages';
import {
  AUTHORITY_DIRECTORY_RECORDS,
  GovernmentAuthority,
  INFRASTRUCTURE_CATEGORIES,
  InfrastructureCategoryId,
  VerificationStatus,
} from '../data/authorities';

function getVerificationMeta(status: VerificationStatus, isDemo: boolean) {
  if (isDemo && status === 'REVIEW_DUE') {
    return {
      label: 'Demo / Pilot Data • Review Due',
      shortLabel: 'Review Due',
      icon: 'clock' as IconName,
      badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
      description: 'Pilot directory record awaiting official verification and contact reconfirmation.',
    };
  }
  if (status === 'VERIFIED' && !isDemo) {
    return {
      label: 'Verified Authority',
      shortLabel: 'Verified',
      icon: 'badgeCheck' as IconName,
      badgeClass: 'bg-[#EAF4EE] text-[#147A52] border-[#147A52]/25',
      description: 'Contact information has been officially verified.',
    };
  }
  if (status === 'REVIEW_DUE') {
    return {
      label: 'Review Due',
      shortLabel: 'Review Due',
      icon: 'clock' as IconName,
      badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
      description: 'Information may need reconfirmation.',
    };
  }
  return {
    label: isDemo ? 'Demo / Pilot Data • Not Verified' : 'Not Verified',
    shortLabel: 'Not Verified',
    icon: 'circleAlert' as IconName,
    badgeClass: 'bg-slate-100 text-[#24352D] border-slate-300',
    description: 'Information has not been officially verified.',
  };
}

function getCategoryLabel(id: InfrastructureCategoryId): string {
  return INFRASTRUCTURE_CATEGORIES.find((c) => c.id === id)?.label || id;
}

function hasVerifiedContact(authority: GovernmentAuthority): boolean {
  return (
    authority.verificationStatus === 'VERIFIED' &&
    !authority.isDemo &&
    Boolean(authority.phone || authority.email || authority.website)
  );
}

export default function AuthorityDirectoryPage() {
  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedState, setSelectedState] = useState('ALL');
  const [selectedLga, setSelectedLga] = useState('ALL');
  const [selectedType, setSelectedType] = useState('ALL');
  const [selectedCategory, setSelectedCategory] = useState<'ALL' | InfrastructureCategoryId>('ALL');
  const [contactAvailability, setContactAvailability] = useState<'ALL' | 'AVAILABLE' | 'UNVERIFIED'>('ALL');
  const [verificationFilter, setVerificationFilter] = useState<'ALL' | VerificationStatus | 'DEMO'>('ALL');

  // Authority Detail Modal / Drawer State
  const [selectedAuthority, setSelectedAuthority] = useState<GovernmentAuthority | null>(null);

  const [directoryRecords, setDirectoryRecords] = useState<GovernmentAuthority[]>(AUTHORITY_DIRECTORY_RECORDS);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const saved = localStorage.getItem('fix9ja_authorities_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setDirectoryRecords(parsed);
        }
      }
    } catch {}
  }, []);

  // Live Reports State (for Related Reports & Jurisdiction Map — never fabricated)
  const [liveReports, setLiveReports] = useState<any[]>([]);
  const [selectedMapReport, setSelectedMapReport] = useState<any | null>(null);
  const [loadingReports, setLoadingReports] = useState(true);

  useEffect(() => {
    api.reports
      .list({ limit: 40 })
      .then((res) => {
        const items = res.items || [];
        setLiveReports(items);
        if (items.length > 0) {
          setSelectedMapReport(items[0]);
        }
      })
      .catch(() => {
        setLiveReports([]);
      })
      .finally(() => setLoadingReports(false));
  }, []);

  // Close modal on Escape key for keyboard accessibility
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedAuthority(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Derived filter options from structured data
  const stateOptions = useMemo(
    () => Array.from(new Set(directoryRecords.map((a) => a.state))).sort(),
    []
  );

  const lgaOptions = useMemo(() => {
    const base =
      selectedState === 'ALL'
        ? AUTHORITY_DIRECTORY_RECORDS
        : directoryRecords.filter((a) => a.state === selectedState);
    return Array.from(new Set(base.map((a) => a.lga))).sort();
  }, [selectedState]);

  const authorityTypeOptions = useMemo(
    () => Array.from(new Set(directoryRecords.map((a) => a.type))),
    []
  );

  // Reset LGA if state changes and current LGA is not in the new state
  useEffect(() => {
    if (selectedLga !== 'ALL' && !lgaOptions.includes(selectedLga)) {
      setSelectedLga('ALL');
    }
  }, [lgaOptions, selectedLga]);

  const filteredAuthorities = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return directoryRecords.filter((auth) => {
      if (q) {
        const haystack = [
          auth.name,
          auth.type,
          auth.state,
          auth.lga,
          auth.department,
          auth.jurisdiction,
          auth.address || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      if (selectedState !== 'ALL' && auth.state !== selectedState) return false;
      if (selectedLga !== 'ALL' && auth.lga !== selectedLga) return false;
      if (selectedType !== 'ALL' && auth.type !== selectedType) return false;
      if (selectedCategory !== 'ALL' && !auth.categories.includes(selectedCategory)) return false;

      const contactReady = hasVerifiedContact(auth);
      if (contactAvailability === 'AVAILABLE' && !contactReady) return false;
      if (contactAvailability === 'UNVERIFIED' && contactReady) return false;

      if (verificationFilter === 'DEMO' && !auth.isDemo) return false;
      if (
        verificationFilter !== 'ALL' &&
        verificationFilter !== 'DEMO' &&
        auth.verificationStatus !== verificationFilter
      ) {
        return false;
      }

      return true;
    });
  }, [
    searchQuery,
    selectedState,
    selectedLga,
    selectedType,
    selectedCategory,
    contactAvailability,
    verificationFilter,
  ]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (searchQuery.trim()) count++;
    if (selectedState !== 'ALL') count++;
    if (selectedLga !== 'ALL') count++;
    if (selectedType !== 'ALL') count++;
    if (selectedCategory !== 'ALL') count++;
    if (contactAvailability !== 'ALL') count++;
    if (verificationFilter !== 'ALL') count++;
    return count;
  }, [
    searchQuery,
    selectedState,
    selectedLga,
    selectedType,
    selectedCategory,
    contactAvailability,
    verificationFilter,
  ]);

  const clearAllFilters = () => {
    setSearchQuery('');
    setSelectedState('ALL');
    setSelectedLga('ALL');
    setSelectedType('ALL');
    setSelectedCategory('ALL');
    setContactAvailability('ALL');
    setVerificationFilter('ALL');
  };

  const activeCategoryMeta = useMemo(() => {
    if (selectedCategory === 'ALL') return null;
    return INFRASTRUCTURE_CATEGORIES.find((c) => c.id === selectedCategory) || null;
  }, [selectedCategory]);

  // Match live Fix9ja reports related to the selected authority
  const relatedReports = useMemo(() => {
    if (!selectedAuthority) return [];
    const stateToken = selectedAuthority.state.toLowerCase().replace('fct ', '');
    const lgaToken = selectedAuthority.lga.toLowerCase().split('(')[0].trim();
    return liveReports
      .filter((r) => {
        const area = `${r.publicArea || ''} ${r.title || ''}`.toLowerCase();
        return area.includes(stateToken) || (lgaToken && area.includes(lgaToken));
      })
      .slice(0, 3);
  }, [selectedAuthority, liveReports]);

  // Real state-level report counts from fetched API data
  const jurisdictionSummary = useMemo(() => {
    return stateOptions.map((st) => {
      const authoritiesCount = directoryRecords.filter((a) => a.state === st).length;
      const stLower = st.toLowerCase().replace('fct ', '');
      const matchingReports = liveReports.filter((r) =>
        `${r.publicArea || ''} ${r.title || ''}`.toLowerCase().includes(stLower)
      ).length;
      return { state: st, authoritiesCount, matchingReports };
    });
  }, [stateOptions, liveReports]);

  return (
    <Layout
      title="Public Works & LGA Directory | Fix9ja"
      description="Find public authorities responsible for infrastructure issues and learn how Fix9ja routes and tracks community reports."
    >
      <div className="bg-[#F6F8F7] text-[#24352D]">
        {/* A. PROFESSIONAL HERO */}
        <section className="bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              <div className="lg:col-span-7 space-y-5">
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md bg-[#EAF4EE] text-[#147A52] border border-[#147A52]/20 text-xs font-semibold">
                  <Icon name="landmark" className="w-4 h-4 shrink-0" />
                  <span>LGA &amp; Public Works Authority Directory</span>
                </div>

                <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold text-[#24352D] tracking-tight leading-[1.15]">
                  Find the Right Public Works Authority
                </h1>

                <p className="text-sm sm:text-base text-[#66736D] leading-relaxed max-w-2xl">
                  Identify the public authority responsible for infrastructure issues in your community and understand how Fix9ja can help route and track your report.
                </p>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                  <Link
                    href="/report/new"
                    className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-lg bg-[#147A52] hover:bg-[#0f6141] text-white text-sm font-semibold shadow-2xs transition-colors focus:outline-none focus:ring-2 focus:ring-[#147A52] focus:ring-offset-2"
                  >
                    <Icon name="fileText" className="w-4 h-4 shrink-0" />
                    <span>Submit an Infrastructure Report</span>
                  </Link>

                  <Link
                    href="/explore"
                    className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-lg bg-white hover:bg-[#EAF4EE] text-[#147A52] border border-[#147A52]/30 text-sm font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-[#147A52] focus:ring-offset-2"
                  >
                    <Icon name="mapPinned" className="w-4 h-4 shrink-0" />
                    <span>Explore Community Map</span>
                  </Link>
                </div>
              </div>

              {/* Civic Role Clarification Panel */}
              <div className="lg:col-span-5">
                <div className="bg-[#F6F8F7] border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-lg bg-[#EAF4EE] text-[#147A52] flex items-center justify-center shrink-0 border border-[#147A52]/15">
                      <Icon name="info" className="w-4 h-4" />
                    </div>
                    <div>
                      <h2 className="text-sm font-bold text-[#24352D]">
                        Find the public authority responsible for infrastructure issues in your area.
                      </h2>
                      <p className="text-xs text-[#66736D] mt-1 leading-relaxed">
                        Fix9ja is an independent civic reporting and tracking platform—not the government department itself. Physical repairs are carried out by the responsible public authority.
                      </p>
                    </div>
                  </div>

                  <div className="border-t border-slate-200 pt-3.5 space-y-2 text-xs text-[#24352D]">
                    <div className="flex items-center gap-2.5">
                      <span className="w-5 h-5 rounded-full bg-[#EAF4EE] text-[#147A52] font-bold text-[11px] flex items-center justify-center shrink-0">
                        1
                      </span>
                      <span>Citizen submits infrastructure report to Fix9ja</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <span className="w-5 h-5 rounded-full bg-[#EAF4EE] text-[#147A52] font-bold text-[11px] flex items-center justify-center shrink-0">
                        2
                      </span>
                      <span>Fix9ja reviews, categorizes, and identifies the authority</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <span className="w-5 h-5 rounded-full bg-[#EAF4EE] text-[#147A52] font-bold text-[11px] flex items-center justify-center shrink-0">
                        3
                      </span>
                      <span>Responsible authority handles physical repairs while Fix9ja tracks status</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* B. SMART AUTHORITY SEARCH */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-6 relative z-10">
          <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#EAF4EE] text-[#147A52] flex items-center justify-center shrink-0">
                  <Icon name="search" className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#24352D]">Find an Authority</h2>
                  <p className="text-xs text-[#66736D]">
                    Filter by state, LGA, authority type, infrastructure sector, or verification status.
                  </p>
                </div>
              </div>

              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg bg-[#EAF4EE] hover:bg-[#dceee3] text-[#147A52] text-xs font-semibold transition-colors self-start sm:self-auto"
                >
                  <Icon name="refresh" className="w-3.5 h-3.5" />
                  <span>Clear Filters ({activeFilterCount})</span>
                </button>
              )}
            </div>

            {/* Search Input */}
            <div className="relative">
              <label htmlFor="authority-search" className="sr-only">
                Search LGA, state, authority or department
              </label>
              <Icon
                name="search"
                className="w-4 h-4 text-[#66736D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              />
              <input
                id="authority-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search LGA, state, authority or department..."
                className="w-full min-h-[44px] pl-10 pr-4 py-2.5 text-sm text-[#24352D] bg-[#F6F8F7] border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#147A52] focus:bg-white transition-colors"
              />
            </div>

            {/* 6 Advanced Filters */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
              {/* State */}
              <div>
                <label
                  htmlFor="filter-state"
                  className="flex items-center gap-1.5 text-[11px] font-semibold text-[#66736D] mb-1"
                >
                  <Icon name="map-pin" className="w-3.5 h-3.5 text-[#147A52]" />
                  <span>State</span>
                </label>
                <div className="relative">
                  <select
                    id="filter-state"
                    value={selectedState}
                    onChange={(e) => setSelectedState(e.target.value)}
                    className="w-full min-h-[44px] pl-3 pr-8 py-2 text-xs font-medium text-[#24352D] bg-white border border-slate-300 rounded-lg appearance-none focus:outline-none focus:ring-2 focus:ring-[#147A52]"
                  >
                    <option value="ALL">All States</option>
                    {stateOptions.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                  <Icon
                    name="chevronDown"
                    className="w-4 h-4 text-[#66736D] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  />
                </div>
              </div>

              {/* LGA */}
              <div>
                <label
                  htmlFor="filter-lga"
                  className="flex items-center gap-1.5 text-[11px] font-semibold text-[#66736D] mb-1"
                >
                  <Icon name="landmark" className="w-3.5 h-3.5 text-[#147A52]" />
                  <span>Local Government Area</span>
                </label>
                <div className="relative">
                  <select
                    id="filter-lga"
                    value={selectedLga}
                    onChange={(e) => setSelectedLga(e.target.value)}
                    className="w-full min-h-[44px] pl-3 pr-8 py-2 text-xs font-medium text-[#24352D] bg-white border border-slate-300 rounded-lg appearance-none focus:outline-none focus:ring-2 focus:ring-[#147A52]"
                  >
                    <option value="ALL">All LGAs</option>
                    {lgaOptions.map((lga) => (
                      <option key={lga} value={lga}>
                        {lga}
                      </option>
                    ))}
                  </select>
                  <Icon
                    name="chevronDown"
                    className="w-4 h-4 text-[#66736D] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  />
                </div>
              </div>

              {/* Authority Type */}
              <div>
                <label
                  htmlFor="filter-type"
                  className="flex items-center gap-1.5 text-[11px] font-semibold text-[#66736D] mb-1"
                >
                  <Icon name="building2" className="w-3.5 h-3.5 text-[#147A52]" />
                  <span>Authority Type</span>
                </label>
                <div className="relative">
                  <select
                    id="filter-type"
                    value={selectedType}
                    onChange={(e) => setSelectedType(e.target.value)}
                    className="w-full min-h-[44px] pl-3 pr-8 py-2 text-xs font-medium text-[#24352D] bg-white border border-slate-300 rounded-lg appearance-none focus:outline-none focus:ring-2 focus:ring-[#147A52]"
                  >
                    <option value="ALL">All Authority Types</option>
                    {authorityTypeOptions.map((tp) => (
                      <option key={tp} value={tp}>
                        {tp}
                      </option>
                    ))}
                  </select>
                  <Icon
                    name="chevronDown"
                    className="w-4 h-4 text-[#66736D] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  />
                </div>
              </div>

              {/* Infrastructure Category */}
              <div>
                <label
                  htmlFor="filter-category"
                  className="flex items-center gap-1.5 text-[11px] font-semibold text-[#66736D] mb-1"
                >
                  <Icon name="route" className="w-3.5 h-3.5 text-[#147A52]" />
                  <span>Infrastructure Category</span>
                </label>
                <div className="relative">
                  <select
                    id="filter-category"
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value as any)}
                    className="w-full min-h-[44px] pl-3 pr-8 py-2 text-xs font-medium text-[#24352D] bg-white border border-slate-300 rounded-lg appearance-none focus:outline-none focus:ring-2 focus:ring-[#147A52]"
                  >
                    <option value="ALL">All Categories</option>
                    {INFRASTRUCTURE_CATEGORIES.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.label}
                      </option>
                    ))}
                  </select>
                  <Icon
                    name="chevronDown"
                    className="w-4 h-4 text-[#66736D] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  />
                </div>
              </div>

              {/* Contact Availability */}
              <div>
                <label
                  htmlFor="filter-contact"
                  className="flex items-center gap-1.5 text-[11px] font-semibold text-[#66736D] mb-1"
                >
                  <Icon name="phone" className="w-3.5 h-3.5 text-[#147A52]" />
                  <span>Contact Availability</span>
                </label>
                <div className="relative">
                  <select
                    id="filter-contact"
                    value={contactAvailability}
                    onChange={(e) => setContactAvailability(e.target.value as any)}
                    className="w-full min-h-[44px] pl-3 pr-8 py-2 text-xs font-medium text-[#24352D] bg-white border border-slate-300 rounded-lg appearance-none focus:outline-none focus:ring-2 focus:ring-[#147A52]"
                  >
                    <option value="ALL">Any Contact Status</option>
                    <option value="AVAILABLE">Verified Contact Available</option>
                    <option value="UNVERIFIED">Contact Not Yet Verified</option>
                  </select>
                  <Icon
                    name="chevronDown"
                    className="w-4 h-4 text-[#66736D] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  />
                </div>
              </div>

              {/* Verification Status */}
              <div>
                <label
                  htmlFor="filter-verification"
                  className="flex items-center gap-1.5 text-[11px] font-semibold text-[#66736D] mb-1"
                >
                  <Icon name="shieldCheck" className="w-3.5 h-3.5 text-[#147A52]" />
                  <span>Verification Status</span>
                </label>
                <div className="relative">
                  <select
                    id="filter-verification"
                    value={verificationFilter}
                    onChange={(e) => setVerificationFilter(e.target.value as any)}
                    className="w-full min-h-[44px] pl-3 pr-8 py-2 text-xs font-medium text-[#24352D] bg-white border border-slate-300 rounded-lg appearance-none focus:outline-none focus:ring-2 focus:ring-[#147A52]"
                  >
                    <option value="ALL">All Statuses</option>
                    <option value="VERIFIED">Verified</option>
                    <option value="REVIEW_DUE">Review Due</option>
                    <option value="NOT_VERIFIED">Not Verified</option>
                    <option value="DEMO">Demo / Pilot Data</option>
                  </select>
                  <Icon
                    name="chevronDown"
                    className="w-4 h-4 text-[#66736D] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* C. INFRASTRUCTURE CATEGORY ROUTING */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#24352D] tracking-tight">
                Who handles infrastructure issues?
              </h2>
              <p className="text-xs sm:text-sm text-[#66736D] mt-1 max-w-2xl">
                Responsibility can vary by location and infrastructure type. Fix9ja helps identify and route reports to the appropriate authority.
              </p>
            </div>
            {selectedCategory !== 'ALL' && (
              <button
                type="button"
                onClick={() => setSelectedCategory('ALL')}
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-[#24352D] hover:bg-slate-50 self-start md:self-auto"
              >
                <Icon name="x" className="w-3.5 h-3.5" />
                <span>Show All Categories</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
            {INFRASTRUCTURE_CATEGORIES.map((cat) => {
              const isSelected = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() =>
                    setSelectedCategory(isSelected ? 'ALL' : cat.id)
                  }
                  aria-pressed={isSelected}
                  className={`text-left p-4 rounded-xl border transition-colors min-h-[96px] flex flex-col justify-between gap-3 focus:outline-none focus:ring-2 focus:ring-[#147A52] ${
                    isSelected
                      ? 'bg-[#EAF4EE] border-[#147A52] shadow-xs'
                      : 'bg-white border-slate-200 hover:border-[#147A52]/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                        isSelected
                          ? 'bg-[#147A52] text-white'
                          : 'bg-[#EAF4EE] text-[#147A52]'
                      }`}
                    >
                      <Icon name={cat.icon} className="w-4 h-4" />
                    </div>
                    <Icon
                      name="chevronRight"
                      className={`w-4 h-4 shrink-0 ${
                        isSelected ? 'text-[#147A52]' : 'text-slate-400'
                      }`}
                    />
                  </div>
                  <div>
                    <div className="text-xs sm:text-sm font-bold text-[#24352D]">
                      {cat.label}
                    </div>
                    <div className="text-[11px] text-[#66736D] mt-0.5 line-clamp-1">
                      {cat.typicalAuthorityTypes[0]}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Dynamic Category Routing Guidance */}
          {activeCategoryMeta && (
            <div className="bg-white border border-[#147A52]/30 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1.5 max-w-3xl">
                <div className="flex items-center gap-2 text-xs font-bold text-[#147A52]">
                  <Icon name={activeCategoryMeta.icon} className="w-4 h-4" />
                  <span>Routing Guidance: {activeCategoryMeta.label}</span>
                </div>
                <p className="text-xs sm:text-sm text-[#24352D] leading-relaxed">
                  {activeCategoryMeta.summary}
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="text-[11px] font-semibold text-[#66736D]">
                    Typical Authority Types:
                  </span>
                  {activeCategoryMeta.typicalAuthorityTypes.map((tp) => (
                    <span
                      key={tp}
                      className="px-2.5 py-1 rounded-md bg-[#EAF4EE] text-[#147A52] text-[11px] font-semibold border border-[#147A52]/15"
                    >
                      {tp}
                    </span>
                  ))}
                </div>
              </div>
              <Link
                href="/report/new"
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-lg bg-[#147A52] hover:bg-[#0f6141] text-white text-xs font-semibold shrink-0 transition-colors"
              >
                <span>Report {activeCategoryMeta.label}</span>
                <Icon name="arrowRight" className="w-4 h-4" />
              </Link>
            </div>
          )}
        </section>

        {/* D. AUTHORITY DIRECTORY */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#24352D] tracking-tight">
                Public Works &amp; Civic Authority Directory
              </h2>
              <p className="text-xs sm:text-sm text-[#66736D] mt-1">
                Browse participating and identified public authorities. Contact information is shown only when available and appropriately verified.
              </p>
            </div>
            <div className="text-xs font-semibold text-[#66736D] shrink-0">
              Showing <span className="text-[#24352D] font-bold">{filteredAuthorities.length}</span> of{' '}
              <span className="text-[#24352D] font-bold">{directoryRecords.length}</span> entries
            </div>
          </div>

          {filteredAuthorities.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
              <div className="w-12 h-12 rounded-xl bg-[#EAF4EE] text-[#147A52] flex items-center justify-center mx-auto">
                <Icon name="filter" className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-[#24352D]">
                No matching authorities found.
              </h3>
              <p className="text-xs sm:text-sm text-[#66736D] max-w-md mx-auto">
                Try adjusting your search or filters. You can also submit a report directly and Fix9ja will help identify the responsible authority.
              </p>
              <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-lg bg-[#147A52] hover:bg-[#0f6141] text-white text-xs font-semibold transition-colors"
                >
                  <Icon name="refresh" className="w-4 h-4" />
                  <span>Clear Filters</span>
                </button>
                <Link
                  href="/report/new"
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-lg bg-white hover:bg-[#EAF4EE] text-[#147A52] border border-[#147A52]/30 text-xs font-semibold transition-colors"
                >
                  <span>Submit Through Fix9ja</span>
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredAuthorities.map((auth) => {
                const verMeta = getVerificationMeta(auth.verificationStatus, auth.isDemo);
                const contactReady = hasVerifiedContact(auth);

                return (
                  <article
                    key={auth.id}
                    className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs flex flex-col justify-between gap-4 hover:border-[#147A52]/40 transition-colors"
                  >
                    <div className="space-y-3.5">
                      {/* Top Row: Icon + Verification / Demo Badge */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="w-10 h-10 rounded-lg bg-[#EAF4EE] text-[#147A52] border border-[#147A52]/15 flex items-center justify-center shrink-0">
                          <Icon name="building2" className="w-5 h-5" />
                        </div>

                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          {auth.isDemo && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-[#24352D] border border-slate-300 text-[10px] font-bold uppercase tracking-wide">
                              Demo / Pilot Data
                            </span>
                          )}
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-semibold ${verMeta.badgeClass}`}
                          >
                            <Icon name={verMeta.icon} className="w-3.5 h-3.5 shrink-0" />
                            <span>{verMeta.shortLabel}</span>
                          </span>
                        </div>
                      </div>

                      {/* Authority Title & Location */}
                      <div>
                        <h3 className="text-sm sm:text-base font-bold text-[#24352D] leading-snug">
                          {auth.name}
                        </h3>
                        <p className="text-xs font-medium text-[#147A52] mt-1">
                          {auth.state} &bull; {auth.lga}
                        </p>
                        <p className="text-[11px] text-[#66736D] mt-0.5">
                          {auth.type}
                        </p>
                      </div>

                      {/* Infrastructure Responsibilities */}
                      <div className="pt-2 border-t border-slate-100">
                        <div className="text-[11px] font-semibold text-[#66736D] mb-1.5">
                          Infrastructure Scope
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {auth.categories.map((catId) => (
                            <span
                              key={catId}
                              className="px-2 py-0.5 rounded-md bg-[#F6F8F7] border border-slate-200 text-[#24352D] text-[11px] font-medium"
                            >
                              {getCategoryLabel(catId)}
                            </span>
                          ))}
                        </div>
                      </div>

                      {/* Contact & Address */}
                      <div className="space-y-1.5 text-xs pt-2 border-t border-slate-100">
                        <div className="flex items-start gap-2 text-[#66736D]">
                          <Icon name="map-pin" className="w-3.5 h-3.5 text-[#147A52] mt-0.5 shrink-0" />
                          <span>{auth.address || 'Location details pending verification'}</span>
                        </div>
                        <div className="flex items-start gap-2 text-[#66736D]">
                          <Icon name="phone" className="w-3.5 h-3.5 text-[#147A52] mt-0.5 shrink-0" />
                          <span>
                            {contactReady
                              ? auth.phone || auth.email || auth.website
                              : 'Official contact details not yet verified.'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedAuthority(auth)}
                      className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-[#EAF4EE] hover:bg-[#147A52] text-[#147A52] hover:text-white border border-[#147A52]/25 text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors focus:outline-none focus:ring-2 focus:ring-[#147A52]"
                    >
                      <span>View Authority</span>
                      <Icon name="chevronRight" className="w-4 h-4" />
                    </button>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* F. REPORT ROUTING EXPLANATION */}
        <section className="bg-white border-y border-slate-200 py-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="max-w-2xl">
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#24352D] tracking-tight">
                How Fix9ja Routes Reports
              </h2>
              <p className="text-xs sm:text-sm text-[#66736D] mt-1">
                Fix9ja structures citizen reports and helps route them toward the appropriate authority while keeping progress transparent.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-5">
              {[
                {
                  num: '01',
                  title: 'Report',
                  desc: 'Citizen submits infrastructure issue.',
                  icon: 'fileText' as IconName,
                },
                {
                  num: '02',
                  title: 'Review',
                  desc: 'Fix9ja reviews and categorizes the report.',
                  icon: 'search' as IconName,
                },
                {
                  num: '03',
                  title: 'Route',
                  desc: 'The responsible authority is identified and the issue can be escalated or assigned.',
                  icon: 'route' as IconName,
                },
                {
                  num: '04',
                  title: 'Track',
                  desc: 'Fix9ja records updates and keeps the report history visible.',
                  icon: 'checkCircle' as IconName,
                },
              ].map((step, idx) => (
                <div
                  key={step.num}
                  className="relative bg-[#F6F8F7] border border-slate-200 rounded-xl p-5 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#147A52] text-white font-bold text-xs">
                      {step.num}
                    </span>
                    <Icon name={step.icon} className="w-4 h-4 text-[#147A52]" />
                  </div>
                  {idx < 3 && (
                    <div
                      className="hidden md:block absolute top-9 -right-5 w-5 h-0.5 bg-[#147A52]/30"
                      aria-hidden="true"
                    />
                  )}
                  <div>
                    <h3 className="text-sm font-bold text-[#24352D]">{step.title}</h3>
                    <p className="text-xs text-[#66736D] mt-1 leading-relaxed">{step.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* G. CONTACT / ESCALATION SYSTEM */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6">
          <div className="max-w-3xl">
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#24352D] tracking-tight">
              How Authority Contact Works
            </h2>
            <p className="text-xs sm:text-sm text-[#66736D] mt-1.5 leading-relaxed">
              Fix9ja does not replace government reporting channels. When verified authority information is available, it can help residents find the appropriate public works contact. Where no verified contact is available, residents can submit the issue through Fix9ja for review and routing.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2.5">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#EAF4EE] text-[#147A52] border border-[#147A52]/20 text-xs font-semibold">
                <Icon name="badgeCheck" className="w-4 h-4" />
                <span>Verified</span>
              </span>
              <h3 className="text-sm font-bold text-[#24352D]">Verified Contact</h3>
              <p className="text-xs text-[#66736D] leading-relaxed">
                Official contact information has been verified. External phone, email, or portal actions are enabled on the authority card.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2.5">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 text-[#24352D] border border-slate-300 text-xs font-semibold">
                <Icon name="circleAlert" className="w-4 h-4" />
                <span>Not Verified</span>
              </span>
              <h3 className="text-sm font-bold text-[#24352D]">Contact Not Verified</h3>
              <p className="text-xs text-[#66736D] leading-relaxed">
                Official contact information is not currently verified. Fix9ja never displays unverified or placeholder government phone numbers.
              </p>
            </div>

            <div className="bg-white border border-[#147A52]/30 rounded-xl p-5 space-y-2.5">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#147A52] text-white text-xs font-semibold">
                <Icon name="send" className="w-4 h-4" />
                <span>Route Through Fix9ja</span>
              </span>
              <h3 className="text-sm font-bold text-[#24352D]">Fix9ja Routing</h3>
              <p className="text-xs text-[#66736D] leading-relaxed">
                Submit the issue to Fix9ja so the appropriate authority can be identified and tracked through our staff workflow.
              </p>
            </div>
          </div>
        </section>

        {/* H. MAP / JURISDICTION SECTION */}
        <section className="bg-white border-t border-slate-200 py-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <h2 className="text-xl sm:text-2xl font-extrabold text-[#24352D] tracking-tight">
                  Explore Authorities by Location
                </h2>
                <p className="text-xs sm:text-sm text-[#66736D] mt-1">
                  Inspect LGA jurisdictions and live community reports mapped across Nigeria.
                </p>
              </div>
              <Link
                href="/explore"
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-lg bg-[#147A52] hover:bg-[#0f6141] text-white text-xs font-semibold shrink-0 transition-colors"
              >
                <Icon name="navigation" className="w-4 h-4" />
                <span>Open Community Map</span>
              </Link>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-8">
                <RealCommunityMap
                  reports={liveReports}
                  selectedReport={selectedMapReport}
                  onSelectReport={(rep) => setSelectedMapReport(rep)}
                  getCategoryPhoto={(name?: string) => getDistinctReportPhoto(name, name)}
                />
              </div>

              <div className="lg:col-span-4 bg-[#F6F8F7] border border-slate-200 rounded-xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Icon name="layers" className="w-4 h-4 text-[#147A52]" />
                    <h3 className="text-sm font-bold text-[#24352D]">
                      Jurisdiction Coverage
                    </h3>
                  </div>
                  <span className="text-[11px] font-semibold text-[#66736D]">
                    {loadingReports ? 'Loading...' : `${liveReports.length} Live Reports`}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {jurisdictionSummary.map((row) => (
                    <button
                      key={row.state}
                      type="button"
                      onClick={() => {
                        setSelectedState(row.state);
                        window.scrollTo({ top: 360, behavior: 'smooth' });
                      }}
                      className="w-full text-left p-3 rounded-lg bg-white border border-slate-200 hover:border-[#147A52]/40 transition-colors flex items-center justify-between gap-2 min-h-[44px]"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#24352D] truncate">
                          {row.state}
                        </div>
                        <div className="text-[11px] text-[#66736D]">
                          {row.authoritiesCount} directory {row.authoritiesCount === 1 ? 'entry' : 'entries'} (Pilot)
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-md bg-[#EAF4EE] text-[#147A52] text-[11px] font-semibold shrink-0">
                        {row.matchingReports} reports
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* E. AUTHORITY DETAIL DRAWER / MODAL */}
      {selectedAuthority && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="authority-modal-title"
          onClick={() => setSelectedAuthority(null)}
        >
          <div
            className="bg-white w-full sm:max-w-2xl max-h-[90vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-slate-200 shadow-xl p-5 sm:p-7 space-y-6"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-xl bg-[#EAF4EE] text-[#147A52] flex items-center justify-center shrink-0">
                  <Icon name="building2" className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    {selectedAuthority.isDemo && (
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-[#24352D] border border-slate-300 text-[10px] font-bold uppercase">
                        Demo / Pilot Data
                      </span>
                    )}
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-semibold ${
                        getVerificationMeta(
                          selectedAuthority.verificationStatus,
                          selectedAuthority.isDemo
                        ).badgeClass
                      }`}
                    >
                      <Icon
                        name={
                          getVerificationMeta(
                            selectedAuthority.verificationStatus,
                            selectedAuthority.isDemo
                          ).icon
                        }
                        className="w-3.5 h-3.5"
                      />
                      <span>
                        {
                          getVerificationMeta(
                            selectedAuthority.verificationStatus,
                            selectedAuthority.isDemo
                          ).shortLabel
                        }
                      </span>
                    </span>
                  </div>
                  <h2
                    id="authority-modal-title"
                    className="text-lg font-extrabold text-[#24352D] leading-snug"
                  >
                    {selectedAuthority.name}
                  </h2>
                  <p className="text-xs text-[#66736D] mt-0.5">
                    {selectedAuthority.type} &bull; {selectedAuthority.department}
                  </p>
                </div>
              </div>

              <button
                type="button"
                aria-label="Close authority details"
                onClick={() => setSelectedAuthority(null)}
                className="min-w-[44px] min-h-[44px] rounded-lg bg-slate-100 hover:bg-slate-200 text-[#24352D] flex items-center justify-center shrink-0 transition-colors"
              >
                <Icon name="x" className="w-4 h-4" />
              </button>
            </div>

            {/* Jurisdiction & Responsibilities */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-3.5 rounded-xl bg-[#F6F8F7] border border-slate-200 space-y-1">
                <div className="font-semibold text-[#66736D]">Jurisdiction</div>
                <div className="font-bold text-[#24352D]">
                  {selectedAuthority.state} — {selectedAuthority.lga}
                </div>
                <div className="text-[#66736D]">{selectedAuthority.jurisdiction}</div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#F6F8F7] border border-slate-200 space-y-1">
                <div className="font-semibold text-[#66736D]">Verification &amp; Last Checked</div>
                <div className="font-bold text-[#24352D]">
                  {
                    getVerificationMeta(
                      selectedAuthority.verificationStatus,
                      selectedAuthority.isDemo
                    ).label
                  }
                </div>
                <div className="text-[#66736D]">
                  Last verified:{' '}
                  {selectedAuthority.verifiedAt
                    ? new Date(selectedAuthority.verifiedAt).toLocaleDateString()
                    : 'Not yet verified'}
                </div>
              </div>
            </div>

            {/* Infrastructure Responsibilities */}
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#66736D]">
                Infrastructure Responsibilities
              </h3>
              <div className="flex flex-wrap gap-2">
                {selectedAuthority.categories.map((catId) => (
                  <span
                    key={catId}
                    className="px-3 py-1.5 rounded-lg bg-[#EAF4EE] text-[#147A52] border border-[#147A52]/20 text-xs font-semibold"
                  >
                    {getCategoryLabel(catId)}
                  </span>
                ))}
              </div>
            </div>

            {/* Contact Information & Reporting Channels */}
            <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-3 text-xs">
              <h3 className="font-bold text-[#24352D] text-sm">
                Official Contact &amp; Reporting Channels
              </h3>

              <div className="space-y-2 text-[#66736D]">
                <div className="flex items-start gap-2">
                  <Icon name="map-pin" className="w-4 h-4 text-[#147A52] shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-[#24352D]">Address:</strong>{' '}
                    {selectedAuthority.address || 'Address not yet verified'}
                  </span>
                </div>
                <div className="flex items-start gap-2">
                  <Icon name="route" className="w-4 h-4 text-[#147A52] shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-[#24352D]">Reporting Channels:</strong>{' '}
                    {selectedAuthority.reportingChannels.join(', ')}
                  </span>
                </div>
              </div>

              {hasVerifiedContact(selectedAuthority) ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2">
                  {selectedAuthority.phone && (
                    <a
                      href={`tel:${selectedAuthority.phone}`}
                      className="inline-flex items-center justify-center gap-2 min-h-[44px] px-3 py-2 rounded-lg bg-[#147A52] text-white font-semibold"
                    >
                      <Icon name="phone" className="w-4 h-4" />
                      <span>{selectedAuthority.phone}</span>
                    </a>
                  )}
                  {selectedAuthority.email && (
                    <a
                      href={`mailto:${selectedAuthority.email}`}
                      className="inline-flex items-center justify-center gap-2 min-h-[44px] px-3 py-2 rounded-lg bg-[#EAF4EE] text-[#147A52] font-semibold"
                    >
                      <Icon name="mail" className="w-4 h-4" />
                      <span>Email Authority</span>
                    </a>
                  )}
                  {selectedAuthority.website && (
                    <a
                      href={selectedAuthority.website}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center justify-center gap-2 min-h-[44px] px-3 py-2 rounded-lg border border-slate-300 text-[#24352D] font-semibold"
                    >
                      <Icon name="external" className="w-4 h-4" />
                      <span>Official Website</span>
                    </a>
                  )}
                </div>
              ) : (
                <div className="p-3.5 rounded-lg bg-[#F6F8F7] border border-slate-200 space-y-2.5">
                  <div className="flex items-start gap-2 text-[#24352D]">
                    <Icon name="circleAlert" className="w-4 h-4 text-[#147A52] shrink-0 mt-0.5" />
                    <div>
                      <div className="font-bold">Contact information unavailable</div>
                      <p className="text-[#66736D] mt-0.5 leading-relaxed">
                        Official contact information is not currently verified. You can still submit the issue through Fix9ja and our staff workflow can route it appropriately.
                      </p>
                    </div>
                  </div>
                  <Link
                    href="/report/new"
                    className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-lg bg-[#147A52] hover:bg-[#0f6141] text-white font-semibold transition-colors"
                  >
                    <span>Submit Through Fix9ja</span>
                    <Icon name="arrowRight" className="w-4 h-4" />
                  </Link>
                </div>
              )}
            </div>

            {/* Related Fix9ja Reports */}
            <div className="space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#66736D]">
                Related Fix9ja Reports ({relatedReports.length})
              </h3>
              {relatedReports.length === 0 ? (
                <p className="text-xs text-[#66736D] bg-[#F6F8F7] p-3.5 rounded-xl border border-slate-200">
                  No recent community reports matched this authority&apos;s area yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {relatedReports.map((rep) => (
                    <Link
                      key={rep.id}
                      href={`/report/${rep.id}`}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#F6F8F7] hover:bg-[#EAF4EE] border border-slate-200 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#24352D] truncate">
                          {rep.title}
                        </div>
                        <div className="text-[11px] text-[#66736D] truncate">
                          {rep.publicArea || selectedAuthority.state} &bull; {rep.status}
                        </div>
                      </div>
                      <Icon name="chevronRight" className="w-4 h-4 text-[#147A52] shrink-0" />
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {/* Modal Footer Actions */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-3 border-t border-slate-200">
              <Link
                href="/explore"
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-lg bg-white hover:bg-slate-50 text-[#24352D] border border-slate-300 text-xs font-semibold transition-colors"
              >
                <Icon name="map" className="w-4 h-4 text-[#147A52]" />
                <span>View Community Reports</span>
              </Link>

              {hasVerifiedContact(selectedAuthority) ? (
                <a
                  href={
                    selectedAuthority.phone
                      ? `tel:${selectedAuthority.phone}`
                      : selectedAuthority.email
                      ? `mailto:${selectedAuthority.email}`
                      : selectedAuthority.website || '#'
                  }
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-lg bg-[#EAF4EE] hover:bg-[#dceee3] text-[#147A52] border border-[#147A52]/25 text-xs font-semibold transition-colors"
                >
                  <Icon name="phone" className="w-4 h-4" />
                  <span>Contact Authority</span>
                </a>
              ) : (
                <button
                  type="button"
                  disabled
                  title="Official contact information is not currently verified"
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-lg bg-slate-100 text-slate-400 border border-slate-200 text-xs font-semibold cursor-not-allowed"
                >
                  <Icon name="circleAlert" className="w-4 h-4" />
                  <span>Contact Authority (Not Verified)</span>
                </button>
              )}

              <Link
                href="/report/new"
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-lg bg-[#147A52] hover:bg-[#0f6141] text-white text-xs font-semibold transition-colors"
              >
                <Icon name="fileText" className="w-4 h-4" />
                <span>Report an Issue</span>
              </Link>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
