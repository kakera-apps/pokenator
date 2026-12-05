export const MAX_TURNS = 6;

export const GEN_INFO: Record<number, { label: string; region: string; short: string }> = {
  1: { label: '第1世代', region: 'カントー', short: '1世代' },
  2: { label: '第2世代', region: 'ジョウト', short: '2世代' },
  3: { label: '第3世代', region: 'ホウエン', short: '3世代' },
  4: { label: '第4世代', region: 'シンオウ', short: '4世代' },
  5: { label: '第5世代', region: 'イッシュ', short: '5世代' },
  6: { label: '第6世代', region: 'カロス', short: '6世代' },
  7: { label: '第7世代', region: 'アローラ', short: '7世代' },
  8: { label: '第8世代', region: 'ガラル / ヒスイ', short: '8世代' },
  9: { label: '第9世代', region: 'パルデア', short: '9世代' },
};

export const ALL_GENS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

export const STAT_LABELS = [
  { key: 'H', name: 'HP', color: 'bg-emerald-400' },
  { key: 'A', name: 'こうげき', color: 'bg-rose-400' },
  { key: 'B', name: 'ぼうぎょ', color: 'bg-amber-400' },
  { key: 'C', name: 'とくこう', color: 'bg-sky-400' },
  { key: 'D', name: 'とくぼう', color: 'bg-indigo-400' },
  { key: 'S', name: 'すばやさ', color: 'bg-fuchsia-400' },
] as const;

export const TYPE_COLORS: Record<string, string> = {
  ノーマル: 'bg-stone-500/80 text-stone-50 border-stone-400/50',
  ほのお: 'bg-orange-600/85 text-orange-50 border-orange-400/50',
  みず: 'bg-sky-600/85 text-sky-50 border-sky-400/50',
  でんき: 'bg-amber-500/85 text-slate-950 border-amber-300/60',
  くさ: 'bg-emerald-600/85 text-emerald-50 border-emerald-400/50',
  こおり: 'bg-cyan-500/85 text-slate-950 border-cyan-300/60',
  かくとう: 'bg-red-700/85 text-red-50 border-red-400/50',
  どく: 'bg-purple-600/85 text-purple-50 border-purple-400/50',
  じめん: 'bg-yellow-700/85 text-yellow-50 border-yellow-500/50',
  ひこう: 'bg-indigo-400/85 text-slate-950 border-indigo-300/60',
  エスパー: 'bg-pink-600/85 text-pink-50 border-pink-400/50',
  むし: 'bg-lime-600/85 text-lime-50 border-lime-400/50',
  いわ: 'bg-amber-800/85 text-amber-50 border-amber-600/50',
  ゴースト: 'bg-violet-800/85 text-violet-50 border-violet-500/50',
  ドラゴン: 'bg-indigo-700/85 text-indigo-50 border-indigo-400/50',
  あく: 'bg-slate-700/90 text-slate-100 border-slate-500/50',
  はがね: 'bg-slate-500/85 text-slate-50 border-slate-300/50',
  フェアリー: 'bg-rose-400/85 text-slate-950 border-rose-300/60',
};
