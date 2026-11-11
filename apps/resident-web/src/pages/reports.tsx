import React, { useEffect } from 'react';
import { useRouter } from 'next/router';
import { useAuth } from '../context/AuthContext';
import { Layout } from '../components/Layout';

export default function ReportsIndex() {
  const router = useRouter();
  const { user, isLoading } = useAuth();

  useEffect(() => {
    if (isLoading) return;

    if (!user) {
      router.replace('/auth/signin?redirect=/reports');
      return;
    }

    if (['ADMIN', 'SUPERADMIN', 'STAFF', 'SUPERVISOR', 'MODERATOR'].includes(user.role)) {
      router.replace('/staff/reports');
    } else {
      router.replace('/my-reports');
    }
  }, [user, isLoading, router]);

  return (
    <Layout title="Redirecting to Reports — Fix9ja">
      <div className="py-24 text-center text-xs text-slate-500 font-medium">
        Loading reports according to your clearance...
      </div>
    </Layout>
  );
}
