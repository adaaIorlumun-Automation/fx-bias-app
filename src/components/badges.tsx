import type { ConfidenceLevel, DirectionalBias } from '@/types/forex';

const BIAS_STYLES: Record<DirectionalBias, string> = {
  'Strongly Bullish': 'bg-emerald-500/15 text-emerald-400 ring-emerald-500/40',
  Bullish: 'bg-emerald-500/10 text-emerald-300 ring-emerald-500/30',
  Neutral: 'bg-zinc-500/10 text-zinc-300 ring-zinc-500/30',
  Bearish: 'bg-rose-500/10 text-rose-300 ring-rose-500/30',
  'Strongly Bearish': 'bg-rose-500/15 text-rose-400 ring-rose-500/40',
};

const CONFIDENCE_STYLES: Record<ConfidenceLevel, string> = {
  High: 'bg-sky-500/15 text-sky-300 ring-sky-500/40',
  Moderate: 'bg-amber-500/10 text-amber-300 ring-amber-500/30',
  Low: 'bg-zinc-500/10 text-zinc-400 ring-zinc-500/30',
};

export function BiasBadge({ bias }: { bias: DirectionalBias }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${BIAS_STYLES[bias]}`}
    >
      {bias}
    </span>
  );
}

export function ConfidenceBadge({ confidence }: { confidence: ConfidenceLevel }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${CONFIDENCE_STYLES[confidence]}`}
    >
      {confidence}
    </span>
  );
}
