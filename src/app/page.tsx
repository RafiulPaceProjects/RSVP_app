'use client';

// Server-side redirect() doesn't work with static export.
// Firebase Hosting handles the / → /widget/search redirect via firebase.json.
// This page renders a spinner as a fallback for any direct / visits.
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function Home() {
  const router = useRouter();
  useEffect(() => {
    router.replace('/widget/search');
  }, [router]);

  return (
    <main className="flex justify-center items-center min-h-[100dvh] bg-surface">
      <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
    </main>
  );
}
