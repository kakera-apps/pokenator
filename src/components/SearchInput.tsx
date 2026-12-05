import { useEffect, useMemo, useRef, useState } from 'react';
import type { Pokemon } from '../types/pokemon';
import { normalizeKana, searchPokemon } from '../utils/gameLogic';
import { Search } from 'lucide-react';

interface SearchInputProps {
  pool: Pokemon[];
  guessedIds: Set<number>;
  disabled: boolean;
  canSkipToHint: boolean;
  onGuess: (pokemon: Pokemon) => void;
  onSkip: () => void;
}

export function SearchInput({
  pool,
  guessedIds,
  disabled,
  canSkipToHint,
  onGuess,
  onSkip,
}: SearchInputProps) {
  const [query, setQuery] = useState('');
  const [selectedPokemon, setSelectedPokemon] = useState<Pokemon | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const suggestions = useMemo(
    () => searchPokemon(query, pool, guessedIds, 8),
    [query, pool, guessedIds]
  );

  // Also resolve exact typed match even if user didn't click the dropdown
  const exactMatch = useMemo(() => {
    if (selectedPokemon && !guessedIds.has(selectedPokemon.id)) return selectedPokemon;
    const norm = normalizeKana(query);
    if (!norm) return null;
    return pool.find((p) => !guessedIds.has(p.id) && normalizeKana(p.name) === norm) ?? null;
  }, [selectedPokemon, query, pool, guessedIds]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  function selectCandidate(p: Pokemon) {
    setSelectedPokemon(p);
    setQuery(p.name);
    setIsOpen(false);
    inputRef.current?.focus();
  }

  function handleSubmit() {
    if (disabled || !exactMatch) return;
    onGuess(exactMatch);
    setQuery('');
    setSelectedPokemon(null);
    setIsOpen(false);
    inputRef.current?.focus();
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (suggestions.length > 0) {
        setIsOpen(true);
        setActiveIndex((prev) => (prev + 1) % suggestions.length);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (suggestions.length > 0) {
        setIsOpen(true);
        setActiveIndex((prev) => (prev - 1 + suggestions.length) % suggestions.length);
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (isOpen && suggestions.length > 0 && !selectedPokemon) {
        // First Enter selects the candidate without submitting
        selectCandidate(suggestions[activeIndex] || suggestions[0]);
      } else if (exactMatch) {
        // Second Enter (or Enter when already selected/exact) submits
        handleSubmit();
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  }

  return (
    <div ref={containerRef} className="relative space-y-2">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            disabled={disabled}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedPokemon(null);
              setIsOpen(true);
            }}
            onFocus={() => {
              if (!selectedPokemon && query.trim().length > 0) {
                setIsOpen(true);
              }
            }}
            onKeyDown={handleKeyDown}
            placeholder="ポケモン名を入力（ひらがな可）"
            aria-label="ポケモン名を入力"
            autoComplete="off"
            className="h-11 w-full rounded-md border border-neutral-300 bg-white pl-9 pr-3 text-sm font-medium text-neutral-900 placeholder-neutral-400 transition focus:border-neutral-900 focus:outline-none disabled:bg-neutral-100 disabled:text-neutral-400"
          />

          {isOpen && !selectedPokemon && query.trim().length > 0 && !disabled && (
            <div
              role="listbox"
              aria-label="ポケモン候補"
              className="absolute left-0 right-0 top-[calc(100%+4px)] z-30 max-h-60 overflow-y-auto rounded-md border border-neutral-300 bg-white py-1 shadow-lg"
            >
              {suggestions.length === 0 ? (
                <div className="px-3 py-2 text-xs text-neutral-400">該当なし</div>
              ) : (
                suggestions.map((p, idx) => (
                  <button
                    key={p.id}
                    type="button"
                    role="option"
                    aria-selected={idx === activeIndex}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => selectCandidate(p)}
                    className={`flex w-full items-center justify-between px-3 py-2 text-left text-sm transition ${
                      idx === activeIndex
                        ? 'bg-neutral-900 text-white'
                        : 'text-neutral-900 hover:bg-neutral-100'
                    }`}
                  >
                    <span className="font-bold">{p.name}</span>
                    <span
                      className={`font-mono text-xs ${
                        idx === activeIndex ? 'text-neutral-300' : 'text-neutral-400'
                      }`}
                    >
                      #{String(p.id).padStart(4, '0')}
                    </span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        <button
          type="button"
          disabled={disabled || !exactMatch}
          onClick={handleSubmit}
          className="h-11 shrink-0 rounded-md bg-neutral-900 px-5 text-sm font-bold text-white transition hover:bg-neutral-700 disabled:cursor-not-allowed disabled:bg-neutral-200 disabled:text-neutral-400"
        >
          回答
        </button>
      </div>

      {!disabled && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onSkip}
            className="text-xs font-medium text-neutral-500 underline decoration-neutral-300 underline-offset-4 transition hover:text-neutral-900 hover:decoration-neutral-900"
          >
            {canSkipToHint ? 'パスして次のヒントを見る' : 'ギブアップして答えを見る'}
          </button>
        </div>
      )}
    </div>
  );
}
