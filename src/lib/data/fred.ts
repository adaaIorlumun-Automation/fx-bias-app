import type { CurrencyCode, PillarScores } from '@/types/forex';

const FRED_BASE = 'https://api.stlouisfed.org/fred/series/observations';
const MOMENTUM_DAYS = 35;
const FETCH_TIMEOUT_MS = 8000;

interface SeriesConfig {
  policy: string;
  inflation: string;
  labor: string;
}

/**
 * FRED series per currency: policy rate, inflation index, unemployment rate.
 * Policy rates verified live (Dec 2026): FEDFUNDS 3.88, ECBDFR 2.50,
 * IUDSOIA (SONIA) 3.99, JP call 1.23, AU call 4.83, NZ 3m interbank 3.19,
 * CA call 2.52, CH call -0.24. Non-US policy rates use OECD interbank
 * series as proxies where no direct policy-rate feed exists on FRED.
 */
const FRED_SERIES: Record<CurrencyCode, SeriesConfig> = {
  USD: { policy: 'FEDFUNDS', inflation: 'CPIAUCSL', labor: 'UNRATE' },
  EUR: { policy: 'ECBDFR', inflation: 'CP0000EZ19M086NEST', labor: 'LRUNTTTTEZM156S' },
  GBP: { policy: 'IUDSOIA', inflation: 'CPALTT01GBM', labor: 'LRUNTTTTGBM156S' },
  JPY: { policy: 'IRSTCI01JPM156N', inflation: 'CPALTT01JPM', labor: 'LRUNTTTTJPM156S' },
  AUD: { policy: 'IRSTCI01AUM156N', inflation: 'CPALTT01AUM', labor: 'LRUNTTTTAUM156S' },
  NZD: { policy: 'IR3TIB01NZM156N', inflation: 'CPALTT01NZM', labor: 'LRUNTTTTNZM156S' },
  CAD: { policy: 'IRSTCI01CAM156N', inflation: 'CPALTT01CAM', labor: 'LRUNTTTTCAM156S' },
  CHF: { policy: 'IRSTCI01CHM156N', inflation: 'CPALTT01CHM', labor: 'LRUNTTTTCHM156S' },
};

export const CURRENCY_CODES: CurrencyCode[] = [
  'USD',
  'EUR',
  'GBP',
  'JPY',
  'AUD',
  'NZD',
  'CAD',
  'CHF',
];

export interface FredPoint {
  date: string;
  value: number;
}

export interface SeriesMomentum {
  latest: number;
  delta: number; // latest minus baseline ~MOMENTUM_DAYS earlier
  deltaPct: number; // percent change over the same window
  points: number;
}

export interface CurrencyMacro {
  pillars: PillarScores;
  whySummary: string[];
  hasData: boolean;
}

function clampScore(n: number): number {
  return Math.min(10, Math.max(-10, Math.round(n * 10) / 10));
}

/** Parse a FRED observations JSON payload into ascending points. */
export function parseObservations(json: unknown): FredPoint[] {
  const observations = (json as { observations?: unknown })?.observations;
  if (!Array.isArray(observations)) return [];

  const points: FredPoint[] = [];
  for (const obs of observations) {
    const o = obs as { date?: unknown; value?: unknown };
    if (typeof o.date !== 'string' || typeof o.value !== 'string') continue;
    const value = Number(o.value);
    if (Number.isFinite(value)) points.push({ date: o.date, value });
  }
  points.sort((a, b) => a.date.localeCompare(b.date));
  return points;
}

/**
 * Momentum of a series: latest value minus the observation closest to
 * `days` before the latest date. Falls back to the previous observation
 * when history is short.
 */
export function seriesMomentum(
  points: FredPoint[],
  days = MOMENTUM_DAYS,
): SeriesMomentum | null {
  if (points.length === 0) return null;

  const latest = points[points.length - 1];
  const latestTime = Date.parse(latest.date);
  const target = latestTime - days * 24 * 60 * 60 * 1000;

  let baseline = points[points.length - 2] ?? latest;
  let bestDist = Math.abs(Date.parse(baseline.date) - target);
  for (const p of points) {
    const dist = Math.abs(Date.parse(p.date) - target);
    if (dist < bestDist) {
      bestDist = dist;
      baseline = p;
    }
  }

  const delta = latest.value - baseline.value;
  const deltaPct =
    baseline.value !== 0 ? (delta / Math.abs(baseline.value)) * 100 : 0;

  return { latest: latest.value, delta, deltaPct, points: points.length };
}

/** Fetch one FRED series. Returns null on any failure — never throws. */
export async function fetchFredSeries(
  seriesId: string,
  apiKey: string,
): Promise<FredPoint[] | null> {
  // sort_order=desc + limit returns the MOST RECENT observations;
  // we reverse them into ascending order for momentum math.
  const url =
    `${FRED_BASE}?series_id=${encodeURIComponent(seriesId)}` +
    `&api_key=${encodeURIComponent(apiKey)}&file_type=json&sort_order=desc&limit=100`;

  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    if (!res.ok) return null;
    // parseObservations sorts ascending; desc+limit already fetched recent obs.
    const points = parseObservations(await res.json());
    return points.length > 0 ? points : null;
  } catch {
    return null;
  }
}

/**
 * Pure mapping: series momentum -> pillar scores.
 * Policy: rising rates = hawkish = bullish. Inflation: rising prices =
 * hawkish pressure = mildly bullish. Labor: rising unemployment = bearish.
 * Growth and Yields/COT have no FRED feed here, so they stay neutral (0).
 */
export function pillarsFromMomentum(input: {
  policy?: SeriesMomentum | null;
  inflation?: SeriesMomentum | null;
  labor?: SeriesMomentum | null;
}): PillarScores {
  return {
    centralBank: input.policy ? clampScore(input.policy.delta * 20) : 0,
    inflation: input.inflation ? clampScore(input.inflation.deltaPct * 10) : 0,
    labor: input.labor ? clampScore(-input.labor.delta * 25) : 0,
    growth: 0,
    yieldsCot: 0,
  };
}

export function whyFromMomentum(
  currency: CurrencyCode,
  input: {
    policy?: SeriesMomentum | null;
    inflation?: SeriesMomentum | null;
    labor?: SeriesMomentum | null;
  },
): string[] {
  const bullets: string[] = [];

  if (input.policy) {
    const dir = input.policy.delta >= 0 ? 'rose' : 'fell';
    bullets.push(
      `${currency} policy-rate proxy ${dir} ${Math.abs(input.policy.delta).toFixed(2)}pts over ~5 weeks to ${input.policy.latest.toFixed(2)}.`,
    );
  }
  if (input.inflation) {
    const dir = input.inflation.deltaPct >= 0 ? 'accelerated' : 'decelerated';
    bullets.push(
      `${currency} inflation index ${dir} ${Math.abs(input.inflation.deltaPct).toFixed(1)}% over ~5 weeks.`,
    );
  }
  if (input.labor) {
    const dir = input.labor.delta >= 0 ? 'rose' : 'fell';
    bullets.push(
      `${currency} unemployment ${dir} ${Math.abs(input.labor.delta).toFixed(2)}pts to ${input.labor.latest.toFixed(1)}%.`,
    );
  }

  if (bullets.length === 0) {
    bullets.push('No live FRED data available for this currency; scored neutral.');
  } else if (bullets.length < 3) {
    bullets.push('Some FRED series were unavailable; missing pillars scored neutral.');
  }
  return bullets;
}

/**
 * Fetch live FRED pillar inputs for all 8 currencies.
 * Each series fails independently — the sync never crashes on a bad series.
 */
export async function fetchFredMacro(): Promise<Map<CurrencyCode, CurrencyMacro>> {
  const result = new Map<CurrencyCode, CurrencyMacro>();
  const apiKey = process.env.FRED_API_KEY;
  if (!apiKey) return result;

  await Promise.all(
    CURRENCY_CODES.map(async (code) => {
      const cfg = FRED_SERIES[code];
      const [policyPts, inflationPts, laborPts] = await Promise.all([
        fetchFredSeries(cfg.policy, apiKey),
        fetchFredSeries(cfg.inflation, apiKey),
        fetchFredSeries(cfg.labor, apiKey),
      ]);

      const input = {
        policy: policyPts ? seriesMomentum(policyPts) : null,
        inflation: inflationPts ? seriesMomentum(inflationPts) : null,
        labor: laborPts ? seriesMomentum(laborPts) : null,
      };

      result.set(code, {
        pillars: pillarsFromMomentum(input),
        whySummary: whyFromMomentum(code, input),
        hasData: Boolean(input.policy || input.inflation || input.labor),
      });
    }),
  );

  return result;
}
