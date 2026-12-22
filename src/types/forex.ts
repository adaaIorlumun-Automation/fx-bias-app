export type CurrencyCode =
  | 'USD'
  | 'EUR'
  | 'GBP'
  | 'JPY'
  | 'AUD'
  | 'NZD'
  | 'CAD'
  | 'CHF';

/** Each pillar is scored from -10 (strongly bearish) to +10 (strongly bullish). */
export interface PillarScores {
  centralBank: number;
  inflation: number;
  labor: number;
  growth: number;
  yieldsCot: number;
}

export type DirectionalBias =
  | 'Strongly Bullish'
  | 'Bullish'
  | 'Neutral'
  | 'Bearish'
  | 'Strongly Bearish';

export type ConfidenceLevel = 'High' | 'Moderate' | 'Low';

export interface CurrencyReport {
  currency: CurrencyCode;
  totalScore: number;
  previousScore: number;
  scoreDelta: number;
  pillars: PillarScores;
  bias: DirectionalBias;
  confidence: ConfidenceLevel;
  whySummary: string[];
  watchEvent: string;
}

export interface PairDivergence {
  pair: string;
  base: CurrencyCode;
  quote: CurrencyCode;
  spread: number;
  bias: DirectionalBias;
  confidence: ConfidenceLevel;
  isFlagged: boolean;
  rationale: string;
}
