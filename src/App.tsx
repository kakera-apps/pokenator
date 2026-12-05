import { useEffect, useMemo, useState } from 'react';
import confetti from 'canvas-confetti';
import pokemonRaw from './data/pokemon.json';
import type { GameMode, GameStatus, GuessEntry, PlayerStats, Pokemon } from './types/pokemon';
import { ALL_GENS, GEN_INFO, MAX_TURNS } from './utils/constants';
import {
  createSkipEntry,
  evaluateGuess,
  getDailyNumber,
  getJstDateKey,
  pickDailyPokemon,
  pickRandomPokemon,
} from './utils/gameLogic';
import {
  loadDailyState,
  loadPlayerStats,
  recordGameOutcome,
  saveDailyState,
} from './utils/storage';
import { HintBoard } from './components/HintBoard';
import { SearchInput } from './components/SearchInput';
import { GuessHistory } from './components/GuessHistory';
import { ResultPanel } from './components/ResultPanel';
import { HelpModal, StatsModal } from './components/Modals';
import { BarChart2, HelpCircle, SlidersHorizontal } from 'lucide-react';

const ALL_POKEMON = pokemonRaw as Pokemon[];
const POKEMON_BY_ID = new Map<number, Pokemon>(ALL_POKEMON.map((p) => [p.id, p]));

function fireConfetti() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  confetti({
    particleCount: 55,
    spread: 60,
    origin: { y: 0.5 },
    colors: ['#538D4E', '#B59F3B', '#171717'],
  });
}

export function App() {
  const dateKey = useMemo(() => getJstDateKey(), []);
  const dailyNumber = useMemo(() => getDailyNumber(dateKey), [dateKey]);
  const dailyTarget = useMemo(() => pickDailyPokemon(ALL_POKEMON, dateKey), [dateKey]);

  const [mode, setMode] = useState<GameMode>('daily');
  const [selectedGens, setSelectedGens] = useState<number[]>(ALL_GENS);
  const [showFilters, setShowFilters] = useState(false);

  const [dailyEntries, setDailyEntries] = useState<GuessEntry[]>(() => {
    const saved = loadDailyState(dateKey);
    if (!saved || saved.targetId !== dailyTarget.id) return [];
    return saved.entries.map((item) => {
      if (item.kind === 'skip') return createSkipEntry();
      const guessed = POKEMON_BY_ID.get(item.pokemonId);
      return guessed ? evaluateGuess(guessed, dailyTarget) : createSkipEntry();
    });
  });

  const [dailyStatus, setDailyStatus] = useState<GameStatus>(() => {
    const saved = loadDailyState(dateKey);
    if (!saved || saved.targetId !== dailyTarget.id) return 'playing';
    return saved.status;
  });

  const freePool = useMemo(() => {
    const filtered = ALL_POKEMON.filter((p) => selectedGens.includes(p.gen));
    return filtered.length > 0 ? filtered : ALL_POKEMON;
  }, [selectedGens]);

  const [freeTarget, setFreeTarget] = useState<Pokemon>(() => pickRandomPokemon(ALL_POKEMON));
  const [freeEntries, setFreeEntries] = useState<GuessEntry[]>([]);
  const [freeStatus, setFreeStatus] = useState<GameStatus>('playing');

  const [stats, setStats] = useState<PlayerStats>(() => loadPlayerStats());
  const [showHelp, setShowHelp] = useState(false);
  const [showStats, setShowStats] = useState(false);

  const target = mode === 'daily' ? dailyTarget : freeTarget;
  const entries = mode === 'daily' ? dailyEntries : freeEntries;
  const status = mode === 'daily' ? dailyStatus : freeStatus;
  const searchPool = mode === 'daily' ? ALL_POKEMON : freePool;

  const unlockedHints = Math.min(MAX_TURNS, entries.length + 1);
  const guessedIds = useMemo(() => {
    const set = new Set<number>();
    for (const e of entries) {
      if (e.pokemon) set.add(e.pokemon.id);
    }
    return set;
  }, [entries]);

  useEffect(() => {
    saveDailyState({
      dateKey,
      targetId: dailyTarget.id,
      status: dailyStatus,
      entries: dailyEntries.map((e) =>
        e.kind === 'guess' && e.pokemon
          ? { kind: 'guess', pokemonId: e.pokemon.id }
          : { kind: 'skip' }
      ),
    });
  }, [dateKey, dailyTarget.id, dailyEntries, dailyStatus]);

  function commitTurn(newEntry: GuessEntry) {
    if (status !== 'playing') return;

    const nextEntries = [...entries, newEntry];
    let nextStatus: GameStatus = 'playing';

    if (newEntry.isCorrect) {
      nextStatus = 'won';
      fireConfetti();
    } else if (nextEntries.length >= MAX_TURNS) {
      nextStatus = 'lost';
    }

    if (mode === 'daily') {
      setDailyEntries(nextEntries);
      setDailyStatus(nextStatus);
    } else {
      setFreeEntries(nextEntries);
      setFreeStatus(nextStatus);
    }

    if (nextStatus !== 'playing') {
      setStats((prev) =>
        recordGameOutcome(prev, {
          mode,
          won: nextStatus === 'won',
          turns: nextEntries.length,
          dateKey,
        })
      );
    }
  }

  function handleGuess(pokemon: Pokemon) {
    commitTurn(evaluateGuess(pokemon, target));
  }

  function handleSkip() {
    commitTurn(createSkipEntry());
  }

  function startNextFreeGame(nextPool = freePool, excludeId = freeTarget.id) {
    setFreeTarget(pickRandomPokemon(nextPool, excludeId));
    setFreeEntries([]);
    setFreeStatus('playing');
  }

  function toggleGen(gen: number) {
    const exists = selectedGens.includes(gen);
    if (exists && selectedGens.length === 1) return;
    const next = exists
      ? selectedGens.filter((g) => g !== gen)
      : [...selectedGens, gen].sort((a, b) => a - b);
    setSelectedGens(next);
    const nextPool = ALL_POKEMON.filter((p) => next.includes(p.gen));
    startNextFreeGame(nextPool, freeTarget.id);
  }

  function setGenPreset(gens: number[]) {
    setSelectedGens(gens);
    const nextPool = ALL_POKEMON.filter((p) => gens.includes(p.gen));
    startNextFreeGame(nextPool, freeTarget.id);
  }

  return (
    <div className="min-h-screen bg-white text-neutral-900">
      {/* Minimal Wordle-style Header */}
      <header className="border-b border-neutral-200">
        <div className="mx-auto grid h-12 max-w-lg grid-cols-3 items-center px-4">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setMode('daily')}
              className={`rounded px-2 py-1 text-xs font-bold transition ${
                mode === 'daily'
                  ? 'bg-neutral-900 text-white'
                  : 'text-neutral-500 hover:text-neutral-900'
              }`}
            >
              デイリー
            </button>
            <button
              type="button"
              onClick={() => setMode('free')}
              className={`rounded px-2 py-1 text-xs font-bold transition ${
                mode === 'free'
                  ? 'bg-neutral-900 text-white'
                  : 'text-neutral-500 hover:text-neutral-900'
              }`}
            >
              フリー
            </button>
          </div>

          <h1 className="text-center font-['Inter'] text-lg font-black tracking-[0.12em] text-neutral-900">
            POKÉNATOR
          </h1>

          <div className="flex items-center justify-end gap-1">
            <button
              type="button"
              onClick={() => setShowStats(true)}
              aria-label="戦績"
              className="rounded p-1.5 text-neutral-600 transition hover:bg-neutral-100 hover:text-neutral-900"
            >
              <BarChart2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setShowHelp(true)}
              aria-label="遊び方"
              className="rounded p-1.5 text-neutral-600 transition hover:bg-neutral-100 hover:text-neutral-900"
            >
              <HelpCircle className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-lg space-y-5 px-4 pb-16 pt-5">
        {/* Compact Context Bar */}
        <div className="flex items-center justify-between text-xs text-neutral-500">
          {mode === 'daily' ? (
            <span className="font-mono font-bold text-neutral-700">
              DAILY #{dailyNumber}
            </span>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowFilters((v) => !v)}
                className="inline-flex items-center gap-1 font-bold text-neutral-700 hover:text-neutral-900"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>
                  出題世代:{' '}
                  {selectedGens.length === ALL_GENS.length
                    ? '全世代'
                    : `${selectedGens.join(',')}世代`}
                </span>
              </button>
            </div>
          )}

          <span className="font-mono">
            {mode === 'free' && stats.freeStreak > 0
              ? `${stats.freeStreak}連勝中`
              : `${entries.length}/${MAX_TURNS}`}
          </span>
        </div>

        {/* Free Mode Generation Filter */}
        {mode === 'free' && showFilters && (
          <section
            aria-label="出題世代フィルタ"
            className="rounded-md border border-neutral-200 bg-neutral-50 p-3"
          >
            <div className="mb-2 flex items-center justify-between text-[11px]">
              <span className="font-bold text-neutral-700">対象: {freePool.length}匹</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setGenPreset(ALL_GENS)}
                  className="font-medium text-neutral-500 hover:text-neutral-900"
                >
                  全世代
                </button>
                <button
                  type="button"
                  onClick={() => setGenPreset([1])}
                  className="font-medium text-neutral-500 hover:text-neutral-900"
                >
                  初代のみ
                </button>
                <button
                  type="button"
                  onClick={() => setGenPreset([1, 2, 3, 4])}
                  className="font-medium text-neutral-500 hover:text-neutral-900"
                >
                  1〜4世代
                </button>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {ALL_GENS.map((g) => {
                const active = selectedGens.includes(g);
                return (
                  <button
                    key={g}
                    type="button"
                    onClick={() => toggleGen(g)}
                    className={`rounded border px-2 py-1 text-left text-[11px] font-bold transition ${
                      active
                        ? 'border-neutral-900 bg-neutral-900 text-white'
                        : 'border-neutral-200 bg-white text-neutral-400 hover:text-neutral-700'
                    }`}
                  >
                    {GEN_INFO[g].short} {GEN_INFO[g].region.split(' ')[0]}
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* 1. Single Focused Hint Board */}
        <HintBoard
          target={target}
          unlockedHints={unlockedHints}
          status={status}
          turnsUsed={entries.length}
        />

        {/* 2. Input or Result Actions */}
        {status === 'playing' ? (
          <SearchInput
            pool={searchPool}
            guessedIds={guessedIds}
            disabled={false}
            canSkipToHint={unlockedHints < MAX_TURNS}
            onGuess={handleGuess}
            onSkip={handleSkip}
          />
        ) : (
          <ResultPanel
            mode={mode}
            status={status}
            dateKey={dateKey}
            entries={entries}
            target={target}
            onNextFree={() => startNextFreeGame()}
            onSwitchToFree={() => setMode('free')}
          />
        )}

        {/* 3. Wordle-style Comparison Grid */}
        <GuessHistory entries={entries} />
      </main>

      {showHelp && <HelpModal onClose={() => setShowHelp(false)} />}
      {showStats && <StatsModal stats={stats} onClose={() => setShowStats(false)} />}
    </div>
  );
}

export default App;
