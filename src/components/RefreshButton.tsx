'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

type Status =
  | { kind: 'idle' }
  | { kind: 'syncing' }
  | { kind: 'ok'; message: string }
  | { kind: 'error'; message: string };

export function RefreshButton() {
  const router = useRouter();
  const [status, setStatus] = useState<Status>({ kind: 'idle' });

  const handle = async () => {
    setStatus({ kind: 'syncing' });
    try {
      const res = await fetch('/api/sync-now', { method: 'POST' });
      const data = (await res.json()) as {
        ok?: boolean;
        liveCurrencies?: number;
        macroEventsSaved?: number;
        error?: string;
      };
      if (res.ok && data.ok) {
        setStatus({
          kind: 'ok',
          message: `Synced ${data.liveCurrencies ?? 0} live currencies, ${data.macroEventsSaved ?? 0} events.`,
        });
        router.refresh();
      } else {
        setStatus({
          kind: 'error',
          message: data.error ?? `Sync failed (${res.status}).`,
        });
      }
    } catch (err) {
      setStatus({
        kind: 'error',
        message: err instanceof Error ? err.message : 'Network error.',
      });
    }
  };

  return (
    <div className="flex flex-col gap-1.5">
      <button
        type="button"
        disabled={status.kind === 'syncing'}
        onClick={handle}
        className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {status.kind === 'syncing' ? 'Syncing…' : 'Refresh Live Data'}
      </button>
      {status.kind === 'ok' && (
        <p className="text-xs text-emerald-400" role="status">
          {status.message}
        </p>
      )}
      {status.kind === 'error' && (
        <p className="text-xs text-rose-400" role="status">
          {status.message}
        </p>
      )}
    </div>
  );
}
