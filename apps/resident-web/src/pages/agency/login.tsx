import { useEffect } from 'react';
import { useRouter } from 'next/router';

export default function AgencyLoginRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/auth/signin');
  }, [router]);

  return null;
}
