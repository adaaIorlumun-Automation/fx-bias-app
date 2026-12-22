import type { CurrencyReport, PairDivergence } from '@/types/forex';

function fmtScore(score: number): string {
  return `${score > 0 ? '+' : ''}${score.toFixed(1)}`;
}

function fmtDelta(delta: number): string {
  return `${delta > 0 ? '+' : ''}${delta.toFixed(1)}`;
}

export function formatWeeklyBrief(
  reports: CurrencyReport[],
  pairs: PairDivergence[],
): string {
  const lines: string[] = ['Weekly FX Fundamental Brief', ''];

  lines.push('Currency Strength Ranking (strongest to weakest):');
  const ranking = [...reports].sort((a, b) => b.totalScore - a.totalScore);
  ranking.forEach((r, i) => {
    lines.push(
      `  ${i + 1}. ${r.currency}  ${fmtScore(r.totalScore)}  (7d ${fmtDelta(r.scoreDelta)})  ${r.bias}`,
    );
  });

  lines.push('', 'Top Divergences (|spread| >= 5):');
  const flagged = pairs
    .filter((p) => p.isFlagged)
    .sort((a, b) => Math.abs(b.spread) - Math.abs(a.spread))
    .slice(0, 3);
  if (flagged.length === 0) {
    lines.push('  None — no pair spreads currently exceed the flag threshold.');
  } else {
    for (const p of flagged) {
      lines.push(
        `  ${p.pair}  spread ${fmtScore(p.spread)}  ${p.bias} (${p.confidence})`,
      );
      lines.push(`    ${p.rationale}`);
    }
  }

  lines.push('', 'Watch Events This Week:');
  for (const r of ranking) {
    lines.push(`  ${r.currency}: ${r.watchEvent}`);
  }

  return lines.join('\n');
}

export function formatDailyBrief(
  reports: CurrencyReport[],
  pairs: PairDivergence[],
): string {
  const lines: string[] = ['Daily FX Bias Update', ''];

  const movers = reports.filter((r) => r.scoreDelta !== 0);

  if (movers.length === 0) {
    lines.push('No fundamental shifts in the last 24h.');
    return lines.join('\n');
  }

  lines.push('Score Changes:');
  for (const r of movers) {
    lines.push(
      `  ${r.currency}: ${fmtScore(r.previousScore)} → ${fmtScore(r.totalScore)} (Δ ${fmtDelta(r.scoreDelta)})  ${r.bias} (${r.confidence})`,
    );
    for (const reason of r.whySummary) {
      lines.push(`    - ${reason}`);
    }
  }

  const moverCodes = new Set(movers.map((m) => m.currency));
  const affected = pairs.filter(
    (p) =>
      p.isFlagged && (moverCodes.has(p.base) || moverCodes.has(p.quote)),
  );

  lines.push('', 'Flagged Pairs Affected:');
  if (affected.length === 0) {
    lines.push('  None — no flagged pairs involve the currencies that moved.');
  } else {
    for (const p of affected) {
      lines.push(
        `  ${p.pair}  spread ${fmtScore(p.spread)}  ${p.bias} (${p.confidence})`,
      );
      lines.push(`    ${p.rationale}`);
    }
  }

  return lines.join('\n');
}
