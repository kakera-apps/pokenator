export interface Pokemon {
  id: number;
  name: string;
  gen: number;
  types: string[];
  stats: [number, number, number, number, number, number];
  bst: number;
  ev: string;
  abilities: string[];
  hiddenAbility: string | null;
  height: number;
  weight: number;
  captureRate: number;
  growthRate: string;
  eggGroups: string[];
  genus: string;
  flavorText: string;
  moves: string[];
  encounters: string[];
  evoStage: string;
  isLegendary: boolean;
  isMythical: boolean;
}

export interface GuessEntry {
  kind: 'guess' | 'skip';
  pokemon?: Pokemon;
  isCorrect: boolean;
}

export type GameMode = 'daily' | 'free';
export type GameStatus = 'playing' | 'won' | 'lost';

export interface DailySaveState {
  dateKey: string;
  targetId: number;
  entries: Array<{ kind: 'guess'; pokemonId: number } | { kind: 'skip' }>;
  status: GameStatus;
}

export interface PlayerStats {
  dailyPlayed: number;
  dailyWon: number;
  dailyStreak: number;
  dailyMaxStreak: number;
  lastDailyWonDate: string | null;
  freeStreak: number;
  freeMaxStreak: number;
  freeTotalWon: number;
  guessDistribution: Record<number, number>;
}
