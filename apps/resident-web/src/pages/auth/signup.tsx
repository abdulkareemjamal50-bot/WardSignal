import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { Layout } from '../../components/Layout';
import { Button, Input } from '@design-system/react';
import { useAuth } from '../../context/AuthContext';
import { Icon } from '../../components/Icon';

export default function SignUpPage() {
  const router = useRouter();
  const { register, loginWithGoogle } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('+234 ');
  const [community, setCommunity] = useState('Fix9ja Nigerian Civic Network');
  const [avatar, setAvatar] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setError('Profile photo must be smaller than 5MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result as string;
      if (dataUrl) setAvatar(dataUrl);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!email || !password) {
      setError('Please enter your email and password.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      await register(email.trim(), password, name.trim(), {
        avatar: avatar || undefined,
        phone: phone.trim() || undefined,
        community: community.trim() || 'Fix9ja Nigerian Civic Network'
      });
      router.push('/');
    } catch (err: any) {
      const msg = err.response?.data?.error || 'Could not create account. Please try again.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignUp = async () => {
    if (loading || googleLoading) return;
    setError('');
    setGoogleLoading(true);
    try {
      const res = await loginWithGoogle();
      if (!res) {
        setGoogleLoading(false);
        return;
      }
      if (['ADMIN', 'SUPERADMIN'].includes(res.user.role)) {
        router.replace('/agency/admin');
      } else if (['STAFF', 'SUPERVISOR', 'MODERATOR'].includes(res.user.role)) {
        router.replace('/staff/dashboard');
      } else {
        router.replace('/resident/dashboard');
      }
    } catch (err: any) {
      const msg =
        err?.response?.data?.error ||
        err?.message ||
        'Google Sign-In failed. Please try again.';
      setError(msg);
      setGoogleLoading(false);
    }
  };

  return (
    <Layout title="Create Account — Fix9ja Nigeria">
      <div className="relative min-h-[calc(100vh-4rem)] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8 overflow-hidden">
        {/* Full-Bleed Nigerian Community Background Picture */}
        <div
          className="absolute inset-0 bg-cover bg-center bg-no-repeat scale-105"
          style={{ backgroundImage: "url('/images/fixed-road.jpg')" }}
        />
        <div className="absolute inset-0 bg-gradient-to-br from-[#022C22]/90 via-[#064E3B]/82 to-[#0F172A]/90 backdrop-blur-[2px]" />

        {/* Ambient Glowing Highlights */}
        <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-[#10B981]/25 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-96 h-96 rounded-full bg-[#34D399]/20 blur-3xl pointer-events-none" />

        <div className="relative z-10 w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 rounded-3xl overflow-hidden shadow-[0_25px_70px_-15px_rgba(0,0,0,0.6)] border border-white/20 bg-white/10 backdrop-blur-xl">
          {/* Left Hero Column */}
          <div className="lg:col-span-5 relative p-8 sm:p-10 flex flex-col justify-between text-white overflow-hidden min-h-[280px]">
            <img
              src="/images/awolowo-crater.jpg"
              alt="Nigerian Street Reporting"
              className="absolute inset-0 w-full h-full object-cover opacity-35"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#022C22] via-[#065F46]/85 to-transparent" />

            <div className="relative z-10 flex items-center justify-between">
              <div className="inline-flex items-center space-x-2 bg-white px-4 py-2.5 rounded-2xl shadow-lg">
                <img src="/logo.png" alt="Fix9ja" className="h-12 w-auto object-contain" />
              </div>
            </div>

            <div className="relative z-10 my-6 space-y-3">
              <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-emerald-400/20 border border-emerald-300/30 text-emerald-200 text-xs font-bold">
                <Icon name="users" className="w-3.5 h-3.5" />
                <span>Join Your Neighbors</span>
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight text-white">
                Give Your Street a Voice in Seconds.
              </h2>
              <p className="text-xs sm:text-sm text-emerald-100/90 leading-relaxed">
                Snap photos, stream live video, or attach a voice note so local teams can fix roads, drainage, power, and water problems faster.
              </p>
            </div>

            <div className="relative z-10 space-y-2 text-xs text-emerald-100 pt-4 border-t border-white/15">
              <div className="flex items-center space-x-2">
                <Icon name="check-circle" className="w-4 h-4 text-emerald-300 shrink-0" />
                <span>100% Free for all Nigerian Residents</span>
              </div>
              <div className="flex items-center space-x-2">
                <Icon name="check-circle" className="w-4 h-4 text-emerald-300 shrink-0" />
                <span>Real-time updates when field work begins</span>
              </div>
            </div>
          </div>

          {/* Right Form Column */}
          <div className="lg:col-span-7 bg-white/95 backdrop-blur-2xl p-8 sm:p-10 flex flex-col justify-center">
            <div className="mb-6">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                Create Your Account
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Join your community to report issues, comment, and track repairs.
              </p>
            </div>

            {error && (
              <div className="mb-5 p-3.5 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold flex items-center space-x-2">
                <Icon name="alert" className="w-4 h-4 shrink-0 text-red-600" />
                <span>{error}</span>
              </div>
            )}

            {/* Pop-Up Registration Error Feedback Modal */}
            {error && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-fade-in">
                <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-red-100 text-center space-y-4">
                  <div className="w-14 h-14 rounded-full bg-red-50 border-2 border-red-200 flex items-center justify-center mx-auto text-red-600">
                    <Icon name="alert" className="w-7 h-7" />
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="text-lg font-extrabold text-slate-900">Registration Alert</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">{error}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setError('')}
                    className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold transition-colors cursor-pointer"
                  >
                    OK, Fix Input
                  </button>
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Optional Profile Picture Upload */}
              <div className="flex items-center space-x-4 p-3 rounded-2xl bg-slate-50 border border-slate-200">
                {avatar ? (
                  <img src={avatar} alt="Preview" className="w-12 h-12 rounded-full object-cover border-2 border-[#008751]" />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-emerald-100 text-[#008751] font-bold flex items-center justify-center text-base">
                    {(name || 'F').charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="flex-1">
                  <div className="text-xs font-bold text-slate-800">Profile Photo (Synced across Fix9ja)</div>
                  <label className="inline-flex items-center space-x-1.5 text-xs font-bold text-[#008751] hover:underline cursor-pointer mt-0.5">
                    <Icon name="camera" className="w-3.5 h-3.5" />
                    <span>{avatar ? 'Change Profile Photo' : 'Upload Profile Photo'}</span>
                    <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Your Full Name"
                  type="text"
                  placeholder="e.g. Chinedu Okafor or Amina Bello"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />

                <Input
                  label="Email Address"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Mobile Phone Number"
                  type="tel"
                  placeholder="+234 803 000 0000"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Primary Community
                  </label>
                  <select
                    value={community}
                    onChange={(e) => setCommunity(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#008751]"
                  >
                    <option value="Fix9ja Nigerian Civic Network">Fix9ja Nigerian Civic Network</option>
                    <option value="Abuja Municipal & FCT Central">Abuja Municipal &amp; FCT Central</option>
                    <option value="Lagos State (Ikeja, Island & Mainland)">Lagos State (Ikeja, Island &amp; Mainland)</option>
                    <option value="Rivers State (Port Harcourt & Environs)">Rivers State (Port Harcourt &amp; Environs)</option>
                    <option value="Kano State (Kano Municipal & Environs)">Kano State (Kano Municipal &amp; Environs)</option>
                    <option value="Oyo State (Ibadan & Surrounds)">Oyo State (Ibadan &amp; Surrounds)</option>
                    <option value="Enugu State (Enugu Urban & Coal City)">Enugu State (Enugu Urban &amp; Coal City)</option>
                    <option value="Kaduna State (Kaduna Central)">Kaduna State (Kaduna Central)</option>
                    <option value="Edo State (Benin City Metropolitan)">Edo State (Benin City Metropolitan)</option>
                    <option value="Delta State (Warri / Asaba)">Delta State (Warri / Asaba)</option>
                    <option value="Ogun State (Abeokuta / Ota Corridor)">Ogun State (Abeokuta / Ota Corridor)</option>
                    <option value="Plateau State (Jos Community)">Plateau State (Jos Community)</option>
                    <option value="All 36 States & FCT Civic Network">All 36 States &amp; FCT Civic Network</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Password"
                  type="password"
                  placeholder="At least 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />

                <Input
                  label="Confirm Password"
                  type="password"
                  placeholder="Repeat password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </div>

              <div className="pt-2">
                <Button
                  type="submit"
                  size="md"
                  className="w-full bg-gradient-to-r from-[#008751] via-[#059669] to-[#10B981] hover:from-[#006B3F] hover:to-[#059669] text-white font-bold py-3 rounded-xl shadow-lg shadow-emerald-600/25 transition-all"
                  loading={loading}
                >
                  Create Fix9ja Profile →
                </Button>
              </div>
            </form>

            <div className="my-5 flex items-center gap-3">
              <div className="h-px flex-1 bg-slate-200" />
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Or continue with
              </span>
              <div className="h-px flex-1 bg-slate-200" />
            </div>

            <button
              type="button"
              onClick={handleGoogleSignUp}
              disabled={loading || googleLoading}
              className="w-full flex items-center justify-center gap-2.5 py-3 px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-bold shadow-xs transition-all disabled:opacity-60 cursor-pointer"
            >
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64z"/>
                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.3v3.09A12 12 0 0 0 12 24z"/>
                <path fill="#FBBC05" d="M5.29 14.29A7.2 7.2 0 0 1 4.91 12c0-.79.14-1.56.38-2.29V6.62H1.3A12 12 0 0 0 0 12c0 1.94.46 3.77 1.3 5.38l3.99-3.09z"/>
                <path fill="#EA4335" d="M12 4.77c1.76 0 3.34.61 4.59 1.79l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.3 6.62l3.99 3.09c.94-2.84 3.59-4.94 6.71-4.94z"/>
              </svg>
              <span>{googleLoading ? 'Connecting to Google...' : 'Continue with Google'}</span>
            </button>

            <div className="mt-6 pt-5 border-t border-slate-200/80 text-center text-sm text-slate-600">
              Already have an account?{' '}
              <Link href="/auth/signin" className="text-[#008751] font-bold hover:underline">
                Sign In
              </Link>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
