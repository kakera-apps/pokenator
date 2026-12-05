import type { GuessEntry } from '../types/pokemon';
import { MAX_TURNS } from '../utils/constants';
import { Check, Minus, X } from 'lucide-react';

interface GuessHistoryProps {
  entries: GuessEntry[];
}

export function GuessHistory({ entries }: GuessHistoryProps) {
  if (entries.length === 0) return null;

  return (
    <section aria-label="回答履歴" className="space-y-1.5">
      {entries.map((entry, idx) => {
        const turnNum = idx + 1;

        if (entry.kind === 'skip') {
          const isGiveUp = turnNum >= MAX_TURNS;
          return (
            <div
              key={`skip-${idx}`}
              className="animate-card-reveal flex h-10 items-center gap-3 rounded-md border border-neutral-200 bg-neutral-50 px-3 text-xs text-neutral-400"
            >
              <span className="w-4 font-mono text-[11px]">{turnNum}</span>
              <Minus className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
              <span className="font-medium">{isGiveUp ? 'ギブアップ' : 'パス'}</span>
            </div>
          );
        }

        const p = entry.pokemon!;
        return (
          <div
            key={`${p.id}-${idx}`}
            className={`animate-card-reveal flex h-10 items-center gap-3 rounded-md border px-3 text-sm ${
              entry.isCorrect
                ? 'border-[#538D4E] bg-[#538D4E] text-white'
                : 'border-neutral-200 bg-white text-neutral-900'
            }`}
          >
            <span
              className={`w-4 font-mono text-[11px] ${
                entry.isCorrect ? 'text-white/80' : 'text-neutral-400'
              }`}
            >
              {turnNum}
            </span>
            {entry.isCorrect ? (
              <Check className="h-4 w-4 shrink-0 text-white" />
            ) : (
              <X className="h-4 w-4 shrink-0 text-rose-500" />
            )}
            <span className="font-bold">{p.name}</span>
          </div>
        );
      })}
    </section>
  );
}
