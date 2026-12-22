import { Suspense } from 'react';
import { DashboardData } from '@/components/DashboardData';

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 bg-zinc-950 px-4 py-8 text-zinc-100 sm:px-6">
      <Suspense
        fallback={
          <div className="flex flex-col gap-8">
            <div className="h-24 animate-pulse rounded-xl bg-zinc-900" />
            <div className="h-96 animate-pulse rounded-xl bg-zinc-900" />
          </div>
        }
      >
        <DashboardData />
      </Suspense>
    </main>
  );
}
