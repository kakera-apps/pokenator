import { useEffect, useState } from 'react';
import type { GameStatus, Pokemon } from '../types/pokemon';
import { GEN_INFO, MAX_TURNS, STAT_LABELS } from '../utils/constants';
import { getArtworkUrl } from '../utils/gameLogic';
import { ImageOff } from 'lucide-react';

interface HintBoardProps {
  target: Pokemon;
  unlockedHints: number;
  status: GameStatus;
  turnsUsed: number;
}

const HINT_TITLES = [
  '種族値・努力値',
  '生態データ',
  '覚える技',
  '世代・タイプ',
  '特性・分類',
  'シルエット・図鑑',
] as const;

export function HintBoard({ target, unlockedHints, status, turnsUsed }: HintBoardProps) {
  const isFinished = status !== 'playing';
  const maxSelectable = isFinished ? MAX_TURNS : unlockedHints;
  const [activeTab, setActiveTab] = useState(1);
  const [imgError, setImgError] = useState(false);

  // Auto-advance to newly unlocked hint
  useEffect(() => {
    if (!isFinished) {
      setActiveTab(unlockedHints);
    }
  }, [unlockedHints, isFinished]);

  // Reset on new target
  useEffect(() => {
    setImgError(false);
    setActiveTab(isFinished ? MAX_TURNS : unlockedHints);
  }, [target.id]);

  const artworkUrl = getArtworkUrl(target.id);

  return (
    <section aria-label="ヒントボード" className="space-y-3">
      {/* Revealed Answer Banner (only when game ends) */}
      {isFinished && (
        <div className="flex items-center gap-4 rounded-md border border-neutral-200 bg-neutral-50 p-4">
          <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded border border-neutral-200 bg-white">
            {imgError ? (
              <ImageOff className="h-6 w-6 text-neutral-400" />
            ) : (
              <img
                src={artworkUrl}
                alt={target.name}
                onError={() => setImgError(true)}
                className="h-20 w-20 animate-pop-in object-contain"
              />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-xs font-bold">
              <span
                className={
                  status === 'won' ? 'text-[#538D4E]' : 'text-neutral-500'
                }
              >
                {status === 'won'
                  ? turnsUsed === 1
                    ? '1手目で正解'
                    : `${turnsUsed}/${MAX_TURNS} で正解`
                  : '正解'}
              </span>
              <span className="font-mono font-normal text-neutral-400">
                No.{String(target.id).padStart(4, '0')}
              </span>
            </div>
            <h2 className="mt-0.5 truncate text-2xl font-black tracking-tight text-neutral-900">
              {target.name}
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-neutral-500">
              <span className="whitespace-nowrap">
                {GEN_INFO[target.gen]?.label}（{GEN_INFO[target.gen]?.region}）
              </span>
              <span className="text-neutral-300">/</span>
              <span className="whitespace-nowrap">{target.types.join('・')}</span>
              <span className="text-neutral-300">/</span>
              <span className="whitespace-nowrap">{target.genus}</span>
            </div>
          </div>
        </div>
      )}

      {/* Framed / Wordle-style Step Tabs */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5" role="tablist" aria-label="ヒント番号">
          {Array.from({ length: MAX_TURNS }, (_, i) => {
            const step = i + 1;
            const unlocked = step <= maxSelectable;
            const selected = activeTab === step;
            return (
              <button
                key={step}
                type="button"
                role="tab"
                aria-selected={selected}
                disabled={!unlocked}
                onClick={() => setActiveTab(step)}
                className={`flex h-8 w-8 items-center justify-center rounded border font-mono text-xs font-bold transition ${
                  selected
                    ? 'border-neutral-900 bg-neutral-900 text-white'
                    : unlocked
                      ? 'border-neutral-300 bg-white text-neutral-800 hover:border-neutral-900'
                      : 'cursor-not-allowed border-neutral-200 bg-neutral-100 text-neutral-300'
                }`}
              >
                {step}
              </button>
            );
          })}
        </div>
        <span className="text-xs font-bold text-neutral-500">
          ヒント {activeTab}: {HINT_TITLES[activeTab - 1]}
        </span>
      </div>

      {/* Single Focused Hint Stage */}
      <div
        key={`${target.id}-${activeTab}`}
        className="min-h-[156px] rounded-md border border-neutral-200 bg-white p-4"
      >
        {activeTab === 1 && (
          <div className="space-y-3">
            <div className="flex items-baseline justify-between border-b border-neutral-100 pb-2 text-xs">
              <div>
                <span className="text-neutral-500">合計種族値 </span>
                <span className="font-mono text-base font-black text-neutral-900">
                  {target.bst}
                </span>
              </div>
              <div>
                <span className="text-neutral-500">努力値 </span>
                <span className="font-bold text-neutral-900">{target.ev}</span>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 sm:gap-x-6">
              {STAT_LABELS.map((st, idx) => {
                const val = target.stats[idx];
                const pct = Math.min(100, Math.round((val / 180) * 100));
                return (
                  <div key={st.key} className="flex items-center gap-2 text-xs">
                    <span className="w-16 shrink-0 text-neutral-500">
                      <span className="font-mono font-bold text-neutral-800">{st.key}</span>{' '}
                      <span className="text-[10px]">{st.name}</span>
                    </span>
                    <div className="h-2 flex-1 bg-neutral-100">
                      <div
                        className="h-full bg-neutral-800 transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-7 text-right font-mono font-bold text-neutral-900">
                      {val}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 2 && (
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-xs">
            <div>
              <dt className="text-[11px] text-neutral-400">高さ / 重さ</dt>
              <dd className="mt-0.5 font-mono text-sm font-bold text-neutral-900">
                {target.height}m / {target.weight}kg
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-neutral-400">捕獲率</dt>
              <dd className="mt-0.5 font-mono text-sm font-bold text-neutral-900">
                {target.captureRate}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-neutral-400">経験値タイプ</dt>
              <dd className="mt-0.5 text-sm font-bold text-neutral-900">{target.growthRate}</dd>
            </div>
            <div>
              <dt className="text-[11px] text-neutral-400">タマゴグループ</dt>
              <dd className="mt-0.5 text-sm font-bold text-neutral-900">
                {target.eggGroups.join(' / ') || '不明'}
              </dd>
            </div>
          </dl>
        )}

        {activeTab === 3 && (
          <div className="space-y-2.5">
            <p className="text-[11px] text-neutral-400">レベルアップで覚える主な技</p>
            <div className="grid grid-cols-2 gap-2">
              {target.moves.length > 0 ? (
                target.moves.map((move) => (
                  <div
                    key={move}
                    className="rounded border border-neutral-200 bg-neutral-50 px-3 py-2 text-center text-sm font-bold text-neutral-900"
                  >
                    {move}
                  </div>
                ))
              ) : (
                <p className="col-span-2 text-xs text-neutral-400">データなし</p>
              )}
            </div>
          </div>
        )}

        {activeTab === 4 && (
          <dl className="grid grid-cols-3 gap-3 text-center">
            <div className="rounded border border-neutral-200 bg-neutral-50 p-3">
              <dt className="text-[11px] text-neutral-400">登場世代</dt>
              <dd className="mt-1 text-sm font-black text-neutral-900">
                {GEN_INFO[target.gen]?.label}
              </dd>
              <dd className="text-[11px] text-neutral-500">{GEN_INFO[target.gen]?.region}</dd>
            </div>
            <div className="rounded border border-neutral-200 bg-neutral-50 p-3">
              <dt className="text-[11px] text-neutral-400">タイプ</dt>
              <dd className="mt-1 text-sm font-black text-neutral-900">
                {target.types.join(' / ')}
              </dd>
            </div>
            <div className="rounded border border-neutral-200 bg-neutral-50 p-3">
              <dt className="text-[11px] text-neutral-400">進化段階</dt>
              <dd className="mt-1 text-sm font-black text-neutral-900">{target.evoStage}</dd>
            </div>
          </dl>
        )}

        {activeTab === 5 && (
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded border border-neutral-200 bg-neutral-50 p-3">
              <dt className="text-[11px] text-neutral-400">特性</dt>
              <dd className="mt-1 text-sm font-black text-neutral-900">
                {target.abilities.join(' / ')}
              </dd>
              {target.hiddenAbility && (
                <dd className="mt-0.5 text-xs text-neutral-500">
                  夢特性: <span className="font-bold text-neutral-800">{target.hiddenAbility}</span>
                </dd>
              )}
            </div>
            <div className="rounded border border-neutral-200 bg-neutral-50 p-3">
              <dt className="text-[11px] text-neutral-400">分類</dt>
              <dd className="mt-1 text-sm font-black text-neutral-900">{target.genus}</dd>
            </div>
          </dl>
        )}

        {activeTab === 6 && (
          <div className="flex items-center gap-4">
            {!isFinished && (
              <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded border border-neutral-200 bg-neutral-50">
                {imgError ? (
                  <ImageOff className="h-6 w-6 text-neutral-400" />
                ) : (
                  <img
                    src={artworkUrl}
                    alt="シルエット"
                    draggable={false}
                    onError={() => setImgError(true)}
                    className="silhouette-img h-20 w-20 select-none object-contain"
                  />
                )}
              </div>
            )}
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="text-xs text-neutral-500">
                頭文字:{' '}
                <span className="font-black text-neutral-900">{target.name.charAt(0)}</span>
                <span className="ml-1.5">（全{target.name.length}文字）</span>
              </div>
              {target.flavorText && (
                <p className="text-xs leading-relaxed text-neutral-700">
                  「{target.flavorText.replace(/[\u0000-\u001F\u007F]/g, '')}」
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
