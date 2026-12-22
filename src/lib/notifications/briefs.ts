import { generatePairDivergences } from '@/lib/scoring/engine';
import { MOCK_CURRENCY_REPORTS } from '@/lib/scoring/mockData';
import { formatDailyBrief, formatWeeklyBrief } from './formatters';
import { sendTelegramMessage, type TelegramResult } from './telegram';
import { logAlert, fetchLatestScores } from '@/lib/db/scores';

type BriefKind = 'daily' | 'weekly';

async function runBrief(kind: BriefKind): Promise<TelegramResult> {
  // Prefer the latest Supabase snapshot; fall back to mock data.
  const latest = await fetchLatestScores();
  const reports = latest?.reports ?? MOCK_CURRENCY_REPORTS;
  const pairs = generatePairDivergences(reports);
  const text =
    kind === 'daily'
      ? formatDailyBrief(reports, pairs)
      : formatWeeklyBrief(reports, pairs);

  const result = await sendTelegramMessage(text);
  await logAlert(kind, text, result.ok ? 'sent' : 'failed');

  return result;
}

export function sendDailyBrief(): Promise<TelegramResult> {
  return runBrief('daily');
}

export function sendWeeklyBrief(): Promise<TelegramResult> {
  return runBrief('weekly');
}
