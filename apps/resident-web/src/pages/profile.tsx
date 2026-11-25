import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { Layout } from '../components/Layout';
import { Button, Card, Badge, Input } from '@design-system/react';
import { useAuth } from '../context/AuthContext';
import { Icon, IconName } from '../components/Icon';

export default function ProfilePage() {
  const router = useRouter();
  const { user, isLoading, logout, updateUser } = useAuth();

  // Profile Form States
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [community, setCommunity] = useState('Fix9ja Nigerian Civic Network');
  const [bio, setBio] = useState('');
  const [communityRole, setCommunityRole] = useState('Active Community Member');
  const [avatar, setAvatar] = useState('');

  // Notification States
  const [emailAlerts, setEmailAlerts] = useState(true);
  const [smsAlerts, setSmsAlerts] = useState(true);
  const [pushAlerts, setPushAlerts] = useState(true);

  // UX States
  const [activeTab, setActiveTab] = useState<'profile' | 'community' | 'notifications' | 'privacy'>('profile');
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setAvatar(user.avatar || '');
      setPhone(user.phone || '+234 803 123 4567');
      setCommunity(user.community || 'Fix9ja Nigerian Civic Network');
      setBio(user.bio || 'Dedicated community advocate reporting public infrastructure defects to ensure safe and accessible neighborhoods.');
    }
  }, [user]);

  if (isLoading || !user) {
    if (!isLoading) router.push('/auth/signin?redirect=/profile');
    return (
      <Layout title="Community Profile — Fix9ja">
        <div className="py-24 text-center">
          <div className="w-10 h-10 border-4 border-[#008751] border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
          <p className="text-xs text-slate-500 font-medium">Verifying community credentials...</p>
        </div>
      </Layout>
    );
  }

  // Handle Photo Upload
  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please select a valid image file (PNG, JPG, WEBP).');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg('Profile photo must be less than 5MB.');
      return;
    }

    setErrorMsg('');
    const reader = new FileReader();
    reader.onload = async (uploadEvent) => {
      const dataUrl = uploadEvent.target?.result as string;
      if (dataUrl) {
        setAvatar(dataUrl);
        try {
          await updateUser({ avatar: dataUrl });
          setSaveSuccessMsg('Profile picture updated and saved securely.');
          setTimeout(() => setSaveSuccessMsg(''), 4000);
        } catch (err) {
          setErrorMsg('Failed to persist photo. Please try again.');
        }
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleRemoveAvatar = async () => {
    setAvatar('');
    try {
      await updateUser({ avatar: '' });
      setSaveSuccessMsg('Profile picture removed.');
      setTimeout(() => setSaveSuccessMsg(''), 3000);
    } catch (err) {
      setErrorMsg('Failed to update picture.');
    }
  };

  // Handle Complete Profile Save
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setSaveSuccessMsg('');
    setErrorMsg('');

    try {
      await updateUser({
        name: name.trim(),
        avatar,
        phone: phone.trim(),
        community: community.trim(),
        bio: bio.trim()
      });

      setSaveSuccessMsg('Community profile changes saved and synced permanently!');
      setTimeout(() => setSaveSuccessMsg(''), 5000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to save profile changes. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const communityOptions = [
    'Fix9ja Nigerian Civic Network',
    'Abuja Municipal & FCT Central',
    'Lagos State (Ikeja, Island & Mainland)',
    'Rivers State (Port Harcourt & Environs)',
    'Kano State (Kano Municipal & Environs)',
    'Oyo State (Ibadan & Surrounds)',
    'Enugu State (Enugu Urban & Coal City)',
    'Kaduna State (Kaduna Central)',
    'Edo State (Benin City Metropolitan)',
    'Delta State (Warri / Asaba)',
    'Anambra State (Awka / Onitsha)',
    'Ogun State (Abeokuta / Ota Corridor)',
    'Plateau State (Jos Community)',
    'All 36 States & FCT Civic Network'
  ];

  return (
    <Layout title="Community Citizen Profile — Fix9ja">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        {/* Profile Header Banner */}
        <div className="bg-gradient-to-r from-[#0F172A] via-[#1E293B] to-[#008751] rounded-3xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden mb-8">
          <div className="relative z-10 flex flex-col sm:flex-row items-center sm:items-start gap-6">
            {/* Avatar Spotlight */}
            <div className="relative group shrink-0">
              {avatar ? (
                <img
                  src={avatar}
                  alt={name || user.email}
                  className="w-24 h-24 sm:w-28 sm:h-28 rounded-full object-cover border-4 border-white shadow-2xl ring-4 ring-[#008751]/40 transition-transform duration-300 group-hover:scale-105"
                />
              ) : (
                <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-[#008751] text-white flex items-center justify-center font-black text-3xl sm:text-4xl shadow-2xl border-4 border-white ring-4 ring-emerald-400/30">
                  {(name || user.email).charAt(0).toUpperCase()}
                </div>
              )}
              <label
                htmlFor="avatar-upload-quick"
                className="absolute bottom-0 right-0 bg-white hover:bg-emerald-50 text-[#008751] p-2 rounded-full shadow-lg border border-slate-200 cursor-pointer transition-transform hover:scale-110"
                title="Change Photo"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </label>
              <input
                type="file"
                id="avatar-upload-quick"
                accept="image/*"
                onChange={handleAvatarChange}
                className="hidden"
              />
            </div>

            {/* User Credentials & Community Identity */}
            <div className="flex-1 text-center sm:text-left space-y-2">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-emerald-500/20 backdrop-blur-md text-[11px] font-bold text-emerald-300 border border-emerald-400/30">
                  <span className="w-2 h-2 rounded-full bg-[#00C853] animate-pulse"></span>
                  <span>VERIFIED COMMUNITY CITIZEN</span>
                </span>
                <span className="inline-flex items-center space-x-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-white/10 text-slate-300 border border-white/10">
                  <Icon name="globe" className="w-3 h-3 text-emerald-400" />
                  <span>Nigeria</span>
                </span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
                {name || user.email.split('@')[0]}
              </h1>

              <p className="text-slate-300 text-xs sm:text-sm max-w-xl">
                Active member in <strong className="text-white">{community}</strong>. Documenting local infrastructure defects and partnering with public works agencies for cleaner, safer communities.
              </p>

              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-4 pt-1 text-xs text-slate-400">
                <span className="flex items-center space-x-1.5">
                  <Icon name="mail" className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{user.email}</span>
                </span>
                <span>&bull;</span>
                <span className="flex items-center space-x-1.5">
                  <Icon name="phone" className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{phone}</span>
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Global Feedback Banners */}
        {saveSuccessMsg && (
          <div className="mb-6 p-4 bg-emerald-50 border-2 border-emerald-300 text-emerald-900 rounded-2xl text-xs font-bold flex items-center space-x-3 shadow-md transition-all animate-bounce">
            <span className="w-6 h-6 rounded-full bg-[#008751] text-white flex items-center justify-center shrink-0"><Icon name="check" className="w-3.5 h-3.5" /></span>
            <span>{saveSuccessMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div className="mb-6 p-4 bg-red-50 border-2 border-red-300 text-red-900 rounded-2xl text-xs font-bold flex items-center space-x-3 shadow-md">
            <span className="w-6 h-6 rounded-full bg-red-600 text-white flex items-center justify-center shrink-0"><Icon name="x" className="w-3.5 h-3.5" /></span>
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex items-center space-x-2 border-b border-slate-200 pb-3 mb-8 overflow-x-auto">
          {([
            { id: 'profile', label: 'Personal Information', icon: 'user' },
            { id: 'community', label: 'Community & District', icon: 'community' },
            { id: 'notifications', label: 'Civic Alerts & Notices', icon: 'bell' },
            { id: 'privacy', label: 'NDPA Data & Security', icon: 'shield' }
          ] as { id: string; label: string; icon: IconName }[]).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center space-x-2 whitespace-nowrap ${
                activeTab === tab.id
                  ? 'bg-[#008751] text-white shadow-md shadow-[#008751]/20'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <Icon name={tab.icon} className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        <form onSubmit={handleSave} className="space-y-6">
          {/* TAB 1: PROFILE DETAILS */}
          {activeTab === 'profile' && (
            <div className="space-y-6">
              <Card className="p-6 sm:p-8 bg-white border border-slate-200 shadow-sm rounded-3xl">
                <h2 className="text-base font-bold text-slate-900 mb-4 pb-2 border-b border-slate-100 flex items-center justify-between">
                  <span>Profile Photo & Identity</span>
                  <span className="text-[11px] font-normal text-slate-400">Publicly visible on community feedback</span>
                </h2>

                <div className="flex flex-col sm:flex-row items-center gap-6 p-5 bg-slate-50/80 rounded-2xl border border-slate-200 mb-6">
                  <div className="shrink-0">
                    {avatar ? (
                      <img
                        src={avatar}
                        alt="Avatar Preview"
                        className="w-20 h-20 rounded-full object-cover border-2 border-[#008751] shadow-md"
                      />
                    ) : (
                      <div className="w-20 h-20 rounded-full bg-[#008751] text-white flex items-center justify-center font-black text-2xl shadow-md">
                        {(name || user.email).charAt(0).toUpperCase()}
                      </div>
                    )}
                  </div>

                  <div className="flex-1 text-center sm:text-left space-y-1.5">
                    <h3 className="text-sm font-bold text-slate-900">Upload New Profile Picture</h3>
                    <p className="text-xs text-slate-500">
                      Supports JPG, PNG or WEBP up to 5MB. Persists permanently to your community citizen record.
                    </p>
                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 pt-2">
                      <input
                        type="file"
                        id="avatar-upload-main"
                        accept="image/*"
                        onChange={handleAvatarChange}
                        className="hidden"
                      />
                      <label
                        htmlFor="avatar-upload-main"
                        className="cursor-pointer text-xs font-bold bg-[#008751] hover:bg-[#00663C] text-white px-4 py-2 rounded-xl shadow-xs transition-colors flex items-center space-x-1.5"
                      >
                        <Icon name="upload" className="w-4 h-4" />
                        <span>Choose Photo from Device</span>
                      </label>
                      {avatar && (
                        <button
                          type="button"
                          onClick={handleRemoveAvatar}
                          className="text-xs text-red-600 hover:text-red-700 font-bold px-3 py-2 rounded-xl hover:bg-red-50 border border-red-200 transition-colors"
                        >
                          Remove Photo
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 text-xs">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Full Legal / Citizen Name
                    </label>
                    <Input
                      placeholder="e.g. Babatunde Adeleke"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Registered Email (Immutable Login)
                    </label>
                    <Input
                      value={user.email}
                      disabled
                      className="bg-slate-100 font-mono text-slate-500 cursor-not-allowed"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Mobile Telephone (SMS Urgent Alerts)
                    </label>
                    <Input
                      placeholder="+234 803 000 0000"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Civic Participation Role
                    </label>
                    <select
                      value={communityRole}
                      onChange={(e) => setCommunityRole(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#008751] font-semibold text-slate-800"
                    >
                      <option value="Active Community Member">Active Community Resident</option>
                      <option value="Community Development Association (CDA)">Community Development Association (CDA)</option>
                      <option value="Neighborhood Safety Watch">Neighborhood Safety Watch Volunteer</option>
                      <option value="Environmental & Sanitation Marshal">Environmental & Sanitation Marshal</option>
                      <option value="Business / Commercial Property Owner">Local Business & Commercial Owner</option>
                    </select>
                  </div>
                </div>

                <div className="mt-5">
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Community Bio & Civic Purpose
                  </label>
                  <textarea
                    rows={3}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Tell your local community what public improvements you advocate for..."
                    className="w-full p-3 text-xs bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#008751] text-slate-800 leading-relaxed"
                  />
                </div>
              </Card>
            </div>
          )}

          {/* TAB 2: COMMUNITY & NEIGHBORHOOD */}
          {activeTab === 'community' && (
            <Card className="p-6 sm:p-8 bg-white border border-slate-200 shadow-sm rounded-3xl space-y-6">
              <div>
                <h2 className="text-base font-bold text-slate-900 mb-1 flex items-center space-x-2">
                  <Icon name="community" className="w-4 h-4 text-[#008751]" />
                  <span>Your Community & Local Area</span>
                </h2>
                <p className="text-xs text-slate-500">
                  Select your residential or business community to receive localized infrastructure defect bulletins and repair schedules.
                </p>
              </div>

              <div className="p-5 bg-emerald-50/50 rounded-2xl border border-emerald-100">
                <label className="block text-xs font-bold text-slate-800 mb-2">
                  Designated Local Community
                </label>
                <select
                  value={community}
                  onChange={(e) => setCommunity(e.target.value)}
                  className="w-full px-4 py-3 text-sm bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#008751] font-bold text-slate-900 shadow-xs"
                >
                  {communityOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
                <div className="mt-3 flex items-center space-x-2 text-[11px] text-emerald-800 font-medium">
                  <Icon name="checkCircle" className="w-3.5 h-3.5 text-[#008751] shrink-0" />
                  <span>Your reports will automatically go to the local team serving {community}.</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50">
                  <h4 className="text-xs font-bold text-slate-900 mb-1">Community Response Time</h4>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    Local government public works target initial physical inspection within 24–48 hours for acknowledged high-priority defects in your community.
                  </p>
                </div>

                <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50">
                  <h4 className="text-xs font-bold text-slate-900 mb-1">Public Works Dispatch</h4>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    Road asphalt crews, drainage excavators, and street lighting electricians are coordinated directly through your community operations desk.
                  </p>
                </div>
              </div>
            </Card>
          )}

          {/* TAB 3: CIVIC ALERTS & NOTICES */}
          {activeTab === 'notifications' && (
            <Card className="p-6 sm:p-8 bg-white border border-slate-200 shadow-sm rounded-3xl space-y-6">
              <div>
                <h2 className="text-base font-bold text-slate-900 mb-1 flex items-center space-x-2">
                  <Icon name="bell" className="w-4 h-4 text-[#008751]" />
                  <span>Civic Notifications & Alert Channels</span>
                </h2>
                <p className="text-xs text-slate-500">
                  Configure real-time dispatches regarding your lodged infrastructure reports and neighborhood hazard advisories.
                </p>
              </div>

              <div className="space-y-4 text-xs">
                <label className="flex items-start space-x-3 p-4 rounded-2xl border border-slate-200 bg-slate-50 hover:bg-slate-100/80 cursor-pointer transition-colors">
                  <input
                    type="checkbox"
                    checked={emailAlerts}
                    onChange={(e) => setEmailAlerts(e.target.checked)}
                    className="mt-1 w-4 h-4 text-[#008751] rounded focus:ring-[#008751]"
                  />
                  <div>
                    <span className="font-bold text-slate-900 block text-sm">
                      Official Agency Response & Status Transitions (Email)
                    </span>
                    <span className="text-xs text-slate-500 leading-relaxed">
                      Receive an instant email confirmation whenever agency inspectors acknowledge, assign field contractors, or post repair completion notes.
                    </span>
                  </div>
                </label>

                <label className="flex items-start space-x-3 p-4 rounded-2xl border border-slate-200 bg-slate-50 hover:bg-slate-100/80 cursor-pointer transition-colors">
                  <input
                    type="checkbox"
                    checked={smsAlerts}
                    onChange={(e) => setSmsAlerts(e.target.checked)}
                    className="mt-1 w-4 h-4 text-[#008751] rounded focus:ring-[#008751]"
                  />
                  <div>
                    <span className="font-bold text-slate-900 block text-sm">
                      Urgent Community Hazard Warnings (SMS)
                    </span>
                    <span className="text-xs text-slate-500 leading-relaxed">
                      Receive critical SMS alerts regarding emergency road closures, collapsed bridges, or major flooding diversions in {community}.
                    </span>
                  </div>
                </label>

                <label className="flex items-start space-x-3 p-4 rounded-2xl border border-slate-200 bg-slate-50 hover:bg-slate-100/80 cursor-pointer transition-colors">
                  <input
                    type="checkbox"
                    checked={pushAlerts}
                    onChange={(e) => setPushAlerts(e.target.checked)}
                    className="mt-1 w-4 h-4 text-[#008751] rounded focus:ring-[#008751]"
                  />
                  <div>
                    <span className="font-bold text-slate-900 block text-sm">
                      Community Ground Verification Prompts
                    </span>
                    <span className="text-xs text-slate-500 leading-relaxed">
                      Be notified when a reported defect in your neighborhood is marked as resolved by government crews, so you can confirm the fix on-site.
                    </span>
                  </div>
                </label>
              </div>
            </Card>
          )}

          {/* TAB 4: PRIVACY & NDPA COMPLIANCE */}
          {activeTab === 'privacy' && (
            <Card className="p-6 sm:p-8 bg-white border border-slate-200 shadow-sm rounded-3xl space-y-6">
              <div>
                <h2 className="text-base font-bold text-slate-900 mb-1 flex items-center space-x-2">
                  <Icon name="shieldCheck" className="w-4 h-4 text-[#008751]" />
                  <span>Nigeria Data Protection Act (NDPA 2023) Safeguards</span>
                </h2>
                <p className="text-xs text-slate-500">
                  Fix9ja operates strictly under Nigerian civic privacy standards.
                </p>
              </div>

              <div className="p-5 bg-slate-50 rounded-2xl border border-slate-200 text-xs space-y-3 text-slate-700 leading-relaxed">
                <p>
                  <strong>Private Citizen Geocoding:</strong> When you file an infrastructure report, your private residential address and telephone number are completely withheld from the public registry. Only the public street landmark and photos are displayed.
                </p>
                <p>
                  <strong>Immutable Audit Trails:</strong> Every status transition, contractor assignment, and official response is permanently recorded to guarantee transparent government accountability.
                </p>
              </div>

              <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row justify-between items-center gap-4">
                <span className="text-xs text-slate-400">Authenticated Session Active</span>
                <button
                  type="button"
                  onClick={() => { logout(); router.push('/'); }}
                  className="px-4 py-2 rounded-xl border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 text-xs font-bold transition-colors"
                >
                  Sign Out of Fix9ja
                </button>
              </div>
            </Card>
          )}

          {/* Persistent Action Bar */}
          <div className="sticky bottom-4 z-30 bg-white/95 backdrop-blur-md p-4 rounded-2xl border border-slate-200 shadow-xl flex flex-col sm:flex-row justify-between items-center gap-3">
            <div className="text-xs text-slate-500 text-center sm:text-left">
              Changes save immediately to your phone/computer and your Fix9ja account.
            </div>

            <div className="flex items-center space-x-3 w-full sm:w-auto">
              <Button
                type="submit"
                size="md"
                disabled={isSaving}
                className="w-full sm:w-auto bg-[#008751] hover:bg-[#00663C] text-white font-bold px-6 py-2.5 shadow-md flex items-center justify-center space-x-2"
              >
                {isSaving ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                    <span>Saving Profile...</span>
                  </>
                ) : (
                  <>
                    <Icon name="check" className="w-4 h-4" />
                    <span>Save Profile Changes</span>
                  </>
                )}
              </Button>
            </div>
          </div>
        </form>
      </div>
    </Layout>
  );
}
