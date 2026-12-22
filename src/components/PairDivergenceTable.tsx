'use client';

import { useEffect, useMemo, useState } from 'react';
import type { PairDivergence } from '@/types/forex';
import { BiasBadge, ConfidenceBadge } from './badges';

const STORAGE_KEY = 'fx-bias-watchlist';

type FilterMode = 'flagged' | 'all';

function PinButton({
  pair,
  pinned,
  onToggle,
}: {
  pair: string;
  pinned: boolean;
  onToggle: (pair: string) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onToggle(pair)}
      aria-pressed={pinned}
      aria-label={pinned ? `Unpin ${pair}` : `Pin ${pair}`}
      className={`rounded-md px-2 py-1 text-sm transition-colors ${
        pinned
          ? 'bg-amber-500/20 text-amber-300 hover:bg-amber-500/30'
          : 'text-zinc-500 hover:bg-zinc-800 hover:text-zinc-300'
      }`}
    >
      {pinned ? '★' : '☆'}
    </button>
  );
}

export function PairDivergenceTable({
  divergences,
}: {
  divergences: PairDivergence[];
}) {
  const [filter, setFilter] = useState<FilterMode>('flagged');
  const [watchlist, setWatchlist] = useState<Set<string>>(new Set());
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) setWatchlist(new Set(JSON.parse(raw) as string[]));
    } catch {
      // ignore malformed storage
    }
    setHydrated(true);
  }, []);

  const togglePin = (pair: string) => {
    setWatchlist((prev) => {
      const next = new Set(prev);
      if (next.has(pair)) next.delete(pair);
      else next.add(pair);
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify([...next]));
      return next;
    });
  };

  const byPair = useMemo(
    () => new Map(divergences.map((d) => [d.pair, d])),
    [divergences],
  );

  const visible = useMemo(
    () =>
      filter === 'flagged'
        ? divergences.filter((d) => d.isFlagged)
        : divergences,
    [divergences, filter],
  );

  const pinnedDivergences = useMemo(
    () =>
      [...watchlist]
        .map((pair) => byPair.get(pair))
        .filter((d): d is PairDivergence => Boolean(d)),
    [watchlist, byPair],
  );

  return (
    <section>
      <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-lg font-semibold text-zinc-100">
          Pair Divergence Table
        </h2>
        <div className="inline-flex rounded-lg border border-zinc-800 bg-zinc-900 p-0.5 text-xs font-medium">
          <button
            type="button"
            onClick={() => setFilter('flagged')}
            className={`rounded-md px-3 py-1.5 transition-colors ${
              filter === 'flagged'
                ? 'bg-zinc-700 text-zinc-100'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Flagged Only (|Spread| ≥ 5)
          </button>
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`rounded-md px-3 py-1.5 transition-colors ${
              filter === 'all'
                ? 'bg-zinc-700 text-zinc-100'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            All 28 Pairs
          </button>
        </div>
      </div>

      {hydrated && pinnedDivergences.length > 0 && (
        <div className="mb-4">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">
            My Watchlist ({pinnedDivergences.length})
          </h3>
          <div className="flex flex-wrap gap-2">
            {pinnedDivergences.map((d) => (
              <div
                key={d.pair}
                className="flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/5 px-3 py-1.5"
              >
                <span className="text-sm font-semibold text-zinc-100">{d.pair}</span>
                <span
                  className={`text-xs font-medium ${
                    d.spread >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {d.spread > 0 ? '+' : ''}
                  {d.spread.toFixed(1)}
                </span>
                <PinButton pair={d.pair} pinned onToggle={togglePin} />
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border border-zinc-800">
        <table className="w-full min-w-[640px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-zinc-800 bg-zinc-900 text-left text-xs uppercase tracking-wide text-zinc-500">
              <th className="px-3 py-2 font-medium">Pair</th>
              <th className="px-3 py-2 font-medium">Spread</th>
              <th className="px-3 py-2 font-medium">Bias</th>
              <th className="px-3 py-2 font-medium">Confidence</th>
              <th className="px-3 py-2 font-medium">Rationale</th>
              <th className="px-3 py-2 font-medium" aria-label="Pin" />
            </tr>
          </thead>
          <tbody>
            {visible.map((d) => (
              <tr
                key={d.pair}
                className={`border-b border-zinc-800/60 last:border-0 ${
                  d.isFlagged ? 'bg-amber-500/[0.03]' : 'bg-zinc-900/40'
                }`}
              >
                <td className="px-3 py-2.5 font-semibold text-zinc-100">{d.pair}</td>
                <td
                  className={`px-3 py-2.5 font-medium tabular-nums ${
                    d.spread >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {d.spread > 0 ? '+' : ''}
                  {d.spread.toFixed(1)}
                </td>
                <td className="px-3 py-2.5">
                  <BiasBadge bias={d.bias} />
                </td>
                <td className="px-3 py-2.5">
                  <ConfidenceBadge confidence={d.confidence} />
                </td>
                <td className="max-w-md px-3 py-2.5 text-xs text-zinc-400">
                  {d.rationale}
                </td>
                <td className="px-3 py-2.5">
                  <PinButton
                    pair={d.pair}
                    pinned={hydrated && watchlist.has(d.pair)}
                    onToggle={togglePin}
                  />
                </td>
              </tr>
            ))}
            {visible.length === 0 && (
              <tr>
                <td
                  colSpan={6}
                  className="px-3 py-8 text-center text-sm text-zinc-500"
                >
                  No flagged pairs right now — fundamentals are broadly aligned.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <p className="mt-2 text-xs text-zinc-500">
        Showing {visible.length} of {divergences.length} pairs · sorted by
        absolute spread, highest first.
      </p>
    </section>
  );
}
