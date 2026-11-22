import React, { useState, useEffect, useRef } from 'react';
import { AgencyLayout } from '../../components/AgencyLayout';
import { Card, Button, Input, Badge } from '@design-system/react';
import { useAuth } from '../../context/AuthContext';
import { Icon } from '../../components/Icon';
import {
  AUTHORITY_DIRECTORY_RECORDS,
  GovernmentAuthority,
  VerificationStatus,
} from '../../data/authorities';

const STORAGE_SETTINGS_KEY = 'fix9ja_platform_settings_v1';
const STORAGE_AUTHORITIES_KEY = 'fix9ja_authorities_v1';

export default function PlatformSettingsPage() {
  const { user, updateUser } = useAuth();
  const isAdmin = user ? ['ADMIN', 'SUPERADMIN'].includes(user.role) : false;
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [activeTab, setActiveTab] = useState<'platform' | 'authorities' | 'profile'>(
    isAdmin ? 'platform' : 'profile'
  );

  // A. Platform Information
  const [platformName, setPlatformName] = useState('Fix9ja');
  const [platformDescription, setPlatformDescription] = useState(
    'Community civic infrastructure reporting and public progress tracking platform.'
  );
  const [supportContact, setSupportContact] = useState('support@fix9ja.org');
  const [defaultArea, setDefaultArea] = useState('Nigeria (36 States & FCT)');

  // B. Report Workflow & D. Internal Demonstration Targets
  const [defaultPriority, setDefaultPriority] = useState('MEDIUM');
  const [residentNotifications, setResidentNotifications] = useState(true);
  const [staffNotifications, setStaffNotifications] = useState(true);
  const [demoReviewHours, setDemoReviewHours] = useState('24');
  const [demoResolutionDays, setDemoResolutionDays] = useState('7');

  // E. Connected Authority Directory (Admin)
  const [authorities, setAuthorities] = useState<GovernmentAuthority[]>(AUTHORITY_DIRECTORY_RECORDS);
  const [editingAuthId, setEditingAuthId] = useState<string | null>(null);
  const [authPhone, setAuthPhone] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authStatus, setAuthStatus] = useState<VerificationStatus>('NOT_VERIFIED');

  // F. Personal Profile & Photo
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [communityZone, setCommunityZone] = useState('');
  const [bio, setBio] = useState('');
  const [avatarPreview, setAvatarPreview] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [saveSuccess, setSaveSuccess] = useState('');

  useEffect(() => {
    if (user) {
      setFullName(user.name || (isAdmin ? 'Platform Administrator' : 'Staff Member'));
      setPhone(user.phone || '');
      setCommunityZone(user.community || 'Nigeria');
      setBio(
        user.bio ||
          (isAdmin
            ? 'Platform Administrator overseeing reports, staff assignments, and community updates.'
            : 'Staff member reviewing resident reports, assigning work, and posting status updates.')
      );
      setAvatarPreview(user.avatar || '');
      setActiveTab(isAdmin ? 'platform' : 'profile');
    }

    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(STORAGE_SETTINGS_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed.platformName) setPlatformName(parsed.platformName);
          if (parsed.platformDescription) setPlatformDescription(parsed.platformDescription);
          if (parsed.supportContact) setSupportContact(parsed.supportContact);
          if (parsed.defaultArea) setDefaultArea(parsed.defaultArea);
          if (parsed.defaultPriority) setDefaultPriority(parsed.defaultPriority);
          if (parsed.residentNotifications !== undefined)
            setResidentNotifications(parsed.residentNotifications);
          if (parsed.staffNotifications !== undefined)
            setStaffNotifications(parsed.staffNotifications);
          if (parsed.demoReviewHours) setDemoReviewHours(parsed.demoReviewHours);
          if (parsed.demoResolutionDays) setDemoResolutionDays(parsed.demoResolutionDays);
        }

        const savedAuth = localStorage.getItem(STORAGE_AUTHORITIES_KEY);
        if (savedAuth) {
          const parsedAuth = JSON.parse(savedAuth);
          if (Array.isArray(parsedAuth) && parsedAuth.length > 0 && parsedAuth.every((x: any) => x && x.id && x.name)) {
            setAuthorities(parsedAuth);
          }
        }
      } catch {
        // ignore storage parse errors
      }
    }
  }, [user, isAdmin]);

  const showToast = (msg: string) => {
    setSaveSuccess(msg);
    setTimeout(() => setSaveSuccess(''), 4500);
  };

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
      if (result) setAvatarPreview(result);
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
        avatar: avatarPreview || undefined,
      });
      showToast('Your profile and photo have been saved across the platform.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSavePlatformSettings = (e: React.FormEvent) => {
    e.preventDefault();
    if (typeof window !== 'undefined') {
      localStorage.setItem(
        STORAGE_SETTINGS_KEY,
        JSON.stringify({
          platformName,
          platformDescription,
          supportContact,
          defaultArea,
          defaultPriority,
          residentNotifications,
          staffNotifications,
          demoReviewHours,
          demoResolutionDays,
        })
      );
    }
    showToast('Platform settings saved successfully.');
  };

  const handleStartEditAuthority = (auth: GovernmentAuthority) => {
    setEditingAuthId(auth.id);
    setAuthPhone(auth.phone || '');
    setAuthEmail(auth.email || '');
    setAuthStatus(auth.verificationStatus);
  };

  const handleSaveAuthority = (id: string) => {
    const updated = authorities.map((a) => {
      if (a.id !== id) return a;
      const isNowVerified = authStatus === 'VERIFIED' && (authPhone.trim() || authEmail.trim());
      return {
        ...a,
        phone: authPhone.trim() || null,
        email: authEmail.trim() || null,
        verificationStatus: authStatus,
        isDemo: !isNowVerified,
        verifiedAt: isNowVerified ? new Date().toISOString() : null,
      };
    });
    setAuthorities(updated);
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_AUTHORITIES_KEY, JSON.stringify(updated));
    }
    setEditingAuthId(null);
    showToast('Authority directory entry updated and synced with Contact & LGAs.');
  };

  return (
    <AgencyLayout title="Platform Settings — Fix9ja">
      <div className="space-y-6 max-w-5xl mx-auto p-4 sm:p-6 lg:p-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-[#EAF4EE] text-[#147A52] flex items-center justify-center shrink-0">
              <Icon name="cog" className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-[#24352D] tracking-tight">
                Platform Settings
              </h1>
              <p className="text-xs text-[#66736D] mt-0.5">
                {isAdmin
                  ? 'Manage platform details, report workflow, connected LGA directory, and your profile.'
                  : 'Update your staff name, profile photo, and contact details.'}
              </p>
            </div>
          </div>

          <Badge status={user?.role || 'STAFF'} />
        </div>

        {saveSuccess && (
          <div className="p-4 rounded-xl bg-[#EAF4EE] text-[#147A52] border border-[#147A52]/25 text-xs font-bold flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Icon name="checkCircle" className="w-4 h-4 shrink-0" />
              <span>{saveSuccess}</span>
            </div>
            <button onClick={() => setSaveSuccess('')} className="text-[#147A52] font-bold px-2">
              ✕
            </button>
          </div>
        )}

        {/* Simple Tab Bar */}
        <div className="flex flex-wrap gap-2 bg-white p-1.5 rounded-2xl border border-slate-200">
          {isAdmin && (
            <>
              <button
                type="button"
                onClick={() => setActiveTab('platform')}
                className={`h-10 px-4 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-colors ${
                  activeTab === 'platform'
                    ? 'bg-[#147A52] text-white'
                    : 'text-[#24352D] hover:bg-[#EAF4EE]'
                }`}
              >
                <Icon name="cog" className="w-4 h-4" />
                <span>Platform &amp; Workflow</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('authorities')}
                className={`h-10 px-4 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-colors ${
                  activeTab === 'authorities'
                    ? 'bg-[#147A52] text-white'
                    : 'text-[#24352D] hover:bg-[#EAF4EE]'
                }`}
              >
                <Icon name="landmark" className="w-4 h-4" />
                <span>Contact &amp; LGA Directory</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`h-10 px-4 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-colors ${
              activeTab === 'profile'
                ? 'bg-[#147A52] text-white'
                : 'text-[#24352D] hover:bg-[#EAF4EE]'
            }`}
          >
            <Icon name="user" className="w-4 h-4" />
            <span>My Profile &amp; Photo</span>
          </button>
        </div>

        {/* TAB 1: PLATFORM & WORKFLOW (Admin Only) */}
        {activeTab === 'platform' && isAdmin && (
          <form onSubmit={handleSavePlatformSettings} className="space-y-6">
            {/* A. Platform Information */}
            <Card className="p-6 bg-white border border-slate-200 rounded-2xl space-y-4">
              <h2 className="text-sm font-bold text-[#24352D] border-b border-slate-100 pb-2">
                A. Platform Information
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <Input
                  label="Platform Name"
                  value={platformName}
                  onChange={(e) => setPlatformName(e.target.value)}
                  required
                />
                <Input
                  label="Support Contact Email"
                  value={supportContact}
                  onChange={(e) => setSupportContact(e.target.value)}
                  required
                />
                <Input
                  label="Default Operating Area"
                  value={defaultArea}
                  onChange={(e) => setDefaultArea(e.target.value)}
                />
                <Input
                  label="Platform Description"
                  value={platformDescription}
                  onChange={(e) => setPlatformDescription(e.target.value)}
                />
              </div>
            </Card>

            {/* B. Report Workflow */}
            <Card className="p-6 bg-white border border-slate-200 rounded-2xl space-y-4">
              <h2 className="text-sm font-bold text-[#24352D] border-b border-slate-100 pb-2">
                B. Report Workflow
              </h2>
              <div className="space-y-3 text-xs">
                <div>
                  <div className="text-[11px] font-bold text-slate-700 mb-1.5">
                    Available Report Statuses
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      'Submitted',
                      'Under Review',
                      'Needs Information',
                      'Acknowledged',
                      'Assigned',
                      'In Progress',
                      'Resolved',
                      'Closed',
                      'Rejected',
                      'Reopened',
                    ].map((st) => (
                      <span
                        key={st}
                        className="px-2.5 py-1 rounded-lg bg-[#EAF4EE] text-[#147A52] border border-[#147A52]/20 font-semibold"
                      >
                        {st}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="max-w-xs">
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Default Report Priority
                  </label>
                  <select
                    value={defaultPriority}
                    onChange={(e) => setDefaultPriority(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl font-semibold"
                  >
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                    <option value="CRITICAL">Critical</option>
                  </select>
                </div>
              </div>
            </Card>

            {/* C. Notifications */}
            <Card className="p-6 bg-white border border-slate-200 rounded-2xl space-y-3 text-xs">
              <h2 className="text-sm font-bold text-[#24352D] border-b border-slate-100 pb-2">
                C. Notifications
              </h2>
              <label className="flex items-center space-x-3 p-3 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={residentNotifications}
                  onChange={(e) => setResidentNotifications(e.target.checked)}
                  className="w-4 h-4 text-[#147A52] rounded"
                />
                <div>
                  <span className="font-bold text-[#24352D] block">
                    Resident Status Notifications
                  </span>
                  <span className="text-[11px] text-[#66736D]">
                    Notify residents when staff review, assign, or resolve their report.
                  </span>
                </div>
              </label>

              <label className="flex items-center space-x-3 p-3 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={staffNotifications}
                  onChange={(e) => setStaffNotifications(e.target.checked)}
                  className="w-4 h-4 text-[#147A52] rounded"
                />
                <div>
                  <span className="font-bold text-[#24352D] block">Staff Notifications</span>
                  <span className="text-[11px] text-[#66736D]">
                    Notify staff when new reports arrive, work is assigned, or a resident reopens a report.
                  </span>
                </div>
              </label>
            </Card>

            {/* D. Internal Demonstration Targets */}
            <Card className="p-6 bg-white border border-slate-200 rounded-2xl space-y-4">
              <div>
                <h2 className="text-sm font-bold text-[#24352D]">
                  D. Internal Demonstration Targets
                </h2>
                <p className="text-[11px] text-[#66736D] mt-0.5">
                  Internal demonstration targets for staff workflow only — these are not official government SLAs or guaranteed repair times.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Target First Review Time (Hours)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="168"
                    value={demoReviewHours}
                    onChange={(e) => setDemoReviewHours(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Target Follow-Up Window (Days)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="60"
                    value={demoResolutionDays}
                    onChange={(e) => setDemoResolutionDays(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl font-bold"
                  />
                </div>
              </div>
            </Card>

            <div className="flex justify-end">
              <Button
                type="submit"
                size="md"
                className="bg-[#147A52] hover:bg-[#0f6141] text-white font-bold px-6"
              >
                Save Platform Settings →
              </Button>
            </div>
          </form>
        )}

        {/* TAB 2: CONNECTED CONTACT & LGA DIRECTORY (Admin Only) */}
        {activeTab === 'authorities' && isAdmin && (
          <Card className="p-6 bg-white border border-slate-200 rounded-2xl space-y-4">
            <div className="border-b border-slate-100 pb-3">
              <h2 className="text-sm font-bold text-[#24352D]">
                Connected Contact &amp; LGA Authority Directory ({authorities.length})
              </h2>
              <p className="text-xs text-[#66736D] mt-0.5">
                Update verified contact details for public works authorities. Changes sync directly with the public Contact &amp; LGAs directory page.
              </p>
            </div>

            <div className="space-y-3">
              {authorities.map((auth) => {
                const isEditing = editingAuthId === auth.id;
                return (
                  <div
                    key={auth.id}
                    className="p-4 rounded-xl border border-slate-200 bg-[#F6F8F7] space-y-3 text-xs"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <div className="font-bold text-[#24352D]">{auth.name}</div>
                        <div className="text-[11px] text-[#66736D]">
                          {auth.state} &bull; {auth.lga} &bull; {auth.type}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-1 rounded-md bg-white border border-slate-300 text-[11px] font-semibold text-[#24352D]">
                          {auth.isDemo ? 'Demo / Pilot Data' : 'Verified'} ({auth.verificationStatus})
                        </span>
                        {!isEditing && (
                          <button
                            type="button"
                            onClick={() => handleStartEditAuthority(auth)}
                            className="h-8 px-3 rounded-lg bg-[#147A52] text-white font-bold text-[11px]"
                          >
                            Edit Contact
                          </button>
                        )}
                      </div>
                    </div>

                    {isEditing && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-200">
                        <Input
                          label="Verified Phone (Optional)"
                          placeholder="Leave blank if unverified"
                          value={authPhone}
                          onChange={(e) => setAuthPhone(e.target.value)}
                        />
                        <Input
                          label="Verified Email (Optional)"
                          placeholder="Leave blank if unverified"
                          value={authEmail}
                          onChange={(e) => setAuthEmail(e.target.value)}
                        />
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            Verification Status
                          </label>
                          <select
                            value={authStatus}
                            onChange={(e) => setAuthStatus(e.target.value as VerificationStatus)}
                            className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl font-semibold"
                          >
                            <option value="NOT_VERIFIED">Not Verified</option>
                            <option value="REVIEW_DUE">Review Due</option>
                            <option value="VERIFIED">Verified</option>
                          </select>
                        </div>
                        <div className="sm:col-span-3 flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingAuthId(null)}
                            className="h-8 px-3 rounded-lg bg-white border border-slate-300 text-[#24352D] font-bold"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveAuthority(auth.id)}
                            className="h-8 px-4 rounded-lg bg-[#147A52] text-white font-bold"
                          >
                            Save Entry
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </Card>
        )}

        {/* TAB 3: PERSONAL PROFILE & PHOTO */}
        {activeTab === 'profile' && (
          <form onSubmit={handleSaveProfile} className="space-y-6">
            <Card className="p-6 bg-white border border-slate-200 rounded-2xl space-y-5">
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 pb-4 border-b border-slate-100">
                <div className="relative">
                  {avatarPreview ? (
                    <img
                      src={avatarPreview}
                      alt={fullName}
                      className="w-20 h-20 rounded-2xl object-cover border-2 border-[#147A52]"
                    />
                  ) : (
                    <div className="w-20 h-20 rounded-2xl bg-[#147A52] text-white font-black text-2xl flex items-center justify-center">
                      {(fullName || user?.email || 'S').charAt(0).toUpperCase()}
                    </div>
                  )}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarUpload}
                    className="hidden"
                  />
                </div>
                <div>
                  <h2 className="text-base font-extrabold text-[#24352D]">
                    {fullName || user?.email}
                  </h2>
                  <p className="text-xs text-[#66736D] font-mono">{user?.email}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-3 py-1.5 rounded-lg bg-[#EAF4EE] text-[#147A52] border border-[#147A52]/25 text-xs font-bold"
                    >
                      Upload Profile Photo
                    </button>
                    {avatarPreview && (
                      <button
                        type="button"
                        onClick={() => setAvatarPreview('')}
                        className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-600 text-xs font-semibold"
                      >
                        Remove Photo
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <Input
                  label="Full Name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
                <Input
                  label="Phone Number"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+234..."
                />
                <Input
                  label="Assigned Operating Area"
                  value={communityZone}
                  onChange={(e) => setCommunityZone(e.target.value)}
                />
                <Input label="Account Role" value={user?.role || 'STAFF'} disabled />
              </div>

              <div className="text-xs">
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Role Notes / Bio
                </label>
                <textarea
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#147A52]"
                />
              </div>

              <div className="flex justify-end">
                <Button
                  type="submit"
                  size="md"
                  loading={savingProfile}
                  className="bg-[#147A52] hover:bg-[#0f6141] text-white font-bold px-6"
                >
                  Save Profile &amp; Photo →
                </Button>
              </div>
            </Card>
          </form>
        )}
      </div>
    </AgencyLayout>
  );
}
