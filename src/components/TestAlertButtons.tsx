'use client';

import { useState } from 'react';

type AlertType = 'daily' | 'weekly';
type Status = { kind: 'idle' | 'sending' | 'ok' | 'error'; message?: string };

async function sendAlert(type: AlertType): Promise<Status> {
  try {
    const res = await fetch('/api/test-alert', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type }),
    });
    const data = (await res.json()) as { ok?: boolean; error?: string };
    if (res.ok && data.ok) {
      return { kind: 'ok', message: `${type === 'daily' ? 'Daily' : 'Weekly'} alert sent.` };
    }
    return { kind: 'error', message: data.error ?? `Request failed (${res.status}).` };
  } catch (err) {
    return {
      kind: 'error',
      message: err instanceof Error ? err.message : 'Network error.',
    };
  }
}

export function TestAlertButtons() {
  const [daily, setDaily] = useState<Status>({ kind: 'idle' });
  const [weekly, setWeekly] = useState<Status>({ kind: 'idle' });

  const handle = async (type: AlertType, setter: (s: Status) => void) => {
    setter({ kind: 'sending' });
    setter(await sendAlert(type));
  };

  const statusText =
    daily.kind !== 'idle' || weekly.kind !== 'idle'
      ? [
          daily.message && `Daily: ${daily.message}`,
          weekly.message && `Weekly: ${weekly.message}`,
        ]
          .filter(Boolean)
          .join(' · ')
      : null;

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={daily.kind === 'sending' || weekly.kind === 'sending'}
          onClick={() => handle('daily', setDaily)}
          className="rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {daily.kind === 'sending' ? 'Sending…' : 'Send Test Daily Alert'}
        </button>
        <button
          type="button"
          disabled={daily.kind === 'sending' || weekly.kind === 'sending'}
          onClick={() => handle('weekly', setWeekly)}
          className="rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {weekly.kind === 'sending' ? 'Sending…' : 'Send Test Weekly Alert'}
        </button>
      </div>
      {statusText && (
        <p
          className={`text-xs ${
            daily.kind === 'error' || weekly.kind === 'error'
              ? 'text-rose-400'
              : 'text-emerald-400'
          }`}
          role="status"
        >
          {statusText}
        </p>
      )}
    </div>
  );
}
