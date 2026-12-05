import type { GuessEntry, Pokemon } from '../types/pokemon';
import { MAX_TURNS } from './constants';

export function getArtworkUrl(id: number): string {
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`;
}

/**
 * Convert hiragana to katakana and normalize spaces/case for forgiving Japanese search.
 */
export function normalizeKana(input: string): string {
  return input
    .trim()
    .replace(/[\u3041-\u3096]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) + 0x60))
    .replace(/[Ａ-Ｚａ-ｚ０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/[\s　]/g, '')
    .toLowerCase();
}

export function searchPokemon(
  query: string,
  pool: Pokemon[],
  guessedIds: Set<number>,
  limit = 8
): Pokemon[] {
  const norm = normalizeKana(query);
  if (!norm) return [];

  const startsWith: Pokemon[] = [];
  const includes: Pokemon[] = [];

  for (const p of pool) {
    if (guessedIds.has(p.id)) continue;
    const target = normalizeKana(p.name);
    if (target.startsWith(norm)) {
      startsWith.push(p);
    } else if (target.includes(norm)) {
      includes.push(p);
    }
  }

  return [...startsWith, ...includes].slice(0, limit);
}

/**
 * Return current date string in JST (YYYY-MM-DD).
 */
export function getJstDateKey(date = new Date()): string {
  const jstMs = date.getTime() + 9 * 60 * 60 * 1000;
  const jst = new Date(jstMs);
  const y = jst.getUTCFullYear();
  const m = String(jst.getUTCMonth() + 1).padStart(2, '0');
  const d = String(jst.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDailyNumber(dateKey: string): number {
  const epoch = Date.UTC(2026, 0, 1);
  const [y, m, d] = dateKey.split('-').map(Number);
  const current = Date.UTC(y, m - 1, d);
  const diffDays = Math.floor((current - epoch) / (24 * 60 * 60 * 1000));
  return Math.max(1, diffDays + 1);
}

/**
 * Deterministic hash (FNV-1a + mulberry32) for daily Pokemon selection.
 */
function seededRandom(seedStr: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let t = (h + 0x6d2b79f5) >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function pickDailyPokemon(allPokemon: Pokemon[], dateKey: string): Pokemon {
  const r = seededRandom(`pokenator-daily-${dateKey}`);
  const idx = Math.floor(r * allPokemon.length);
  return allPokemon[idx];
}

export function pickRandomPokemon(pool: Pokemon[], excludeId?: number): Pokemon {
  const candidates = excludeId && pool.length > 1 ? pool.filter((p) => p.id !== excludeId) : pool;
  const idx = Math.floor(Math.random() * candidates.length);
  return candidates[idx];
}

export function evaluateGuess(guess: Pokemon, target: Pokemon): GuessEntry {
  return {
    kind: 'guess',
    pokemon: guess,
    isCorrect: guess.id === target.id,
  };
}

export function createSkipEntry(): GuessEntry {
  return {
    kind: 'skip',
    isCorrect: false,
  };
}

export function buildShareText(params: {
  mode: 'daily' | 'free';
  dateKey: string;
  entries: GuessEntry[];
  won: boolean;
  targetName: string;
}): string {
  const { mode, dateKey, entries, won } = params;
  const header =
    mode === 'daily'
      ? `POKÉNATOR #${getDailyNumber(dateKey)} (${won ? entries.length : 'X'}/${MAX_TURNS})`
      : `POKÉNATOR フリー (${won ? entries.length : 'X'}/${MAX_TURNS})`;

  const boxes = Array.from({ length: MAX_TURNS }, (_, i) => {
    const entry = entries[i];
    if (!entry) return '⬜';
    if (entry.isCorrect) return '🟩';
    if (entry.kind === 'skip') return '⬛';
    return '🟥';
  }).join('');

  return `${header}\n${boxes}\n#Pokenator #ポケモンクイズ`;
}
