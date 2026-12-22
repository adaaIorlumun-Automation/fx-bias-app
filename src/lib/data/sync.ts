import type { CurrencyCode, CurrencyReport } from '@/types/forex';
import {
  calculateWeightedScore,
  getConfidenceLevel,
  getDirectionalBias,
} from '@/lib/scoring/engine';
import { MOCK_CURRENCY_REPORTS } from '@/lib/scoring/mockData';
import {
  fetchLatestScoreTotals,
  saveMacroEvents,
  saveScoreSnapshots,
} from '@/lib/db/scores';
import { fetchFredMacro } from './fred';
import {
  fetchWeeklyCalendar,
  selectWatchEvents,
  toMacroEventRows,
} from './calendar';

export interface SyncResult {
  ok: boolean;
  liveCurrencies: number;
  macroEventsSaved: number;
  snapshotSaved: boolean;
  error?: string;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

export async function runSync(): Promise<SyncResult> {
  const errors: string[] = [];

  const [macroMap, calendarEvents, prevTotals] = await Promise.all([
    fetchFredMacro(),
    fetchWeeklyCalendar(),
    fetchLatestScoreTotals(),
  ]);

  const liveCount = [...macroMap.values()].filter((m) => m.hasData).length;
  if (liveCount === 0 && !calendarEvents) {
    return {
      ok: false,
      liveCurrencies: 0,
      macroEventsSaved: 0,
      snapshotSaved: false,
      error: 'No live data sources available (FRED key missing or all feeds down).',
    };
  }

  const watchEvents = calendarEvents
    ? selectWatchEvents(calendarEvents)
    : new Map<CurrencyCode, string>();

  const mockByCurrency = new Map(
    MOCK_CURRENCY_REPORTS.map((r) => [r.currency, r]),
  );

  const reports: CurrencyReport[] = MOCK_CURRENCY_REPORTS.map((mock) => {
    const code = mock.currency;
    const live = macroMap.get(code);
    const hasLive = live?.hasData ?? false;

    const pillars = hasLive ? live!.pillars : mock.pillars;
    const totalScore = calculateWeightedScore(pillars);
    const previousScore = prevTotals?.get(code) ?? mock.previousScore;

    return {
      currency: code,
      totalScore,
      previousScore,
      scoreDelta: round1(totalScore - previousScore),
      pillars,
      bias: getDirectionalBias(totalScore),
      confidence: getConfidenceLevel(pillars),
      whySummary: hasLive ? live!.whySummary : mock.whySummary,
      watchEvent: watchEvents.get(code) ?? mock.watchEvent,
    };
  });

  let snapshotSaved = false;
  try {
    await saveScoreSnapshots(reports);
    snapshotSaved = true;
  } catch (err) {
    errors.push(
      `score snapshot failed: ${err instanceof Error ? err.message : String(err)}`,
    );
  }

  let macroEventsSaved = 0;
  if (calendarEvents) {
    const rows = toMacroEventRows(calendarEvents);
    macroEventsSaved = rows.length;
    try {
      await saveMacroEvents(rows);
    } catch (err) {
      errors.push(
        `macro events save failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  return {
    ok: errors.length === 0,
    liveCurrencies: liveCount,
    macroEventsSaved,
    snapshotSaved,
    error: errors.length > 0 ? errors.join('; ') : undefined,
  };
}
