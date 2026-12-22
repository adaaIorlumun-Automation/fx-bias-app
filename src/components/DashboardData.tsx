import { connection } from 'next/server';
import { CurrencyLeaderboard } from './CurrencyLeaderboard';
import { Header } from './Header';
import { PairDivergenceTable } from './PairDivergenceTable';
import { MOCK_CURRENCY_REPORTS } from '@/lib/scoring/mockData';
import { generatePairDivergences } from '@/lib/scoring/engine';
import { fetchLatestScores } from '@/lib/db/scores';

export async function DashboardData() {
  await connection();

  const latest = await fetchLatestScores();
  const reports = latest?.reports ?? MOCK_CURRENCY_REPORTS;
  const dataSource = latest ? 'live' : 'mock';

  const divergences = generatePairDivergences(reports);
  const flaggedCount = divergences.filter((d) => d.isFlagged).length;

  return (
    <div className="flex flex-col gap-8">
      <Header
        flaggedCount={flaggedCount}
        totalPairs={divergences.length}
        dataSource={dataSource}
        updatedAt={latest?.recordedAt ?? null}
      />
      <CurrencyLeaderboard reports={reports} />
      <PairDivergenceTable divergences={divergences} />
    </div>
  );
}
