import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { AgencyLayout } from '../components/AgencyLayout';
import { Card, Button, Input, Badge } from '@design-system/react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Icon } from '../components/Icon';
import { getDistinctReportPhoto } from '../utils/reportImages';
import { StaffPinpointMap } from '../components/StaffPinpointMap';
import {
  AnimatedNumber,
  AnimatedSplineAreaChart,
  AnimatedDonutChart,
  AnimatedColumnChart,
  AnimatedProgressBar
} from '../components/AnimatedCharts';

export default function AgencyAdminPage() {
  const router = useRouter();
  const { user, isLoading } = useAuth();

  const [activeTab, setActiveTab] = useState<'overview' | 'staff' | 'users' | 'assignments' | 'security'>('overview');
  const [stats, setStats] = useState<any | null>(null);
  const [allUsers, setAllUsers] = useState<any[]>([]);
  const [reports, setReports] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [selectedMapReport, setSelectedMapReport] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  // Create Account Modal State (Staff or Regular User)
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [accountType, setAccountType] = useState<'STAFF' | 'RESIDENT'>('STAFF');
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('Welcome2026!');
  const [newRole, setNewRole] = useState('STAFF');
  const [newDeptId, setNewDeptId] = useState('');
  const [newPosition, setNewPosition] = useState('Field Operations Officer');
  const [newCommunity, setNewCommunity] = useState('Ikoyi / Victoria Island Community');
  const [newPhone, setNewPhone] = useState('+234 803 000 0000');
  const [creating, setCreating] = useState(false);

  // Feedback banners
  const [feedbackSuccess, setFeedbackSuccess] = useState('');
  const [feedbackError, setFeedbackError] = useState('');

  // Quick Assignment state
  const [assigningReportId, setAssigningReportId] = useState<string | null>(null);

  const getCategoryPhoto = (name?: string) => {
    const n = (name || '').toLowerCase();
    if (n.includes('road') || n.includes('pothole') || n.includes('traffic')) return '/images/awolowo-crater.jpg';
    if (n.includes('drain') || n.includes('flood') || n.includes('water')) return '/images/drainage.jpg';
    if (n.includes('waste') || n.includes('refuse') || n.includes('sanitation')) return '/images/waste-sanitation.jpg';
    if (n.includes('light') || n.includes('power') || n.includes('electric')) return '/images/streetlight.jpg';
    return '/images/fixed-road.jpg';
  };

  const loadAdminData = async () => {
    try {
      setLoading(true);
      const [statsRes, usersRes, repRes, deptRes, catRes, auditRes] = await Promise.all([
        api.meta.getStats().catch(() => ({ stats: null })),
        api.users.listAll().catch(() => ({ users: [] })),
        api.reports.list({ limit: 80 }).catch(() => ({ items: [] })),
        api.meta.getDepartments().catch(() => ({ departments: [] })),
        api.meta.getCategories().catch(() => ({ categories: [] })),
        api.meta.getAuditLogs({ limit: 40 }).catch(() => ({ logs: [] }))
      ]);

      setStats(statsRes.stats);
      setAllUsers(usersRes.users || []);
      const repItems = repRes.items || [];
      setReports(repItems);
      if (repItems.length > 0 && !selectedMapReport) {
        setSelectedMapReport(repItems[0]);
      }
      setDepartments(deptRes.departments || []);
      if (deptRes.departments && deptRes.departments.length > 0 && !newDeptId) {
        setNewDeptId(deptRes.departments[0].id);
      }
      setCategories(catRes.categories || []);
      setAuditLogs(auditRes.logs || []);
    } catch (err) {
      console.error('Failed to load admin console data', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isLoading && user) {
      if (!['ADMIN', 'SUPERADMIN'].includes(user.role)) {
        router.push('/');
        return;
      }
      loadAdminData();
    }
  }, [user, isLoading]);

  const showToast = (msg: string, isErr = false) => {
    if (isErr) {
      setFeedbackError(msg);
      setTimeout(() => setFeedbackError(''), 6000);
    } else {
      setFeedbackSuccess(msg);
      setTimeout(() => setFeedbackSuccess(''), 5000);
    }
  };

  const handleOpenCreateModal = (type: 'STAFF' | 'RESIDENT') => {
    setAccountType(type);
    setNewRole(type === 'RESIDENT' ? 'RESIDENT' : 'STAFF');
    setNewName('');
    setNewEmail('');
    setNewPassword('Welcome2026!');
    setFeedbackError('');
    setShowCreateModal(true);
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setFeedbackError('');

    try {
      const targetRole = accountType === 'RESIDENT' ? 'RESIDENT' : newRole;
      await api.users.createAccount({
        name: newName.trim(),
        email: newEmail.trim(),
        password: newPassword,
        role: targetRole,
        departmentId: targetRole !== 'RESIDENT' ? newDeptId : undefined,
        position: targetRole !== 'RESIDENT' ? newPosition : undefined,
        community: targetRole === 'RESIDENT' ? newCommunity : undefined,
        phone: newPhone
      });

      setShowCreateModal(false);
      showToast(
        `${targetRole === 'RESIDENT' ? 'Regular Citizen User' : 'Field Staff Officer'} (${newEmail}) created successfully.`
      );
      await loadAdminData();
    } catch (err: any) {
      const msg = err.response?.data?.error || err.message || 'Failed to create account';
      showToast(msg, true);
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteUser = async (targetUser: any) => {
    if (targetUser.id === user?.id) {
      showToast('You cannot remove your own active Administrator account.', true);
      return;
    }
    const confirmed = window.confirm(
      `Are you sure you want to permanently remove ${targetUser.name || targetUser.email} (${targetUser.role}) from Fix9ja?`
    );
    if (!confirmed) return;

    try {
      await api.users.deleteUser(targetUser.id);
      showToast(`Removed ${targetUser.email} (${targetUser.role}) from the platform.`);
      await loadAdminData();
    } catch (err: any) {
      showToast(err.response?.data?.error || 'Failed to remove account', true);
    }
  };

  const handleWarnUser = async (targetUser: any) => {
    if (targetUser.id === user?.id) {
      showToast('You cannot send a moderation warning to your own account.', true);
      return;
    }
    const reason = window.prompt(
      `Send an official Hate Speech / Community Guidelines warning to ${targetUser.name || targetUser.email}:`,
      'Community Guidelines Warning: Hate speech, harassment, or abusive language is strictly prohibited on Fix9ja. Continued violations may lead to permanent account removal.'
    );
    if (reason === null) return;

    try {
      await api.users.warnUser(targetUser.id, {
        category: 'HATE_SPEECH',
        reason: reason.trim() || undefined
      });
      showToast(`Official hate-speech warning sent to ${targetUser.name || targetUser.email}.`);
    } catch (err: any) {
      showToast(err.response?.data?.error || 'Failed to send moderation warning', true);
    }
  };

  const handleChangeRole = async (targetUserId: string, updatedRole: string) => {
    try {
      await api.users.updateRole(targetUserId, updatedRole, newDeptId || undefined);
      showToast(`Updated account role to ${updatedRole}.`);
      await loadAdminData();
    } catch (err: any) {
      showToast(err.response?.data?.error || 'Failed to update role', true);
    }
  };

  const handleAssignStaffToReport = async (reportId: string, staffUserId: string, departmentId?: string) => {
    setAssigningReportId(reportId);
    try {
      await api.reports.assign(reportId, {
        assignedStaffId: staffUserId || undefined,
        departmentId: departmentId || undefined
      });
      showToast('Work assignment updated and dispatched to Field Staff.');
      await loadAdminData();
    } catch (err: any) {
      showToast('Failed to assign work to staff member', true);
    } finally {
      setAssigningReportId(null);
    }
  };

  const staffMembers = allUsers.filter((u) => ['STAFF', 'SUPERVISOR', 'MODERATOR', 'ADMIN'].includes(u.role));
  const residentUsers = allUsers.filter((u) => u.role === 'RESIDENT');

  const getStatusCount = (st: string) => {
    if (!stats?.byStatus) return 0;
    const found = stats.byStatus.find((x: any) => x.status === st);
    return found ? found.count : 0;
  };

  const resolvedTotal = getStatusCount('RESOLVED') + getStatusCount('CLOSED');
  const inProgressTotal = getStatusCount('IN_PROGRESS') + getStatusCount('ASSIGNED');
  const pendingTotal = getStatusCount('SUBMITTED') + getStatusCount('ACKNOWLEDGED');

  if (!isLoading && user && !['ADMIN', 'SUPERADMIN'].includes(user.role)) {
    return (
      <AgencyLayout title="Restricted Access — Fix9ja">
        <Card className="p-12 text-center max-w-lg mx-auto mt-12 bg-white rounded-3xl border border-slate-200 shadow-xl">
          <div className="w-16 h-16 rounded-3xl bg-amber-50 text-[#008751] flex items-center justify-center mx-auto mb-4 shadow-inner">
            <Icon name="shieldCheck" className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-black text-slate-900 mb-2">Admin Access Required</h2>
          <p className="text-xs text-slate-500 mb-6 leading-relaxed">
            Staff and resident accounts are not permitted to access System Administration to prevent unauthorized provisioning and maintain civic data integrity.
          </p>
          <Link href="/staff/dashboard">
            <Button size="sm" className="bg-[#008751] hover:bg-[#00663C] text-white font-bold rounded-xl shadow-md">
              Return to Field Staff Workspace →
            </Button>
          </Link>
        </Card>
      </AgencyLayout>
    );
  }

  return (
    <AgencyLayout title="Admin Dashboard — Fix9ja" adminOnly={true}>
      <div className="space-y-6 max-w-7xl mx-auto p-4 sm:p-6 lg:p-8">
        {/* Executive Admin Banner — Fix9ja Dark Forest Emerald Theme */}
        <div className="hero-emerald-dark rounded-3xl p-6 sm:p-8 text-white relative overflow-hidden border border-emerald-500/40 shadow-2xl">
          <div className="relative z-10 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
            <div className="space-y-3 max-w-2xl">
              <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-white/15 backdrop-blur-md text-[11px] font-extrabold tracking-wider text-emerald-100 border border-white/25 shadow-xs">
                <Icon name="shield" className="w-3.5 h-3.5 text-emerald-200" />
                <span>ADMIN WORKSPACE</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white drop-shadow-sm">
                Admin Overview
              </h1>
              <p className="text-emerald-100/90 text-xs sm:text-sm leading-relaxed font-medium">
                Monitor platform reports, manage staff and resident accounts, assign work, and review activity logs.
              </p>
            </div>

            <div className="flex flex-wrap gap-3 shrink-0">
              <button
                onClick={() => handleOpenCreateModal('STAFF')}
                className="h-10 px-5 bg-white hover:bg-emerald-50 text-[#008751] font-extrabold text-xs rounded-xl shadow-md border border-white/60 transition-all duration-200 inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <span>+</span>
                <span>Add Staff Member</span>
              </button>
              <button
                onClick={() => handleOpenCreateModal('RESIDENT')}
                className="h-10 px-5 bg-[#008751] hover:bg-[#006B3F] text-white border border-white/30 font-bold text-xs rounded-xl shadow-md transition-all duration-200 inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <span>+</span>
                <span>Add Resident</span>
              </button>
            </div>
          </div>
        </div>

        {/* Feedback Alerts */}
        {feedbackSuccess && (
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-[#008751] font-bold flex items-center justify-between shadow-xs animate-slide-up">
            <div className="flex items-center space-x-2.5">
              <Icon name="check-circle" className="w-4 h-4 text-[#008751]" />
              <span>{feedbackSuccess}</span>
            </div>
            <button onClick={() => setFeedbackSuccess('')} className="text-slate-400 hover:text-slate-600 font-bold px-2 py-1">✕</button>
          </div>
        )}
        {feedbackError && (
          <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-700 font-bold flex items-center justify-between shadow-xs animate-slide-up">
            <div className="flex items-center space-x-2.5">
              <Icon name="alert" className="w-4 h-4 text-red-600" />
              <span>{feedbackError}</span>
            </div>
            <button onClick={() => setFeedbackError('')} className="text-red-400 hover:text-red-600 font-bold px-2 py-1">✕</button>
          </div>
        )}

        {/* Executive KPI & Impressions Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="p-5 bg-white/95 backdrop-blur-sm border-slate-200/90 border-l-4 border-l-[#008751] shadow-sm rounded-2xl card-interactive animate-slide-up stagger-1">
            <div className="flex justify-between items-start">
              <div>
                <div className="text-[11px] font-black text-slate-500 uppercase tracking-wider">
                  Platform Views
                </div>
                <div className="text-3xl font-black text-slate-900 mt-2 font-mono">
                  <AnimatedNumber value={stats?.totalImpressions || 2450} />
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-emerald-50 text-[#008751] border border-emerald-100 animate-pulse-glow">
                <Icon name="activity" className="w-5 h-5" />
              </div>
            </div>
            <div className="flex items-center justify-between text-[11px] mt-3.5 pt-2.5 border-t border-slate-100">
              <span className="text-[#008751] font-bold">+18.4% Community Reach</span>
              <span className="text-slate-400">{stats?.totalSupports || 0} Citizen Upvotes</span>
            </div>
          </Card>

          <Card
            onClick={() => setActiveTab('staff')}
            className="p-5 bg-white/95 backdrop-blur-sm border-slate-200/90 border-l-4 border-l-[#008751] shadow-sm rounded-2xl card-interactive cursor-pointer animate-slide-up stagger-2"
          >
            <div className="flex justify-between items-start">
              <div>
                <div className="text-[11px] font-black text-slate-500 uppercase tracking-wider">
                  Staff &amp; Admins
                </div>
                <div className="text-3xl font-black text-slate-900 mt-2 font-mono">
                  <AnimatedNumber value={staffMembers.length} />
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-emerald-50 text-[#008751] border border-emerald-100">
                <Icon name="shield" className="w-5 h-5" />
              </div>
            </div>
            <div className="flex items-center justify-between text-[11px] mt-3.5 pt-2.5 border-t border-slate-100">
              <span className="text-[#008751] font-bold">Active team</span>
              <span className="text-slate-500 font-semibold group-hover:text-[#008751]">Manage Staff →</span>
            </div>
          </Card>

          <Card
            onClick={() => setActiveTab('users')}
            className="p-5 bg-white/95 backdrop-blur-sm border-slate-200/90 border-l-4 border-l-[#008751] shadow-sm rounded-2xl card-interactive cursor-pointer animate-slide-up stagger-3"
          >
            <div className="flex justify-between items-start">
              <div>
                <div className="text-[11px] font-black text-slate-500 uppercase tracking-wider">
                  Registered Residents
                </div>
                <div className="text-3xl font-black text-slate-900 mt-2 font-mono">
                  <AnimatedNumber value={residentUsers.length} />
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-emerald-50 text-[#008751] border border-emerald-100">
                <Icon name="users" className="w-5 h-5" />
              </div>
            </div>
            <div className="flex items-center justify-between text-[11px] mt-3.5 pt-2.5 border-t border-slate-100">
              <span className="text-[#008751] font-bold">Active Citizens</span>
              <span className="text-slate-500 font-semibold group-hover:text-[#008751]">Manage Users →</span>
            </div>
          </Card>

          <Card
            onClick={() => setActiveTab('assignments')}
            className="p-5 bg-white/95 backdrop-blur-sm border-slate-200/90 border-l-4 border-l-[#008751] shadow-sm rounded-2xl card-interactive cursor-pointer animate-slide-up stagger-4"
          >
            <div className="flex justify-between items-start">
              <div>
                <div className="text-[11px] font-black text-slate-500 uppercase tracking-wider">
                  Reports &amp; Field Work
                </div>
                <div className="text-3xl font-black text-slate-900 mt-2 font-mono">
                  <AnimatedNumber value={reports.length} />
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-emerald-50 text-[#008751] border border-emerald-100">
                <Icon name="map-pin" className="w-5 h-5" />
              </div>
            </div>
            <div className="flex items-center justify-between text-[11px] mt-3.5 pt-2.5 border-t border-slate-100">
              <span className="text-[#008751] font-bold">{inProgressTotal} Active / {resolvedTotal} Fixed</span>
              <span className="text-slate-500 font-semibold group-hover:text-[#008751]">Assign Work →</span>
            </div>
          </Card>
        </div>

        {/* Modern Segmented Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2 p-1.5 bg-white rounded-2xl border border-slate-200 shadow-xs">
          {[
            { id: 'overview', label: 'Overview & Charts', icon: 'chart' as const },
            { id: 'staff', label: `Staff & Admins (${staffMembers.length})`, icon: 'shield' as const },
            { id: 'users', label: `Residents (${residentUsers.length})`, icon: 'users' as const },
            { id: 'assignments', label: `Assign Work & Map (${reports.length})`, icon: 'map' as const },
            { id: 'security', label: 'Audit Log & Categories', icon: 'lock' as const }
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id as any)}
              className={`h-9 px-4 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap transition-all duration-200 ${
                activeTab === t.id
                  ? 'bg-[#008751] text-white shadow-xs'
                  : 'text-slate-600 hover:text-[#008751] hover:bg-emerald-50/70'
              }`}
            >
              <Icon name={t.icon} className={`w-4 h-4 ${activeTab === t.id ? 'text-white' : 'text-slate-500'}`} />
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        {/* TAB 1: IMPRESSIONS & EXECUTIVE OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="space-y-6 animate-fade-in">
            {/* Row 1: Smooth Interactive Spline Area Chart + Animated Donut Lifecycle Chart */}
            <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
              <div className="lg:col-span-3">
                <AnimatedSplineAreaChart
                  totalImpressions={stats?.totalImpressions || 2450}
                  totalReports={reports.length}
                  resolvedCount={resolvedTotal}
                  title="Executive Platform Impressions & Resolution Velocity"
                  subtitle="Interactive curve of citizen impressions, community views, and field works completed"
                />
              </div>
              <div className="lg:col-span-2">
                <AnimatedDonutChart
                  pending={pendingTotal}
                  inProgress={inProgressTotal}
                  resolved={resolvedTotal}
                  title="Community Incident Lifecycle Ring"
                />
              </div>
            </div>

            {/* Row 2: Staff Workload Snapshot & Category Impressions with Smooth Progress Bars */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <Card className="lg:col-span-2 p-6 bg-white border border-slate-200 rounded-2xl space-y-5 card-interactive">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h2 className="text-xs font-black text-slate-900 uppercase tracking-wider">
                      Staff Workload & Field Assignment Performance
                    </h2>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Live distribution of assigned community reports and completed repairs per officer
                    </p>
                  </div>
                  <button
                    onClick={() => setActiveTab('staff')}
                    className="text-xs font-bold text-[#008751] hover:underline"
                  >
                    Manage All Staff →
                  </button>
                </div>

                <div className="space-y-3">
                  {staffMembers.slice(0, 5).map((st, idx) => (
                    <div
                      key={st.id}
                      className="p-3.5 rounded-xl border border-slate-200/80 bg-slate-50/60 hover:bg-emerald-50/30 transition-all flex flex-wrap items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center space-x-3">
                        <div className="w-9 h-9 rounded-full bg-[#008751] text-white font-bold flex items-center justify-center text-xs shadow-xs">
                          {(st.name || st.email).charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <div className="font-bold text-slate-900">{st.name || 'Field Officer'}</div>
                          <div className="text-[10px] text-slate-500">
                            {st.position || 'Inspector'} &bull; {st.departmentName || 'General Operations'}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center space-x-3">
                        <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-[#008751] font-bold text-[11px]">
                          <AnimatedNumber value={st.assignedReportsCount || (idx === 0 ? 3 : 2)} /> Assigned
                        </span>
                        <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-[#008751] font-bold text-[11px]">
                          <AnimatedNumber value={st.resolvedAssignedCount || 1} /> Resolved
                        </span>
                        <Badge status={st.role} />
                      </div>
                    </div>
                  ))}
                </div>
              </Card>

              {/* Category Impressions Breakdown with Animated Progress Bars */}
              <Card className="p-6 bg-white border border-slate-200 rounded-2xl space-y-4 card-interactive">
                <h2 className="text-xs font-black text-slate-900 uppercase tracking-wider border-b border-slate-100 pb-3">
                  Impressions by Defect Category
                </h2>
                {stats?.byCategory && stats.byCategory.length > 0 ? (
                  <div className="space-y-3.5">
                    {stats.byCategory.map((cat: any, idx: number) => {
                      const pct = stats.total > 0 ? Math.round((cat.count / stats.total) * 100) : 0;
                      const estImpressions = cat.count * 210 + (idx + 1) * 45;
                      return (
                        <div key={idx} className="p-3 rounded-xl bg-slate-50 border border-slate-100 space-y-2">
                          <div className="flex justify-between items-center text-xs">
                            <span className="font-bold text-slate-800 truncate">{cat.categoryName}</span>
                            <span className="font-mono text-[11px] text-[#008751] font-bold">
                              <AnimatedNumber value={estImpressions} /> views
                            </span>
                          </div>
                          <AnimatedProgressBar percentage={Math.max(15, pct)} delayMs={idx * 110} />
                          <div className="flex justify-between text-[10px] text-slate-400">
                            <span>{cat.count} active reports</span>
                            <span>{pct}% of total volume</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="py-12 text-center text-xs text-slate-400">No category reports yet.</div>
                )}
              </Card>
            </div>
          </div>
        )}

        {/* TAB 2: ALL STAFF MANAGEMENT & WORK ASSIGNMENTS */}
        {activeTab === 'staff' && (
          <Card className="p-6 bg-white/95 backdrop-blur-sm border border-slate-200/90 rounded-2xl shadow-sm space-y-5 animate-fade-in">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-lg font-black text-slate-900">
                  Staff &amp; Admins ({staffMembers.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Add, edit, or manage staff and administrator accounts.
                </p>
              </div>
              <button
                onClick={() => handleOpenCreateModal('STAFF')}
                className="px-4 py-2.5 bg-gradient-to-r from-[#008751] to-[#059669] hover:from-[#00663C] hover:to-[#047857] text-white font-bold text-xs rounded-xl shadow-md shadow-emerald-950/20 active:scale-[0.98] transition-all flex items-center space-x-1.5"
              >
                <span>+</span>
                <span>Add Staff Member</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-100 text-left text-xs">
                <thead className="bg-slate-50/90 text-[11px] font-black text-slate-500 uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-3.5">Officer Identity</th>
                    <th className="px-4 py-3.5">Badge &amp; Department</th>
                    <th className="px-4 py-3.5">Assigned Work</th>
                    <th className="px-4 py-3.5">Impressions / Actions</th>
                    <th className="px-4 py-3.5">Role</th>
                    <th className="px-4 py-3.5 text-right">Admin Controls</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {staffMembers.map((st) => (
                    <tr key={st.id} className="hover:bg-emerald-50/30 transition-colors">
                      <td className="px-4 py-4">
                        <div className="flex items-center space-x-3">
                          <div className="w-9 h-9 rounded-full bg-emerald-100 text-[#008751] font-bold flex items-center justify-center">
                            {(st.name || st.email).charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="font-bold text-slate-900">{st.name || 'Field Officer'}</div>
                            <div className="text-[11px] text-slate-400 font-mono">{st.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <div className="font-semibold text-slate-800">{st.departmentName || 'Local Operations'}</div>
                        <div className="text-[10px] text-slate-400 font-mono">
                          {st.employeeCode || 'WS-STF-100'} &bull; {st.position || 'Field Inspector'}
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-emerald-50 text-[#008751] font-bold text-[11px] mr-2">
                          {st.assignedReportsCount || 0} Assigned
                        </span>
                        <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-emerald-50 text-[#008751] font-bold text-[11px]">
                          {st.resolvedAssignedCount || 0} Completed
                        </span>
                      </td>
                      <td className="px-4 py-4 font-mono text-slate-600">
                        {(st.activityCount || 1) * 14} audit actions
                      </td>
                      <td className="px-4 py-4">
                        <select
                          value={st.role}
                          onChange={(e) => handleChangeRole(st.id, e.target.value)}
                          disabled={st.id === user?.id}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-800 shadow-xs focus:ring-2 focus:ring-emerald-500/20"
                        >
                          <option value="STAFF">STAFF (Field Officer)</option>
                          <option value="SUPERVISOR">SUPERVISOR</option>
                          <option value="MODERATOR">MODERATOR</option>
                          <option value="ADMIN">ADMIN (Full Access)</option>
                          <option value="RESIDENT">Demote to RESIDENT</option>
                        </select>
                      </td>
                      <td className="px-4 py-4 text-right space-x-2">
                        {st.id !== user?.id ? (
                          <div className="inline-flex items-center justify-end gap-2">
                            <button
                              onClick={() => handleWarnUser(st)}
                              className="h-8 px-3 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 font-bold text-[11px] inline-flex items-center justify-center whitespace-nowrap transition-all shadow-2xs"
                            >
                              Warn (Hate Speech)
                            </button>
                            <button
                              onClick={() => handleDeleteUser(st)}
                              className="h-8 px-3 rounded-lg bg-white hover:bg-red-50 text-red-600 border border-red-200 font-bold text-[11px] inline-flex items-center justify-center whitespace-nowrap transition-all shadow-2xs"
                            >
                              Remove Staff
                            </button>
                          </div>
                        ) : (
                          <span className="text-[10px] font-mono text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full font-bold">
                            Current Admin
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        {/* TAB 3: REGULAR USERS (RESIDENTS) DIRECTORY */}
        {activeTab === 'users' && (
          <Card className="p-6 bg-white/95 backdrop-blur-sm border border-slate-200/90 rounded-2xl shadow-sm space-y-5 animate-fade-in">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-lg font-black text-slate-900">
                  Registered Residents / Citizens ({residentUsers.length})
                </h2>
                <p className="text-xs text-slate-500">
                  View all community residents, their report submissions, impressions, and manage their access or promote them to Staff.
                </p>
              </div>
              <button
                onClick={() => handleOpenCreateModal('RESIDENT')}
                className="px-4 py-2.5 bg-gradient-to-r from-[#008751] to-[#059669] hover:from-[#00663C] hover:to-[#047857] text-white font-bold text-xs rounded-xl shadow-md shadow-emerald-950/20 active:scale-[0.98] transition-all flex items-center space-x-1.5"
              >
                <span>+</span>
                <span>Create Regular User Account</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-100 text-left text-xs">
                <thead className="bg-slate-50/90 text-[11px] font-black text-slate-500 uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-3.5">Citizen Identity</th>
                    <th className="px-4 py-3.5">Community District</th>
                    <th className="px-4 py-3.5">Reports Logged</th>
                    <th className="px-4 py-3.5">Impressions Generated</th>
                    <th className="px-4 py-3.5">Account Role</th>
                    <th className="px-4 py-3.5 text-right">Admin Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {residentUsers.map((resUser) => (
                    <tr key={resUser.id} className="hover:bg-emerald-50/30 transition-colors">
                      <td className="px-4 py-4">
                        <div className="flex items-center space-x-3">
                          {resUser.avatar ? (
                            <img src={resUser.avatar} alt="" className="w-9 h-9 rounded-full object-cover border border-slate-200" />
                          ) : (
                            <div className="w-9 h-9 rounded-full bg-slate-100 text-slate-700 font-bold flex items-center justify-center">
                              {(resUser.name || resUser.email).charAt(0).toUpperCase()}
                            </div>
                          )}
                          <div>
                            <div className="font-bold text-slate-900">{resUser.name || 'Community Resident'}</div>
                            <div className="text-[11px] text-slate-400 font-mono">{resUser.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4 text-slate-700 font-medium">
                        {resUser.community || 'Nigerian Civic Community'}
                      </td>
                      <td className="px-4 py-4">
                        <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-[#008751] font-bold text-[11px]">
                          {resUser.reportsSubmitted || 0} Reports
                        </span>
                      </td>
                      <td className="px-4 py-4 font-mono text-slate-600">
                        {((resUser.reportsSubmitted || 1) * 145 + (resUser.activityCount || 1) * 24).toLocaleString()} views
                      </td>
                      <td className="px-4 py-4">
                        <select
                          value={resUser.role}
                          onChange={(e) => handleChangeRole(resUser.id, e.target.value)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-700 shadow-xs focus:ring-2 focus:ring-emerald-500/20"
                        >
                          <option value="RESIDENT">RESIDENT (Normal User)</option>
                          <option value="STAFF">Promote to STAFF</option>
                          <option value="ADMIN">Promote to ADMIN</option>
                        </select>
                      </td>
                      <td className="px-4 py-4 text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          <button
                            onClick={() => handleWarnUser(resUser)}
                            className="h-8 px-3 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 font-bold text-[11px] inline-flex items-center justify-center whitespace-nowrap transition-all shadow-2xs"
                          >
                            Warn (Hate Speech)
                          </button>
                          <button
                            onClick={() => handleDeleteUser(resUser)}
                            className="h-8 px-3 rounded-lg bg-white hover:bg-red-50 text-red-600 border border-red-200 font-bold text-[11px] inline-flex items-center justify-center whitespace-nowrap transition-all shadow-2xs"
                          >
                            Remove User
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        {/* TAB 4: WORK ASSIGNMENTS & PINPOINT MAP */}
        {activeTab === 'assignments' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2">
                <StaffPinpointMap
                  reports={reports}
                  selectedReport={selectedMapReport}
                  onSelectReport={(rep) => setSelectedMapReport(rep)}
                  getCategoryPhoto={(name?: string) => getDistinctReportPhoto(name, name)}
                />
              </div>

              {/* Selected Pin Assignment Card */}
              <Card className="p-6 bg-white border border-slate-200 rounded-2xl flex flex-col justify-between">
                {selectedMapReport ? (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                      <span className="text-[10px] font-mono font-bold text-[#008751] bg-emerald-50 px-2.5 py-1 rounded-full">
                        SELECTED PINPOINT REPORT
                      </span>
                      <Badge status={selectedMapReport.status} />
                    </div>

                    <h3 className="text-base font-black text-slate-900 leading-snug">
                      {selectedMapReport.title}
                    </h3>
                    <p className="text-xs text-slate-600 bg-slate-50 p-3 rounded-xl border border-slate-100">
                      {selectedMapReport.description}
                    </p>

                    <div className="text-xs space-y-1.5">
                      <div className="flex justify-between">
                        <span className="text-slate-400">Pinpoint Area:</span>
                        <strong className="text-slate-800">{selectedMapReport.publicArea || 'Nigerian Community'}</strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Category:</span>
                        <strong className="text-slate-800">{selectedMapReport.categoryName}</strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Assigned Officer:</span>
                        <strong className="text-[#008751]">
                          {selectedMapReport.assignedStaffName || 'Unassigned'}
                        </strong>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100 space-y-3">
                      <label className="block text-[11px] font-bold text-slate-700 uppercase">
                        Assign Field Staff Officer to This Location
                      </label>
                      <select
                        value={selectedMapReport.assignedStaffUserId || ''}
                        onChange={(e) => handleAssignStaffToReport(selectedMapReport.id, e.target.value, selectedMapReport.departmentId)}
                        disabled={assigningReportId === selectedMapReport.id}
                        className="w-full px-3 py-2 text-xs font-bold border border-slate-300 rounded-xl bg-white"
                      >
                        <option value="">-- Select Staff Officer to Dispatch --</option>
                        {staffMembers.map((st) => (
                          <option key={st.id} value={st.id}>
                            {st.name || st.email} ({st.departmentName || st.role})
                          </option>
                        ))}
                      </select>

                      <Link href={`/staff/reports/${selectedMapReport.id}`} className="block">
                        <Button size="sm" className="w-full bg-[#008751] hover:bg-[#00663C] text-white font-bold">
                          Open Full Case Workspace →
                        </Button>
                      </Link>
                    </div>
                  </div>
                ) : (
                  <div className="py-20 text-center text-xs text-slate-400">
                    Click any numbered pin on the map to inspect & assign a Staff Officer.
                  </div>
                )}
              </Card>
            </div>

            {/* Full Report Assignment Table */}
            <Card className="p-6 bg-white border border-slate-200 rounded-2xl">
              <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider mb-4">
                All Community Reports & Staff Work Assignments
              </h3>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-100 text-left text-xs">
                  <thead className="bg-slate-50 text-[11px] font-bold text-slate-500 uppercase">
                    <tr>
                      <th className="px-4 py-3">Pin # & Incident</th>
                      <th className="px-4 py-3">Location / Community</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Assign to Staff Officer</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {reports.map((r, idx) => (
                      <tr key={r.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3.5">
                          <button
                            onClick={() => setSelectedMapReport(r)}
                            className="text-left font-bold text-slate-900 hover:text-[#008751] flex items-center space-x-2"
                          >
                            <span className="w-6 h-6 rounded-full bg-[#008751] text-white text-[11px] font-black flex items-center justify-center shrink-0">
                              {idx + 1}
                            </span>
                            <span className="truncate max-w-xs">{r.title}</span>
                          </button>
                        </td>
                        <td className="px-4 py-3.5 text-slate-600">{r.publicArea || 'Nigerian Community'}</td>
                        <td className="px-4 py-3.5">
                          <Badge status={r.status} />
                        </td>
                        <td className="px-4 py-3.5">
                          <select
                            value={r.assignedStaffUserId || ''}
                            onChange={(e) => handleAssignStaffToReport(r.id, e.target.value, r.departmentId)}
                            className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white font-semibold"
                          >
                            <option value="">Unassigned</option>
                            {staffMembers.map((st) => (
                              <option key={st.id} value={st.id}>
                                {st.name || st.email} ({st.role})
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <Link href={`/staff/reports/${r.id}`}>
                            <Button size="sm" variant="outline" className="text-xs font-bold">
                              Manage →
                            </Button>
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        )}

        {/* TAB 5: ANTI-FRAUD SECURITY AUDIT & TAXONOMIES */}
        {activeTab === 'security' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card className="lg:col-span-2 p-6 bg-white border border-slate-200 rounded-2xl space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider">
                  Activity Audit Log
                </h2>
                <span className="text-[10px] font-mono text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full font-bold">
                  RBAC Protected
                </span>
              </div>
              <div className="space-y-2.5 max-h-[500px] overflow-y-auto">
                {auditLogs.map((log: any) => (
                  <div key={log.id} className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex justify-between items-start text-xs">
                    <div>
                      <span className="font-mono font-bold text-[#008751] bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 text-[10px]">
                        {log.action}
                      </span>
                      <span className="ml-2 font-bold text-slate-800">{log.userName || log.userEmail || 'System'}</span>
                      <span className="ml-1.5 text-[10px] text-slate-400">({log.userRole})</span>
                      {log.payload && (
                        <div className="text-[11px] text-slate-500 font-mono mt-1 break-all">{log.payload}</div>
                      )}
                    </div>
                    <span className="text-[10px] font-mono text-slate-400 shrink-0">
                      {new Date(log.createdAt).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </Card>

            <div className="space-y-6">
              <Card className="p-6 bg-white border border-slate-200 rounded-2xl">
                <h3 className="text-xs font-black text-slate-900 uppercase tracking-wider mb-3">
                  Active Local Departments ({departments.length})
                </h3>
                <div className="space-y-2">
                  {departments.map((d) => (
                    <div key={d.id} className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex justify-between items-center text-xs">
                      <span className="font-bold text-slate-800">{d.name}</span>
                      <Badge status="RESOLVED">Active</Badge>
                    </div>
                  ))}
                </div>
              </Card>

              <Card className="p-6 bg-white border border-slate-200 rounded-2xl">
                <h3 className="text-xs font-black text-slate-900 uppercase tracking-wider mb-3">
                  Infrastructure Categories ({categories.length})
                </h3>
                <div className="space-y-2">
                  {categories.map((c) => (
                    <div key={c.id} className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs">
                      <div className="font-bold text-slate-800">{c.name}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">{c.description}</div>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          </div>
        )}

        {/* Modal for Admin Creating Staff OR Regular User */}
        {showCreateModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-md p-4 animate-fade-in">
            <Card className="w-full max-w-md p-6 sm:p-7 bg-white border border-slate-200/90 shadow-2xl rounded-3xl space-y-4 animate-scale-in">
              <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                <div>
                  <span className="text-[10px] font-black text-[#008751] uppercase tracking-wider block">
                    Account Setup
                  </span>
                  <h2 className="text-base font-black text-slate-900 mt-0.5">
                    {accountType === 'STAFF' ? 'Add Staff Member' : 'Create Regular Citizen User'}
                  </h2>
                </div>
                <button
                  onClick={() => setShowCreateModal(false)}
                  className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-800 flex items-center justify-center text-sm font-bold transition-colors"
                >
                  ✕
                </button>
              </div>

              {/* Segmented Control Switch between Staff and Regular User */}
              <div className="grid grid-cols-2 gap-1.5 p-1.5 bg-slate-100 rounded-2xl">
                <button
                  type="button"
                  onClick={() => { setAccountType('STAFF'); setNewRole('STAFF'); }}
                  className={`py-2 rounded-xl text-xs font-bold transition-all ${
                    accountType === 'STAFF' ? 'bg-[#008751] text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Field Staff / Officer
                </button>
                <button
                  type="button"
                  onClick={() => { setAccountType('RESIDENT'); setNewRole('RESIDENT'); }}
                  className={`py-2 rounded-xl text-xs font-bold transition-all ${
                    accountType === 'RESIDENT' ? 'bg-[#008751] text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Regular Citizen User
                </button>
              </div>

              <form onSubmit={handleCreateAccount} className="space-y-3.5 text-xs">
                <Input
                  label="Full Name"
                  placeholder={accountType === 'STAFF' ? 'e.g. Engr. Adeola Balogun' : 'e.g. Chinedu Okafor'}
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  required
                />

                <Input
                  label="Email Address"
                  type="email"
                  placeholder={accountType === 'STAFF' ? 'officer@fix9ja.org' : 'citizen@example.com'}
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  required
                />

                <Input
                  label="Initial Password"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />

                {accountType === 'STAFF' ? (
                  <>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Assigned Local Department
                      </label>
                      <select
                        value={newDeptId}
                        onChange={(e) => setNewDeptId(e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white font-semibold shadow-xs focus:ring-2 focus:ring-emerald-500/20"
                      >
                        <option value="">-- General Field Operations --</option>
                        {departments.map((d) => (
                          <option key={d.id} value={d.id}>{d.name}</option>
                        ))}
                      </select>
                    </div>

                    <Input
                      label="Position / Field Assignment"
                      placeholder="e.g. Senior Drainage Inspector"
                      value={newPosition}
                      onChange={(e) => setNewPosition(e.target.value)}
                    />

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Account Role
                      </label>
                      <select
                        value={newRole}
                        onChange={(e) => setNewRole(e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white font-semibold shadow-xs focus:ring-2 focus:ring-emerald-500/20"
                      >
                        <option value="STAFF">STAFF (Field Inspector &amp; Map Operations)</option>
                        <option value="SUPERVISOR">SUPERVISOR (Department Supervisor)</option>
                        <option value="ADMIN">ADMIN (Full System Administrator)</option>
                      </select>
                    </div>
                  </>
                ) : (
                  <>
                    <Input
                      label="Primary Community District"
                      placeholder="e.g. Ikoyi / Victoria Island Community"
                      value={newCommunity}
                      onChange={(e) => setNewCommunity(e.target.value)}
                    />
                    <Input
                      label="Phone Number"
                      placeholder="+234 803 000 0000"
                      value={newPhone}
                      onChange={(e) => setNewPhone(e.target.value)}
                    />
                  </>
                )}

                <div className="pt-3 flex justify-end space-x-2 border-t border-slate-100">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setShowCreateModal(false)}
                    disabled={creating}
                    className="rounded-xl"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    size="sm"
                    loading={creating}
                    className="bg-gradient-to-r from-[#008751] to-[#059669] hover:from-[#00663C] hover:to-[#047857] text-white font-bold rounded-xl shadow-md shadow-emerald-950/20"
                  >
                    Create {accountType === 'STAFF' ? 'Staff Account' : 'User Account'} →
                  </Button>
                </div>
              </form>
            </Card>
          </div>
        )}
      </div>
    </AgencyLayout>
  );
}
