import { RefreshButton } from './RefreshButton';
import { TestAlertButtons } from './TestAlertButtons';

interface HeaderProps {
  flaggedCount: number;
  totalPairs: number;
  dataSource: 'live' | 'mock';
  updatedAt: string | null;
}

function formatTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function Header({
  flaggedCount,
  totalPairs,
  dataSource,
  updatedAt,
}: HeaderProps) {
  const isLive = dataSource === 'live';

  return (
    <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-50">
          FX Fundamental Bias
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Daily currency strength &amp; pair divergence — fundamentals only.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <span className="inline-flex items-center rounded-full bg-zinc-800 px-3 py-1 text-xs font-medium text-zinc-300 ring-1 ring-inset ring-zinc-700">
          Fundamentals Only
        </span>
        <span
          className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-medium ring-1 ring-inset ${
            isLive
              ? 'bg-emerald-500/10 text-emerald-300 ring-emerald-500/30'
              : 'bg-amber-500/10 text-amber-300 ring-amber-500/30'
          }`}
          title={updatedAt ? `Last updated ${formatTimestamp(updatedAt)}` : undefined}
        >
          {isLive
            ? `Live Data${updatedAt ? ` · ${formatTimestamp(updatedAt)}` : ''}`
            : 'Mock Data Fallback'}
        </span>
        <span className="inline-flex items-center rounded-full bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-300 ring-1 ring-inset ring-amber-500/30">
          {flaggedCount} / {totalPairs} pairs flagged
        </span>
      </div>
      <div className="flex flex-wrap items-start gap-2">
        <RefreshButton />
        <TestAlertButtons />
      </div>
    </header>
  );
}
