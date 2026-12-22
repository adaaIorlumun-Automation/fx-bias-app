'use client';

import { useState } from 'react';
import type { CurrencyReport, PillarScores } from '@/types/forex';
import { BiasBadge, ConfidenceBadge } from './badges';

const PILLAR_LABELS: { key: keyof PillarScores; label: string }[] = [
  { key: 'centralBank', label: 'Central Bank' },
  { key: 'inflation', label: 'Inflation' },
  { key: 'labor', label: 'Labor' },
  { key: 'growth', label: 'Growth / PMIs' },
  { key: 'yieldsCot', label: 'Yields / COT' },
];

function scoreColor(score: number): string {
  if (score >= 2) return 'text-emerald-400';
  if (score <= -2) return 'text-rose-400';
  return 'text-zinc-300';
}

function DeltaIndicator({ delta }: { delta: number }) {
  if (delta > 0) {
    return (
      <span className="inline-flex items-center gap-0.5 text-xs font-medium text-emerald-400">
        <span aria-hidden>▲</span> {delta > 0 ? `+${delta.toFixed(1)}` : delta.toFixed(1)}
      </span>
    );
  }
  if (delta < 0) {
    return (
      <span className="inline-flex items-center gap-0.5 text-xs font-medium text-rose-400">
        <span aria-hidden>▼</span> {delta.toFixed(1)}
      </span>
    );
  }
  return <span className="text-xs text-zinc-500">→ 0.0</span>;
}

function PillarBar({ label, value }: { label: string; value: number }) {
  const pct = Math.min(100, Math.abs(value) * 5); // -10..10 -> 0..100%
  const positive = value >= 0;
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="text-zinc-400">{label}</span>
        <span className={scoreColor(value)}>{value > 0 ? `+${value}` : value}</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
        <div
          className={`h-full rounded-full ${positive ? 'bg-emerald-500' : 'bg-rose-500'}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function CurrencyCard({ report, rank }: { report: CurrencyReport; rank: number }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="rounded-xl border border-zinc-800 bg-zinc-900/60">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center gap-3 px-4 py-3 text-left"
        aria-expanded={expanded}
      >
        <span className="w-6 text-sm font-semibold text-zinc-500">{rank}</span>
        <span className="w-10 text-sm font-bold text-zinc-100">{report.currency}</span>
        <span className={`w-14 text-right text-sm font-semibold ${scoreColor(report.totalScore)}`}>
          {report.totalScore > 0 ? `+${report.totalScore}` : report.totalScore.toFixed(1)}
        </span>
        <span className="hidden sm:inline-flex">
          <DeltaIndicator delta={report.scoreDelta} />
        </span>
        <span className="ml-auto flex items-center gap-2">
          <BiasBadge bias={report.bias} />
          <ConfidenceBadge confidence={report.confidence} />
          <span className="text-zinc-500 transition-transform" style={{ transform: expanded ? 'rotate(180deg)' : 'none' }}>
            ▾
          </span>
        </span>
      </button>

      {expanded && (
        <div className="border-t border-zinc-800 px-4 py-4">
          <div className="grid gap-3 sm:grid-cols-2">
            {PILLAR_LABELS.map(({ key, label }) => (
              <PillarBar key={key} label={label} value={report.pillars[key]} />
            ))}
          </div>

          <div className="mt-4">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
              Why this score
            </h4>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-zinc-300">
              {report.whySummary.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>

          <div className="mt-4 rounded-lg border border-amber-500/20 bg-amber-500/5 px-3 py-2">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-amber-400/80">
              Watch event
            </h4>
            <p className="mt-1 text-sm text-amber-100/90">{report.watchEvent}</p>
          </div>

          <p className="mt-3 text-xs text-zinc-500">
            Previous score (7d ago): {report.previousScore.toFixed(1)} · Δ{' '}
            {report.scoreDelta > 0 ? '+' : ''}
            {report.scoreDelta.toFixed(1)}
          </p>
        </div>
      )}
    </div>
  );
}

export function CurrencyLeaderboard({ reports }: { reports: CurrencyReport[] }) {
  const sorted = [...reports].sort((a, b) => b.totalScore - a.totalScore);

  return (
    <section>
      <h2 className="mb-3 text-lg font-semibold text-zinc-100">
        8-Currency Strength Leaderboard
      </h2>
      <div className="grid gap-2">
        {sorted.map((report, i) => (
          <CurrencyCard key={report.currency} report={report} rank={i + 1} />
        ))}
      </div>
    </section>
  );
}
