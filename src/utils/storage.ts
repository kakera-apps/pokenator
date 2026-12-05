import type { DailySaveState, PlayerStats } from '../types/pokemon';

const DAILY_KEY = 'pokenator_daily_v1';
const STATS_KEY = 'pokenator_stats_v1';

const DEFAULT_STATS: PlayerStats = {
  dailyPlayed: 0,
  dailyWon: 0,
  dailyStreak: 0,
  dailyMaxStreak: 0,
  lastDailyWonDate: null,
  freeStreak: 0,
  freeMaxStreak: 0,
  freeTotalWon: 0,
  guessDistribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 },
};

export function loadDailyState(dateKey: string): DailySaveState | null {
  try {
    const raw = localStorage.getItem(DAILY_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DailySaveState;
    if (parsed.dateKey !== dateKey) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveDailyState(state: DailySaveState): void {
  try {
    localStorage.setItem(DAILY_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}

export function loadPlayerStats(): PlayerStats {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) return { ...DEFAULT_STATS, guessDistribution: { ...DEFAULT_STATS.guessDistribution } };
    const parsed = JSON.parse(raw) as Partial<PlayerStats>;
    return {
      ...DEFAULT_STATS,
      ...parsed,
      guessDistribution: {
        ...DEFAULT_STATS.guessDistribution,
        ...(parsed.guessDistribution || {}),
      },
    };
  } catch {
    return { ...DEFAULT_STATS, guessDistribution: { ...DEFAULT_STATS.guessDistribution } };
  }
}

export function savePlayerStats(stats: PlayerStats): void {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    // ignore
  }
}

export function recordGameOutcome(
  current: PlayerStats,
  params: { mode: 'daily' | 'free'; won: boolean; turns: number; dateKey: string }
): PlayerStats {
  const next: PlayerStats = {
    ...current,
    guessDistribution: { ...current.guessDistribution },
  };

  if (params.mode === 'daily') {
    next.dailyPlayed += 1;
    if (params.won) {
      next.dailyWon += 1;
      next.guessDistribution[params.turns] = (next.guessDistribution[params.turns] || 0) + 1;

      // Check consecutive days
      if (current.lastDailyWonDate) {
        const prev = new Date(`${current.lastDailyWonDate}T00:00:00Z`).getTime();
        const curr = new Date(`${params.dateKey}T00:00:00Z`).getTime();
        const diffDays = Math.round((curr - prev) / (24 * 60 * 60 * 1000));
        next.dailyStreak = diffDays === 1 ? current.dailyStreak + 1 : 1;
      } else {
        next.dailyStreak = 1;
      }
      next.dailyMaxStreak = Math.max(next.dailyMaxStreak, next.dailyStreak);
      next.lastDailyWonDate = params.dateKey;
    } else {
      next.dailyStreak = 0;
    }
  } else {
    if (params.won) {
      next.freeTotalWon += 1;
      next.freeStreak += 1;
      next.freeMaxStreak = Math.max(next.freeMaxStreak, next.freeStreak);
    } else {
      next.freeStreak = 0;
    }
  }

  savePlayerStats(next);
  return next;
}
