import type { CurrencyCode } from '@/types/forex';
import { CURRENCY_CODES } from './fred';

const CALENDAR_URL =
  'https://nfs.faireconomy.media/ff_calendar_thisweek.json';
const FETCH_TIMEOUT_MS = 8000;

export interface CalendarEvent {
  title: string;
  country: string;
  date: string;
  impact: string;
  forecast: number | null;
  previous: number | null;
}

function toNumber(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function parseEvents(json: unknown): CalendarEvent[] {
  if (!Array.isArray(json)) return [];
  const events: CalendarEvent[] = [];
  for (const raw of json) {
    const e = raw as Record<string, unknown>;
    if (typeof e.title !== 'string' || typeof e.country !== 'string') continue;
    if (typeof e.date !== 'string' || typeof e.impact !== 'string') continue;
    events.push({
      title: e.title,
      country: e.country,
      date: e.date,
      impact: e.impact,
      forecast: toNumber(e.forecast),
      previous: toNumber(e.previous),
    });
  }
  return events;
}

/**
 * Fetch this week's economic calendar. Returns null on any failure
 * (rate-limit, network, bad payload) so callers can fall back cleanly.
 */
export async function fetchWeeklyCalendar(): Promise<CalendarEvent[] | null> {
  try {
    const res = await fetch(CALENDAR_URL, {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const events = parseEvents(await res.json());
    return events.length > 0 ? events : null;
  } catch {
    return null;
  }
}

/** High-impact, upcoming events for our 8 currencies only. */
export function filterRelevantEvents(
  events: CalendarEvent[],
  now: Date = new Date(),
): CalendarEvent[] {
  const codes = new Set<string>(CURRENCY_CODES);
  return events.filter((e) => {
    if (e.impact !== 'High') return false;
    if (!codes.has(e.country)) return false;
    const t = Date.parse(e.date);
    return Number.isFinite(t) && t >= now.getTime() - 60 * 60 * 1000;
  });
}

function formatEventDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  });
}

/** Next upcoming High-impact event per currency -> watchEvent text. */
export function selectWatchEvents(
  events: CalendarEvent[],
): Map<CurrencyCode, string> {
  const relevant = filterRelevantEvents(events);
  const best = new Map<CurrencyCode, CalendarEvent>();

  for (const e of relevant) {
    const code = e.country as CurrencyCode;
    const current = best.get(code);
    if (!current || Date.parse(e.date) < Date.parse(current.date)) {
      best.set(code, e);
    }
  }

  const result = new Map<CurrencyCode, string>();
  for (const [code, e] of best) {
    result.set(code, `${e.title} — ${formatEventDate(e.date)}`);
  }
  return result;
}

/** All upcoming High-impact events as macro_events rows. */
export function toMacroEventRows(events: CalendarEvent[]) {
  return filterRelevantEvents(events).map((e) => ({
    currency: e.country as CurrencyCode,
    indicator: e.title,
    forecast: e.forecast,
    previous: e.previous,
    impact: e.impact,
    released_at: e.date,
  }));
}
