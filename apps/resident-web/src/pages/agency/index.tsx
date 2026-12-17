import { useEffect } from 'react';
import { useRouter } from 'next/router';
import { useAuth } from '../../context/AuthContext';

export default function AgencyIndexPage() {
  const router = useRouter();
  const { user, isLoading, isAdmin, isStaffOrAdmin } = useAuth();

  useEffect(() => {
    if (isLoading) return;
    if (!user) {
      router.replace('/auth/signin?redirect=/agency/dashboard');
      return;
    }
    if (!isStaffOrAdmin) {
      router.replace('/resident/dashboard?error=unauthorized_agency_route');
      return;
    }
    router.replace(isAdmin ? '/agency/admin' : '/agency/dashboard');
  }, [isLoading, user, isAdmin, isStaffOrAdmin, router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-900 text-white text-xs font-semibold">
      <div className="flex items-center space-x-2">
        <div className="w-4 h-4 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" />
        <span>Loading Agency Workspace...</span>
      </div>
    </div>
  );
}
