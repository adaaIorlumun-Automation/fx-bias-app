import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  fetchFredMacro,
  fetchFredSeries,
  parseObservations,
  pillarsFromMomentum,
  seriesMomentum,
  type FredPoint,
} from './fred';

function obs(dates: string[], startValue: number, step: number) {
  return {
    observations: dates.map((date, i) => ({
      date,
      value: String(startValue + i * step),
    })),
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('parseObservations', () => {
  it('parses valid observations and skips missing values', () => {
    const json = {
      observations: [
        { date: '2026-01-01', value: '4.50' },
        { date: '2026-02-01', value: '.' },
        { date: '2026-03-01', value: '4.75' },
      ],
    };
    const points = parseObservations(json);
    expect(points).toEqual([
      { date: '2026-01-01', value: 4.5 },
      { date: '2026-03-01', value: 4.75 },
    ]);
  });

  it('returns [] for malformed payloads', () => {
    expect(parseObservations(null)).toEqual([]);
    expect(parseObservations({})).toEqual([]);
    expect(parseObservations('nope')).toEqual([]);
  });
});

describe('seriesMomentum', () => {
  it('computes delta vs ~35-day baseline', () => {
    // 3 monthly points: Jan 1, Feb 1, Mar 1 -> baseline near Feb 1 for Mar 1 latest? target ~Jan 25 -> closest is Feb 1 or Jan 1
    const points: FredPoint[] = [
      { date: '2026-01-01', value: 4.0 },
      { date: '2026-02-01', value: 4.25 },
      { date: '2026-03-01', value: 4.5 },
    ];
    const m = seriesMomentum(points)!;
    expect(m.latest).toBe(4.5);
    // baseline is the point closest to ~35 days before Mar 1 -> Feb 1 (4.25)
    expect(m.delta).toBeCloseTo(0.25);
  });

  it('falls back to previous observation with short history', () => {
    const points: FredPoint[] = [
      { date: '2026-01-01', value: 5.0 },
      { date: '2026-02-01', value: 5.5 },
    ];
    const m = seriesMomentum(points)!;
    expect(m.delta).toBe(0.5);
  });

  it('returns null for empty series', () => {
    expect(seriesMomentum([])).toBeNull();
  });
});

describe('pillarsFromMomentum', () => {
  it('maps momentum to pillar scores with correct signs', () => {
    const pillars = pillarsFromMomentum({
      policy: { latest: 4.5, delta: 0.25, deltaPct: 5.8, points: 10 },
      inflation: { latest: 120, delta: 0, deltaPct: 0.3, points: 10 },
      labor: { latest: 4.2, delta: 0.2, deltaPct: 5, points: 10 },
    });
    expect(pillars.centralBank).toBe(5); // 0.25 * 20
    expect(pillars.inflation).toBe(3); // 0.3 * 10
    expect(pillars.labor).toBe(-5); // -0.2 * 25
    expect(pillars.growth).toBe(0);
    expect(pillars.yieldsCot).toBe(0);
  });

  it('clamps pillar scores to [-10, 10]', () => {
    const pillars = pillarsFromMomentum({
      policy: { latest: 9, delta: 2, deltaPct: 50, points: 5 },
    });
    expect(pillars.centralBank).toBe(10);
  });

  it('scores missing series as neutral', () => {
    const pillars = pillarsFromMomentum({});
    expect(pillars).toEqual({
      centralBank: 0,
      inflation: 0,
      labor: 0,
      growth: 0,
      yieldsCot: 0,
    });
  });
});

describe('fetchFredSeries', () => {
  it('returns null when fetch rejects', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('timeout')));
    expect(await fetchFredSeries('FEDFUNDS', 'key')).toBeNull();
  });

  it('returns null on non-OK responses', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: false, status: 429 }),
    );
    expect(await fetchFredSeries('FEDFUNDS', 'key')).toBeNull();
  });

  it('parses a successful FRED response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => obs(['2026-01-01', '2026-02-01'], 4.0, 0.25),
      }),
    );
    const points = await fetchFredSeries('FEDFUNDS', 'key');
    expect(points).toHaveLength(2);
    expect(points![1].value).toBe(4.25);
  });
});

describe('fetchFredMacro', () => {
  it('returns an empty map when FRED_API_KEY is missing', async () => {
    vi.stubEnv('FRED_API_KEY', '');
    const map = await fetchFredMacro();
    expect(map.size).toBe(0);
  });

  it('never crashes when every series fails', async () => {
    vi.stubEnv('FRED_API_KEY', 'test-key');
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('down')));
    const map = await fetchFredMacro();
    expect(map.size).toBe(8);
    for (const macro of map.values()) {
      expect(macro.hasData).toBe(false);
      expect(macro.pillars.centralBank).toBe(0);
    }
  });
});
