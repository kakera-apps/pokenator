import { useState } from 'react';
import type { GameMode, GameStatus, GuessEntry, Pokemon } from '../types/pokemon';
import { buildShareText } from '../utils/gameLogic';
import { Check, RefreshCw, Share2 } from 'lucide-react';

interface ResultPanelProps {
  mode: GameMode;
  status: GameStatus;
  dateKey: string;
  entries: GuessEntry[];
  target: Pokemon;
  onNextFree: () => void;
  onSwitchToFree: () => void;
}

export function ResultPanel({
  mode,
  status,
  dateKey,
  entries,
  target,
  onNextFree,
  onSwitchToFree,
}: ResultPanelProps) {
  const [copied, setCopied] = useState(false);

  if (status === 'playing') return null;

  const won = status === 'won';

  async function handleCopyShare() {
    const text = buildShareText({
      mode,
      dateKey,
      entries,
      won,
      targetName: target.name,
    });
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt('結果をコピーしてください:', text);
    }
  }

  return (
    <div className="flex gap-2">
      <button
        type="button"
        onClick={handleCopyShare}
        className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-md bg-[#538D4E] px-4 text-sm font-bold text-white transition hover:bg-[#467a42]"
      >
        {copied ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}
        <span>{copied ? 'コピーしました' : '結果をシェア'}</span>
      </button>

      {mode === 'free' ? (
        <button
          type="button"
          onClick={onNextFree}
          className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-md bg-neutral-900 px-4 text-sm font-bold text-white transition hover:bg-neutral-700"
        >
          <RefreshCw className="h-4 w-4" />
          <span>次の問題</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={onSwitchToFree}
          className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-md border border-neutral-300 bg-white px-4 text-sm font-bold text-neutral-900 transition hover:bg-neutral-50"
        >
          <RefreshCw className="h-4 w-4" />
          <span>フリーで遊ぶ</span>
        </button>
      )}
    </div>
  );
}
