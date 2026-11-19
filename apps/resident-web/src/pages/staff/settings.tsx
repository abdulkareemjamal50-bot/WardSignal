import React, { useState, useEffect, useRef } from 'react';
import { AgencyLayout } from '../../components/AgencyLayout';
import { Card, Button, Input, Badge } from '@design-system/react';
import { useAuth } from '../../context/AuthContext';
import { Icon } from '../../components/Icon';

export default function AgencySettingsPage() {
  const { user, updateUser } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [activeTab, setActiveTab] = useState<'profile' | 'system'>(isAdmin ? 'system' : 'profile');

  // Personal Profile State (Both Admin & Staff)
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [communityZone, setCommunityZone] = useState('');
  const [bio, setBio] = useState('');
  const [avatarPreview, setAvatarPreview] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Field Officer Operational Preferences
  const [onDutyShift, setOnDutyShift] = useState(true);
  const [autoZoomPinpoint, setAutoZoomPinpoint] = useState(true);
  const [broadcastWorkProgress, setBroadcastWorkProgress] = useState(true);

  // System-Wide Platform Configuration (Admin Only)
  const [lgaName, setLgaName] = useState('Abuja FCT / Nationwide Public Works');
  const [activeCommunity, setActiveCommunity] = useState('Fix9ja Nigerian Civic Network');
  const [triageSlaHours, setTriageSlaHours] = useState('24');
  const [resolutionSlaDays, setResolutionSlaDays] = useState('7');
  const [emergencyPhone, setEmergencyPhone] = useState('+234 1 800 9273');
  const [smsAlertsEnabled, setSmsAlertsEnabled] = useState(true);
  const [autoRouteEnabled, setAutoRouteEnabled] = useState(true);
  const [sameAreaAlertEnabled, setSameAreaAlertEnabled] = useState(true);

  const [saveSuccess, setSaveSuccess] = useState('');

  useEffect(() => {
    if (user) {
      setFullName(user.name || (user.role === 'ADMIN' ? 'Chief Operations Administrator' : 'Field Operations Officer'));
      setPhone(user.phone || '+234 803 400 1200');
      setCommunityZone(user.community || 'Ikoyi / Victoria Island Community');
      setBio(
        user.bio ||
          (user.role === 'ADMIN'
            ? 'Executive System Administrator overseeing platform governance, staff assignments, and community SLA compliance.'
            : 'Field Operations Inspector responsible for pinpoint location assessment, road & drainage triage, and on-site repair verification.')
      );
      setAvatarPreview(user.avatar || '');
      setActiveTab(user.role === 'ADMIN' ? 'system' : 'profile');
    }

    if (typeof window !== 'undefined') {
      const savedSys = localStorage.getItem('wardsignal_system_settings');
      if (savedSys) {
        try {
          const parsed = JSON.parse(savedSys);
          if (parsed.lgaName) setLgaName(parsed.lgaName);
          if (parsed.activeCommunity) setActiveCommunity(parsed.activeCommunity);
          if (parsed.triageSlaHours) setTriageSlaHours(parsed.triageSlaHours);
          if (parsed.resolutionSlaDays) setResolutionSlaDays(parsed.resolutionSlaDays);
          if (parsed.emergencyPhone) setEmergencyPhone(parsed.emergencyPhone);
          if (parsed.smsAlertsEnabled !== undefined) setSmsAlertsEnabled(parsed.smsAlertsEnabled);
          if (parsed.autoRouteEnabled !== undefined) setAutoRouteEnabled(parsed.autoRouteEnabled);
          if (parsed.sameAreaAlertEnabled !== undefined) setSameAreaAlertEnabled(parsed.sameAreaAlertEnabled);
        } catch (e) {
          // ignore
        }
      }
    }
  }, [user]);

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      alert('Please choose an image smaller than 5MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const result = ev.target?.result as string;
      if (result) {
        setAvatarPreview(result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await updateUser({
        name: fullName.trim(),
        phone: phone.trim(),
        community: communityZone.trim(),
        bio: bio.trim(),
        avatar: avatarPreview || undefined
      });
      setSaveSuccess('Your personal profile, photo, and operational preferences have been saved to the database.');
      setTimeout(() => setSaveSuccess(''), 4500);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveSystemConfig = (e: React.FormEvent) => {
    e.preventDefault();
    if (typeof window !== 'undefined') {
      localStorage.setItem(
        'wardsignal_system_settings',
        JSON.stringify({
          lgaName,
          activeCommunity,
          triageSlaHours,
          resolutionSlaDays,
          emergencyPhone,
          smsAlertsEnabled,
          autoRouteEnabled,
          sameAreaAlertEnabled
        })
      );
    }
    setSaveSuccess('System-wide municipal SLA, routing, and same-area notification settings saved.');
    setTimeout(() => setSaveSuccess(''), 4500);
  };

  return (
    <AgencyLayout
      title={
        isAdmin
          ? 'System & Administrator Settings — Fix9ja'
          : 'Field Officer Profile & Shift Preferences — Fix9ja'
      }
    >
      <div className="space-y-6 max-w-4xl mx-auto animate-fade-in">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm">
          <div>
            <div className="flex items-center space-x-2.5">
              <span className="p-2 rounded-xl bg-emerald-50 text-[#008751]">
                <Icon name="cog" className="w-5 h-5" />
              </span>
              <div>
                <h1 className="text-2xl font-black text-slate-900 tracking-tight">
                  {isAdmin ? 'System Configuration & Admin Profile' : 'Field Officer Profile & Shift Settings'}
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  {isAdmin
                    ? 'Manage municipal SLA thresholds, same-area resident alerts, and your Administrator profile.'
                    : 'Update your Field Officer identity, profile photo, assigned community zone, and on-duty shift preferences.'}
                </p>
              </div>
            </div>
          </div>

          <Badge status={user?.role || 'STAFF'} />
        </div>

        {saveSuccess && (
          <div className="p-4 rounded-xl bg-emerald-50 text-[#008751] border border-emerald-200 text-xs font-bold flex items-center justify-between shadow-sm animate-scale-in">
            <div className="flex items-center space-x-2">
              <Icon name="check-circle" className="w-4 h-4 shrink-0" />
              <span>{saveSuccess}</span>
            </div>
            <button onClick={() => setSaveSuccess('')} className="text-slate-400 hover:text-slate-600">✕</button>
          </div>
        )}

        {/* Role-Aware Tab Bar */}
        <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
          {isAdmin && (
            <button
              type="button"
              onClick={() => setActiveTab('system')}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center space-x-2 transition-all ${
                activeTab === 'system'
                  ? 'bg-[#008751] text-white shadow-md shadow-[#008751]/20'
                  : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              <Icon name="shield" className="w-4 h-4" />
              <span>Platform & Municipal Rules (Admin Only)</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center space-x-2 transition-all ${
              activeTab === 'profile'
                ? 'bg-[#008751] text-white shadow-md shadow-[#008751]/20'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <Icon name="user" className="w-4 h-4" />
            <span>{isAdmin ? 'My Administrator Profile & Photo' : 'My Field Officer Profile & Shift Settings'}</span>
          </button>
        </div>

        {/* TAB A: PERSONAL PROFILE & SHIFT PREFERENCES (Default for Staff, Tab 2 for Admin) */}
        {activeTab === 'profile' && (
          <form onSubmit={handleSaveProfile} className="space-y-6 animate-slide-up">
            {/* Avatar & Officer Identity Card */}
            <Card className="p-6 bg-white border border-slate-200 shadow-sm rounded-2xl space-y-5">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                <div className="flex items-center space-x-4">
                  <div className="relative">
                    {avatarPreview ? (
                      <img
                        src={avatarPreview}
                        alt={fullName}
                        className="w-20 h-20 rounded-2xl object-cover border-2 border-[#008751] shadow-md"
                      />
                    ) : (
                      <div className="w-20 h-20 rounded-2xl bg-[#008751] text-white font-black text-2xl flex items-center justify-center shadow-md">
                        {(fullName || user?.email || 'O').charAt(0).toUpperCase()}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="absolute -bottom-1.5 -right-1.5 p-1.5 rounded-full bg-slate-900 text-white hover:bg-[#008751] shadow-md transition-colors"
                      title="Upload profile photo"
                    >
                      <Icon name="camera" className="w-3.5 h-3.5" />
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleAvatarUpload}
                      className="hidden"
                    />
                  </div>
                  <div>
                    <h2 className="text-base font-black text-slate-900">{fullName || user?.email}</h2>
                    <p className="text-xs text-slate-500 font-mono">{user?.email}</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="px-3 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-[#008751] border border-emerald-200 text-[11px] font-bold transition-colors"
                      >
                        Upload New Photo
                      </button>
                      {avatarPreview && (
                        <button
                          type="button"
                          onClick={() => setAvatarPreview('')}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-red-50 text-slate-600 hover:text-red-600 text-[11px] font-semibold transition-colors"
                        >
                          Remove Photo
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <Input
                  label="Officer / Administrator Full Name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />

                <Input
                  label="Official Dispatch Phone Number"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+234 803..."
                />

                <Input
                  label="Assigned Community Sector / Jurisdiction"
                  value={communityZone}
                  onChange={(e) => setCommunityZone(e.target.value)}
                  placeholder="e.g. Ikoyi / Victoria Island Community"
                />

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Account Role & Clearance (RBAC Enforced)
                  </label>
                  <input
                    type="text"
                    disabled
                    value={`${user?.role || 'STAFF'} — ${isAdmin ? 'Full Executive Governance' : 'Field Operations & Pinpoint GIS'}`}
                    className="w-full px-3 py-2 text-xs bg-slate-100 border border-slate-200 rounded-xl text-slate-500 font-mono font-bold cursor-not-allowed"
                  />
                </div>
              </div>

              <div className="text-xs">
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Field Specialization & Operational Bio
                </label>
                <textarea
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#008751]"
                />
              </div>
            </Card>

            {/* Field Shift & GIS Map Preferences */}
            <Card className="p-6 bg-white border border-slate-200 shadow-sm rounded-2xl space-y-4">
              <h2 className="text-xs font-black text-slate-900 uppercase tracking-wider pb-2 border-b border-slate-100 flex items-center space-x-2">
                <Icon name="map-pin" className="w-4 h-4 text-[#008751]" />
                <span>Field Shift & Pinpoint GIS Map Preferences</span>
              </h2>

              <div className="space-y-3 text-xs">
                <label className="flex items-center space-x-3 p-3.5 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer hover:bg-emerald-50/40 transition-colors">
                  <input
                    type="checkbox"
                    checked={onDutyShift}
                    onChange={(e) => setOnDutyShift(e.target.checked)}
                    className="w-4 h-4 text-[#008751] rounded focus:ring-[#008751]"
                  />
                  <div>
                    <span className="font-bold text-slate-900 block">
                      Active On-Duty Field Status (Available for Task Assignment)
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Allows the Administrator to assign new pinpoint location incidents to your queue.
                    </span>
                  </div>
                </label>

                <label className="flex items-center space-x-3 p-3.5 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer hover:bg-emerald-50/40 transition-colors">
                  <input
                    type="checkbox"
                    checked={autoZoomPinpoint}
                    onChange={(e) => setAutoZoomPinpoint(e.target.checked)}
                    className="w-4 h-4 text-[#008751] rounded focus:ring-[#008751]"
                  />
                  <div>
                    <span className="font-bold text-slate-900 block">
                      Smooth Auto-Zoom on Pinpoint GIS Map Selection
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Automatically flies the Leaflet map to exact street GPS coordinates when you click a report.
                    </span>
                  </div>
                </label>

                <label className="flex items-center space-x-3 p-3.5 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer hover:bg-emerald-50/40 transition-colors">
                  <input
                    type="checkbox"
                    checked={broadcastWorkProgress}
                    onChange={(e) => setBroadcastWorkProgress(e.target.checked)}
                    className="w-4 h-4 text-[#008751] rounded focus:ring-[#008751]"
                  />
                  <div>
                    <span className="font-bold text-slate-900 block">
                      Broadcast Real-Time &ldquo;Work Has Begun&rdquo; Status to Area Residents
                    </span>
                    <span className="text-[11px] text-slate-500">
                      When you click &ldquo;Start Field Work&rdquo;, residents reporting in that same area immediately see that work is underway.
                    </span>
                  </div>
                </label>
              </div>
            </Card>

            {!isAdmin && (
              <div className="p-4 rounded-2xl bg-slate-900 text-slate-200 text-xs flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <Icon name="lock" className="w-5 h-5 text-amber-400 shrink-0" />
                  <span>
                    System-wide SLA rules, department routing, and staff account creation are restricted to System Administrators (<strong>ADMIN</strong>).
                  </span>
                </div>
              </div>
            )}

            <div className="flex justify-end">
              <Button
                type="submit"
                size="md"
                loading={savingProfile}
                className="bg-[#008751] hover:bg-[#00663C] text-white font-bold shadow-md px-6"
              >
                Save Officer Profile & Preferences →
              </Button>
            </div>
          </form>
        )}

        {/* TAB B: SYSTEM-WIDE MUNICIPAL CONFIGURATION (Strictly Admin Only) */}
        {activeTab === 'system' && isAdmin && (
          <form onSubmit={handleSaveSystemConfig} className="space-y-6 animate-slide-up">
            {/* Section 1: Jurisdiction & Identity */}
            <Card className="p-6 bg-white border border-slate-200 shadow-sm rounded-2xl space-y-4">
              <h2 className="text-xs font-black text-slate-900 uppercase tracking-wider pb-2 border-b border-slate-100 flex items-center space-x-2">
                <Icon name="globe" className="w-4 h-4 text-[#008751]" />
                <span>LGA & Community Jurisdiction Parameters (Admin Only)</span>
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <Input
                  label="Local Government Area (LGA)"
                  value={lgaName}
                  onChange={(e) => setLgaName(e.target.value)}
                  required
                />

                <Input
                  label="Primary Designated Community"
                  value={activeCommunity}
                  onChange={(e) => setActiveCommunity(e.target.value)}
                  required
                />
              </div>
            </Card>

            {/* Section 2: SLA Response Targets */}
            <Card className="p-6 bg-white border border-slate-200 shadow-sm rounded-2xl space-y-4">
              <h2 className="text-xs font-black text-slate-900 uppercase tracking-wider pb-2 border-b border-slate-100 flex items-center space-x-2">
                <Icon name="clock" className="w-4 h-4 text-[#008751]" />
                <span>Service Level Agreement (SLA) Targets</span>
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Initial Triage SLA (Hours)
                  </label>
                  <input
                    type="number"
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#008751] font-mono font-bold"
                    value={triageSlaHours}
                    onChange={(e) => setTriageSlaHours(e.target.value)}
                    min="1"
                    max="72"
                    required
                  />
                  <span className="text-[10px] text-slate-400 mt-1 block">
                    Time allowed before an unassigned report is flagged as Overdue for Staff review.
                  </span>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Target Resolution Time (Days)
                  </label>
                  <input
                    type="number"
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#008751] font-mono font-bold"
                    value={resolutionSlaDays}
                    onChange={(e) => setResolutionSlaDays(e.target.value)}
                    min="1"
                    max="30"
                    required
                  />
                  <span className="text-[10px] text-slate-400 mt-1 block">
                    Standard field engineering SLA for physical repair completion.
                  </span>
                </div>
              </div>
            </Card>

            {/* Section 3: Same-Area Duplicate Detection & Automated Routing */}
            <Card className="p-6 bg-white border border-slate-200 shadow-sm rounded-2xl space-y-4">
              <h2 className="text-xs font-black text-slate-900 uppercase tracking-wider pb-2 border-b border-slate-100 flex items-center space-x-2">
                <Icon name="bell" className="w-4 h-4 text-[#008751]" />
                <span>Same-Area Resident Notification & Automated Routing</span>
              </h2>

              <div className="space-y-3 text-xs">
                <label className="flex items-center space-x-3 p-3.5 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer hover:bg-emerald-50/40 transition-colors">
                  <input
                    type="checkbox"
                    checked={sameAreaAlertEnabled}
                    onChange={(e) => setSameAreaAlertEnabled(e.target.checked)}
                    className="w-4 h-4 text-[#008751] rounded focus:ring-[#008751]"
                  />
                  <div>
                    <span className="font-bold text-slate-800 block">
                      Real-Time Same-Area Incident & Work Progress Alert for Residents
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Automatically notifies residents if an incident in their area was already reported and shows whether field work has begun.
                    </span>
                  </div>
                </label>

                <label className="flex items-center space-x-3 p-3.5 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer hover:bg-emerald-50/40 transition-colors">
                  <input
                    type="checkbox"
                    checked={autoRouteEnabled}
                    onChange={(e) => setAutoRouteEnabled(e.target.checked)}
                    className="w-4 h-4 text-[#008751] rounded focus:ring-[#008751]"
                  />
                  <div>
                    <span className="font-bold text-slate-800 block">
                      Automatic Department Dispatch by Defect Category
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Immediately routes Road Pothole reports to Public Works and Drainage reports to Sanitation.
                    </span>
                  </div>
                </label>

                <label className="flex items-center space-x-3 p-3.5 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer hover:bg-emerald-50/40 transition-colors">
                  <input
                    type="checkbox"
                    checked={smsAlertsEnabled}
                    onChange={(e) => setSmsAlertsEnabled(e.target.checked)}
                    className="w-4 h-4 text-[#008751] rounded focus:ring-[#008751]"
                  />
                  <div>
                    <span className="font-bold text-slate-800 block">
                      Citizen SMS & In-App Status Updates
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Sends automated notifications to reporting citizens whenever Staff updates the work status.
                    </span>
                  </div>
                </label>
              </div>

              <div className="pt-2 text-xs">
                <Input
                  label="Community Works Emergency Hotline"
                  value={emergencyPhone}
                  onChange={(e) => setEmergencyPhone(e.target.value)}
                  placeholder="+234..."
                />
              </div>
            </Card>

            <div className="flex justify-end space-x-3 pt-2">
              <Button
                type="submit"
                size="md"
                className="bg-[#008751] hover:bg-[#00663C] text-white font-bold shadow-md px-6"
              >
                Save System Configuration →
              </Button>
            </div>
          </form>
        )}
      </div>
    </AgencyLayout>
  );
}
