import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  fetchWeeklyCalendar,
  filterRelevantEvents,
  selectWatchEvents,
  toMacroEventRows,
  type CalendarEvent,
} from './calendar';

function event(
  title: string,
  country: string,
  date: string,
  impact = 'High',
): CalendarEvent {
  return { title, country, date, impact, forecast: 3.2, previous: 3.0 };
}

const NOW = new Date('2026-12-22T12:00:00Z');

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('filterRelevantEvents', () => {
  it('keeps only High-impact events for our 8 currencies', () => {
    const events = [
      event('US CPI', 'USD', '2026-12-23T13:30:00Z'),
      event('UK GDP', 'GBP', '2026-12-24T09:00:00Z', 'Medium'),
      event('JP Rate', 'JPY', '2026-12-23T03:00:00Z'),
      event('CN GDP', 'CNY', '2026-12-23T02:00:00Z'),
      event('AU CPI', 'AUD', '2026-12-25T00:30:00Z'),
    ];
    const filtered = filterRelevantEvents(events, NOW);
    expect(filtered.map((e) => e.country).sort()).toEqual(['AUD', 'JPY', 'USD']);
  });

  it('excludes events in the past', () => {
    const events = [
      event('Old Event', 'USD', '2026-12-20T13:30:00Z'),
      event('New Event', 'USD', '2026-12-23T13:30:00Z'),
    ];
    const filtered = filterRelevantEvents(events, NOW);
    expect(filtered).toHaveLength(1);
    expect(filtered[0].title).toBe('New Event');
  });
});

describe('selectWatchEvents', () => {
  it('picks the next upcoming High-impact event per currency', () => {
    const events = [
      event('US CPI', 'USD', '2026-12-24T13:30:00Z'),
      event('US PPI', 'USD', '2026-12-23T13:30:00Z'),
      event('JP Rate Decision', 'JPY', '2026-12-23T03:00:00Z'),
    ];
    const watch = selectWatchEvents(events);
    expect(watch.get('USD')).toContain('US PPI');
    expect(watch.get('JPY')).toContain('JP Rate Decision');
    expect(watch.has('EUR')).toBe(false);
  });
});

describe('toMacroEventRows', () => {
  it('maps filtered events to macro_events rows', () => {
    const rows = toMacroEventRows([
      event('US CPI', 'USD', '2026-12-23T13:30:00Z'),
      event('UK GDP', 'GBP', '2026-12-24T09:00:00Z', 'Low'),
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      currency: 'USD',
      indicator: 'US CPI',
      impact: 'High',
      forecast: 3.2,
      previous: 3.0,
    });
  });
});

describe('fetchWeeklyCalendar', () => {
  it('returns null on non-OK responses (rate limit)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 429 }));
    expect(await fetchWeeklyCalendar()).toBeNull();
  });

  it('returns null when fetch rejects', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network')));
    expect(await fetchWeeklyCalendar()).toBeNull();
  });

  it('parses a valid feed', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => [
          {
            title: 'US CPI m/m',
            country: 'USD',
            date: '2026-12-23T13:30:00Z',
            impact: 'High',
            forecast: '0.2',
            previous: '0.3',
          },
        ],
      }),
    );
    const events = await fetchWeeklyCalendar();
    expect(events).toHaveLength(1);
    expect(events![0].forecast).toBe(0.2);
    expect(events![0].previous).toBe(0.3);
  });
});
