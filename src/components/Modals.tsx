import { useEffect } from 'react';
import type { PlayerStats } from '../types/pokemon';
import { X } from 'lucide-react';

interface ModalWrapperProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

function ModalWrapper({ title, onClose, children }: ModalWrapperProps) {
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="max-h-[85vh] w-full max-w-sm overflow-y-auto rounded-lg border border-neutral-200 bg-white p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between border-b border-neutral-200 pb-2.5">
          <h2 className="text-sm font-black tracking-wide text-neutral-900">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="閉じる"
            className="rounded p-1 text-neutral-400 transition hover:bg-neutral-100 hover:text-neutral-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function HelpModal({ onClose }: { onClose: () => void }) {
  return (
    <ModalWrapper title="遊び方" onClose={onClose}>
      <div className="space-y-4 text-xs leading-relaxed text-neutral-600">
        <p>
          最大6手以内に隠されたポケモンを当てるクイズです。予想を外す（またはパスする）たびに、新しいヒントが1つ解放されます。
        </p>

        <div className="space-y-1.5">
          <h3 className="font-bold text-neutral-900">ヒントの順番</h3>
          <ol className="list-inside list-decimal space-y-0.5">
            <li>種族値・努力値</li>
            <li>生態データ（高さ・重さ・捕獲率・タマゴグループ）</li>
            <li>レベルアップで覚える技</li>
            <li>登場世代・タイプ・進化段階</li>
            <li>特性・分類</li>
            <li>シルエット・図鑑説明・頭文字</li>
          </ol>
        </div>

        <div className="space-y-1.5 border-t border-neutral-100 pt-3">
          <h3 className="font-bold text-neutral-900">ヒントの見方</h3>
          <p>
            上部の番号ボタン（1〜6）を押すと、すでに解放されたヒントをいつでも見返せます。
          </p>
        </div>
      </div>
    </ModalWrapper>
  );
}

export function StatsModal({ stats, onClose }: { stats: PlayerStats; onClose: () => void }) {
  const winRate =
    stats.dailyPlayed > 0 ? Math.round((stats.dailyWon / stats.dailyPlayed) * 100) : 0;
  const maxDist = Math.max(1, ...Object.values(stats.guessDistribution));

  return (
    <ModalWrapper title="戦績" onClose={onClose}>
      <div className="space-y-5">
        <div className="grid grid-cols-4 gap-2 text-center">
          <div>
            <div className="font-mono text-2xl font-black text-neutral-900">
              {stats.dailyPlayed}
            </div>
            <div className="text-[10px] text-neutral-500">挑戦</div>
          </div>
          <div>
            <div className="font-mono text-2xl font-black text-neutral-900">{winRate}%</div>
            <div className="text-[10px] text-neutral-500">正解率</div>
          </div>
          <div>
            <div className="font-mono text-2xl font-black text-neutral-900">
              {stats.dailyStreak}
            </div>
            <div className="text-[10px] text-neutral-500">連勝</div>
          </div>
          <div>
            <div className="font-mono text-2xl font-black text-neutral-900">
              {stats.dailyMaxStreak}
            </div>
            <div className="text-[10px] text-neutral-500">最高連勝</div>
          </div>
        </div>

        <div className="space-y-1.5 border-t border-neutral-100 pt-3">
          <h3 className="text-[11px] font-bold text-neutral-500">デイリー正解手数</h3>
          {[1, 2, 3, 4, 5, 6].map((turn) => {
            const count = stats.guessDistribution[turn] || 0;
            const pct = Math.max(10, Math.round((count / maxDist) * 100));
            return (
              <div key={turn} className="flex items-center gap-2 text-xs">
                <span className="w-3 font-mono font-bold text-neutral-500">{turn}</span>
                <div className="flex-1">
                  <div
                    className={`flex h-5 items-center justify-end px-2 font-mono text-[11px] font-bold ${
                      count > 0 ? 'bg-[#538D4E] text-white' : 'bg-neutral-200 text-neutral-500'
                    }`}
                    style={{ width: count > 0 ? `${pct}%` : '24px' }}
                  >
                    {count}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-between border-t border-neutral-100 pt-3 text-xs text-neutral-600">
          <span className="font-bold">フリープレイ</span>
          <span className="font-mono">
            累計 {stats.freeTotalWon}勝 / 現在 {stats.freeStreak}連勝（最高 {stats.freeMaxStreak}）
          </span>
        </div>
      </div>
    </ModalWrapper>
  );
}
