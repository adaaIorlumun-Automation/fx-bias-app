import type {
  ConfidenceLevel,
  CurrencyCode,
  CurrencyReport,
  DirectionalBias,
  PillarScores,
} from '@/types/forex';
import { getSupabase } from './supabase';

interface ScoreRow {
  currency: string;
  total_score: number;
  previous_score: number;
  score_delta: number;
  pillars: PillarScores;
  bias: string;
  confidence: string;
  why_summary: string[];
  watch_event: string;
  recorded_at: string;
}

const CURRENCY_CODES: CurrencyCode[] = [
  'USD',
  'EUR',
  'GBP',
  'JPY',
  'AUD',
  'NZD',
  'CAD',
  'CHF',
];

/** Persist a batch of currency score snapshots (one row per currency). */
export async function saveScoreSnapshots(
  reports: CurrencyReport[],
): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) return;

  const rows = reports.map((r) => ({
    currency: r.currency,
    total_score: r.totalScore,
    previous_score: r.previousScore,
    score_delta: r.scoreDelta,
    pillars: r.pillars,
    bias: r.bias,
    confidence: r.confidence,
    why_summary: r.whySummary,
    watch_event: r.watchEvent,
  }));

  const { error } = await supabase.from('currency_scores').insert(rows);
  if (error) {
    console.error('[db] Failed to save score snapshots:', error.message);
  }
}

export interface LatestScoresResult {
  reports: CurrencyReport[];
  recordedAt: string | null;
}

/**
 * Fetch the latest snapshot for each of the 8 currencies.
 * Returns null when Supabase is not configured, the table is empty,
 * or fewer than 8 currencies have snapshots — callers should fall back
 * to mock data in that case.
 */
export async function fetchLatestScores(): Promise<LatestScoresResult | null> {
  const supabase = getSupabase();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('currency_scores')
    .select(
      'currency, total_score, previous_score, score_delta, pillars, bias, confidence, why_summary, watch_event, recorded_at',
    )
    .order('recorded_at', { ascending: false })
    .limit(200);

  if (error) {
    console.error('[db] Failed to fetch latest scores:', error.message);
    return null;
  }
  if (!data || data.length === 0) return null;

  const latest = new Map<CurrencyCode, ScoreRow>();
  let recordedAt: string | null = null;
  for (const row of data as ScoreRow[]) {
    const code = row.currency as CurrencyCode;
    if (CURRENCY_CODES.includes(code) && !latest.has(code)) {
      latest.set(code, row);
      if (!recordedAt || row.recorded_at > recordedAt) {
        recordedAt = row.recorded_at;
      }
    }
  }
  if (latest.size < CURRENCY_CODES.length) return null;

  const reports = CURRENCY_CODES.map((code) => {
    const row = latest.get(code)!;
    return {
      currency: code,
      totalScore: Number(row.total_score),
      previousScore: Number(row.previous_score),
      scoreDelta: Number(row.score_delta),
      pillars: row.pillars,
      bias: row.bias as DirectionalBias,
      confidence: row.confidence as ConfidenceLevel,
      whySummary: row.why_summary ?? [],
      watchEvent: row.watch_event,
    };
  });

  return { reports, recordedAt };
}

/** Latest total_score per currency, or null when unavailable/empty. */
export async function fetchLatestScoreTotals(): Promise<
  Map<CurrencyCode, number> | null
> {
  const supabase = getSupabase();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('currency_scores')
    .select('currency, total_score, recorded_at')
    .order('recorded_at', { ascending: false })
    .limit(200);

  if (error || !data || data.length === 0) return null;

  const totals = new Map<CurrencyCode, number>();
  for (const row of data as { currency: string; total_score: number }[]) {
    const code = row.currency as CurrencyCode;
    if (CURRENCY_CODES.includes(code) && !totals.has(code)) {
      totals.set(code, Number(row.total_score));
    }
  }
  return totals.size > 0 ? totals : null;
}

export interface MacroEventRow {
  currency: CurrencyCode;
  indicator: string;
  forecast: number | null;
  previous: number | null;
  impact: string;
  released_at: string | null;
}

/** Persist upcoming macro calendar events. Never throws. */
export async function saveMacroEvents(rows: MacroEventRow[]): Promise<void> {
  const supabase = getSupabase();
  if (!supabase || rows.length === 0) return;

  const { error } = await supabase.from('macro_events').insert(
    rows.map((r) => ({
      currency: r.currency,
      indicator: r.indicator,
      forecast: r.forecast,
      previous: r.previous,
      impact: r.impact,
      released_at: r.released_at,
    })),
  );
  if (error) {
    console.error('[db] Failed to save macro events:', error.message);
  }
}

export type AlertLogStatus = 'sent' | 'failed';
export type AlertLogType = 'daily' | 'weekly' | 'test';

/** Log a Telegram alert attempt to alert_logs. Never throws. */
export async function logAlert(
  alertType: AlertLogType,
  message: string,
  status: AlertLogStatus,
): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) return;

  const { error } = await supabase.from('alert_logs').insert({
    alert_type: alertType,
    message,
    status,
  });
  if (error) {
    console.error('[db] Failed to log alert:', error.message);
  }
}
