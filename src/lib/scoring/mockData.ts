import type { CurrencyCode, CurrencyReport, PillarScores } from '@/types/forex';
import {
  calculateWeightedScore,
  getConfidenceLevel,
  getDirectionalBias,
} from './engine';

interface MockCurrencyInput {
  currency: CurrencyCode;
  pillars: PillarScores;
  previousScore: number;
  whySummary: string[];
  watchEvent: string;
}

const MOCK_INPUTS: MockCurrencyInput[] = [
  {
    currency: 'USD',
    pillars: { centralBank: 7, inflation: 4, labor: 3, growth: 4, yieldsCot: 5 },
    previousScore: 4.2,
    whySummary: [
      'The Fed remains in restrictive territory with rates well above neutral, and officials have pushed back on near-term cuts.',
      'US inflation is cooling but still runs above target, keeping policy bias hawkish relative to peers.',
      'The labor market stays resilient with low unemployment, supporting consumer spending and growth.',
    ],
    watchEvent:
      'A dovish surprise at the next FOMC meeting or a sharp downside CPI print could flip the bias to Neutral.',
  },
  {
    currency: 'EUR',
    pillars: { centralBank: -3, inflation: -3, labor: -1, growth: 0, yieldsCot: -1 },
    previousScore: -1.6,
    whySummary: [
      'The ECB has begun cutting rates and signaled a gradual easing path as inflation approaches target.',
      'Eurozone growth is stagnating, limiting the case for a hawkish repricing.',
      'Rate differentials still favor the dollar, weighing on the euro.',
    ],
    watchEvent:
      'A rebound in eurozone PMIs or a hawkish ECB pivot could soften the bearish bias.',
  },
  {
    currency: 'GBP',
    pillars: { centralBank: -5, inflation: -3, labor: -1, growth: -1, yieldsCot: -2 },
    previousScore: -2.4,
    whySummary: [
      'The Bank of England is cutting rates amid weak growth and a cooling labor market.',
      'UK inflation has fallen quickly, removing pressure for restrictive policy.',
      'Sticky services inflation and political uncertainty cap upside for sterling.',
    ],
    watchEvent:
      'A surprise uptick in UK wage growth or CPI could force the BoE to pause cuts and lift the pound.',
  },
  {
    currency: 'JPY',
    pillars: { centralBank: 4, inflation: 1, labor: 1, growth: -1, yieldsCot: 4 },
    previousScore: 1.4,
    whySummary: [
      'The Bank of Japan has exited negative rates and continues gradual hikes, a rare tightening cycle among G10.',
      'Wage growth is picking up, supporting the case for further normalization.',
      'Growth remains fragile and yen intervention risk adds two-way volatility.',
    ],
    watchEvent:
      'A dovish BoJ surprise or risk-off flight into yen could change the bias quickly.',
  },
  {
    currency: 'AUD',
    pillars: { centralBank: -4, inflation: -3, labor: -2, growth: -2, yieldsCot: -3 },
    previousScore: -2.2,
    whySummary: [
      'The RBA has shifted to an easing bias as inflation returns toward target and growth slows.',
      'China-linked demand weakness pressures iron ore prices and the terms of trade.',
      'The labor market is loosening, reducing wage pressure and policy support.',
    ],
    watchEvent:
      'A sharp rebound in Chinese stimulus or commodity prices could stabilize the Aussie.',
  },
  {
    currency: 'NZD',
    pillars: { centralBank: -6, inflation: -4, labor: -2, growth: -2, yieldsCot: -3 },
    previousScore: -3.1,
    whySummary: [
      'The RBNZ is cutting aggressively with one of the most dovish policies in the G10.',
      'Inflation is back inside the target band and the labor market is deteriorating.',
      'NZD remains vulnerable to risk sentiment and dairy auction results.',
    ],
    watchEvent:
      'A hawkish RBNZ surprise or strong migration-driven demand data could trigger a short-covering rally.',
  },
  {
    currency: 'CAD',
    pillars: { centralBank: 1, inflation: 0, labor: 1, growth: 0, yieldsCot: 0 },
    previousScore: 0.4,
    whySummary: [
      'The Bank of Canada is on hold with a balanced stance between inflation and growth risks.',
      'Oil prices provide some support, but the currency tracks the dollar closely.',
      'Mixed domestic data leaves policy direction genuinely uncertain.',
    ],
    watchEvent:
      'A decisive BoC cut or hike, or a large OPEC+ supply decision, could set the next trend.',
  },
  {
    currency: 'CHF',
    pillars: { centralBank: 0, inflation: -1, labor: 0, growth: 0, yieldsCot: 1 },
    previousScore: -0.3,
    whySummary: [
      'The SNB has cut rates to support growth, with inflation low and stable.',
      'The franc retains its safe-haven bid during risk-off episodes.',
      'Low yields limit carry appeal but intervention risk is ever-present.',
    ],
    watchEvent:
      'SNB intervention rhetoric or a shift in global risk sentiment can swing CHF quickly.',
  },
];

export function buildCurrencyReport(input: MockCurrencyInput): CurrencyReport {
  const totalScore = calculateWeightedScore(input.pillars);
  return {
    currency: input.currency,
    totalScore,
    previousScore: input.previousScore,
    scoreDelta: Math.round((totalScore - input.previousScore) * 10) / 10,
    pillars: input.pillars,
    bias: getDirectionalBias(totalScore),
    confidence: getConfidenceLevel(input.pillars),
    whySummary: input.whySummary,
    watchEvent: input.watchEvent,
  };
}

export const MOCK_CURRENCY_REPORTS: CurrencyReport[] = MOCK_INPUTS.map(
  buildCurrencyReport,
);
