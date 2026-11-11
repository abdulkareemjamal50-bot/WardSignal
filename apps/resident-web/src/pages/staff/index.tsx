import { useEffect } from 'react';
import { useRouter } from 'next/router';

export default function StaffIndexPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/staff/dashboard');
  }, [router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-900 text-white text-xs font-semibold">
      <div className="flex items-center space-x-2">
        <div className="w-4 h-4 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" />
        <span>Loading Staff Workspace...</span>
      </div>
    </div>
  );
}
