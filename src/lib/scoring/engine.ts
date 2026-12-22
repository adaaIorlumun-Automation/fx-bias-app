import type {
  ConfidenceLevel,
  CurrencyCode,
  CurrencyReport,
  DirectionalBias,
  PairDivergence,
  PillarScores,
} from '@/types/forex';

const WEIGHTS = {
  centralBank: 0.35,
  inflation: 0.25,
  labor: 0.2,
  growth: 0.15,
  yieldsCot: 0.05,
} as const;

/** Market-convention priority order: earlier currencies are the base in a pair. */
const CURRENCY_PRIORITY: CurrencyCode[] = [
  'EUR',
  'GBP',
  'AUD',
  'NZD',
  'USD',
  'CAD',
  'CHF',
  'JPY',
];

export function calculateWeightedScore(pillars: PillarScores): number {
  const score =
    pillars.centralBank * WEIGHTS.centralBank +
    pillars.inflation * WEIGHTS.inflation +
    pillars.labor * WEIGHTS.labor +
    pillars.growth * WEIGHTS.growth +
    pillars.yieldsCot * WEIGHTS.yieldsCot;
  return Math.min(10, Math.max(-10, Math.round(score * 10) / 10));
}

export function getDirectionalBias(score: number): DirectionalBias {
  if (score >= 6) return 'Strongly Bullish';
  if (score >= 2) return 'Bullish';
  if (score > -2) return 'Neutral';
  if (score > -6) return 'Bearish';
  return 'Strongly Bearish';
}

function signOf(value: number): -1 | 0 | 1 {
  if (value > 0) return 1;
  if (value < 0) return -1;
  return 0;
}

export function getConfidenceLevel(pillars: PillarScores): ConfidenceLevel {
  const core = [pillars.centralBank, pillars.inflation, pillars.labor];
  const signs = core.map(signOf).filter((s) => s !== 0);

  if (signs.length === 3 && signs.every((s) => s === signs[0])) {
    return 'High';
  }

  const hasPositive = signs.includes(1);
  const hasNegative = signs.includes(-1);
  if (hasPositive && hasNegative) {
    const maxAbs = Math.max(...core.map(Math.abs));
    if (maxAbs >= 5) return 'Low';
  }

  return 'Moderate';
}

function buildPairList(): [CurrencyCode, CurrencyCode][] {
  const pairs: [CurrencyCode, CurrencyCode][] = [];
  for (let i = 0; i < CURRENCY_PRIORITY.length; i++) {
    for (let j = i + 1; j < CURRENCY_PRIORITY.length; j++) {
      pairs.push([CURRENCY_PRIORITY[i], CURRENCY_PRIORITY[j]]);
    }
  }
  return pairs;
}

export function generatePairDivergences(
  reports: CurrencyReport[],
): PairDivergence[] {
  const byCurrency = new Map(reports.map((r) => [r.currency, r]));
  const divergences: PairDivergence[] = [];

  for (const [base, quote] of buildPairList()) {
    const baseReport = byCurrency.get(base);
    const quoteReport = byCurrency.get(quote);
    if (!baseReport || !quoteReport) continue;

    const spread =
      Math.round((baseReport.totalScore - quoteReport.totalScore) * 10) / 10;
    const bias = getDirectionalBias(spread);
    const confidence = getConfidenceLevel(baseReport.pillars);

    divergences.push({
      pair: `${base}/${quote}`,
      base,
      quote,
      spread,
      bias,
      confidence,
      isFlagged: Math.abs(spread) >= 5,
      rationale: `${base} scores ${baseReport.totalScore} vs ${quote} at ${quoteReport.totalScore} (spread ${spread}).`,
    });
  }

  return divergences.sort((a, b) => Math.abs(b.spread) - Math.abs(a.spread));
}
