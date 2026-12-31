import React from 'react';
import { Cpu, Eye, EyeOff, Power, Swords, Zap } from 'lucide-react';
import { EngineEvaluation, Language, NotationStyle } from '../types/chess';
import { getText } from '../utils/i18n';
import { formatEvalScore, formatSan } from '../utils/notation';

interface StockfishPanelProps {
  enabled: boolean;
  onToggle: () => void;
  showArrow: boolean;
  onToggleArrow: () => void;
  evaluation: EngineEvaluation | null;
  notation: NotationStyle;
  language?: Language;
  depth: number;
  onChangeDepth: (depth: number) => void;
  onPlayFromHere?: () => void;
  compact?: boolean;
}

export const StockfishPanel: React.FC<StockfishPanelProps> = React.memo(({
  enabled,
  onToggle,
  showArrow,
  onToggleArrow,
  evaluation,
  notation,
  language = 'es',
  depth,
  onChangeDepth,
  onPlayFromHere,
  compact = false,
}) => {
  const t = getText(language).stockfish;
  const npsLabel =
    evaluation && evaluation.nps > 0
      ? evaluation.nps >= 1000
        ? `${Math.round(evaluation.nps / 1000)}k n/s`
        : `${evaluation.nps} n/s`
      : '';

  return (
    <div className="rounded-2xl bg-[#13192B] border border-white/10 overflow-hidden shadow-lg">
      {/* Header */}
      <div className="px-4 py-3 border-b border-white/8 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div
            className={`w-8 h-8 rounded-xl flex items-center justify-center ${
              enabled
                ? 'bg-sky-500/20 text-sky-400 ring-1 ring-sky-400/30'
                : 'bg-slate-800 text-slate-400'
            }`}
          >
            <Cpu className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-white">Stockfish WASM</h3>
              {enabled && (
                <span className="text-[10px] font-mono-chess px-1.5 py-0.5 rounded-md bg-sky-500/15 text-sky-300 border border-sky-400/20">
                  {evaluation?.isThinking ? `d${evaluation.depth}…` : `d${evaluation?.depth ?? 0}`}
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-400">
              {enabled
                ? npsLabel
                  ? t.localActive(npsLabel)
                  : t.calculating
                : t.inactiveHint}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {enabled && (
            <button
              type="button"
              onClick={onToggleArrow}
              title={showArrow ? t.hideArrow : t.showArrow}
              className={`p-2 rounded-xl border text-xs transition cursor-pointer ${
                showArrow
                  ? 'bg-sky-500/15 border-sky-400/30 text-sky-300'
                  : 'bg-slate-800/80 border-white/8 text-slate-400 hover:text-white'
              }`}
            >
              {showArrow ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
            </button>
          )}
          <button
            type="button"
            onClick={onToggle}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
              enabled
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 hover:bg-emerald-500/30'
                : 'bg-indigo-600 text-white hover:bg-indigo-500'
            }`}
          >
            <Power className="w-3.5 h-3.5" />
            {enabled ? t.on : t.enable}
          </button>
        </div>
      </div>

      {/* Body */}
      {enabled ? (
        <div className="p-3.5 space-y-2.5">
          {evaluation && evaluation.lines.length > 0 ? (
            <div className="space-y-1.5">
              {evaluation.lines.slice(0, compact ? 2 : 3).map((line) => {
                const scoreText = formatEvalScore(line.scoreCp, line.mate);
                const isWhiteGood =
                  (line.mate !== undefined && line.mate > 0) ||
                  (line.scoreCp !== undefined && line.scoreCp >= 20);
                const isBlackGood =
                  (line.mate !== undefined && line.mate < 0) ||
                  (line.scoreCp !== undefined && line.scoreCp <= -20);

                return (
                  <div
                    key={line.multipv}
                    className="flex items-start gap-2.5 rounded-xl bg-slate-900/75 border border-white/6 px-2.5 py-2"
                  >
                    <span
                      className={`shrink-0 min-w-[46px] text-center text-xs font-extrabold font-mono-chess px-1.5 py-0.5 rounded-md ${
                        isWhiteGood
                          ? 'bg-slate-100 text-slate-900'
                          : isBlackGood
                            ? 'bg-slate-800 text-slate-100 border border-slate-600'
                            : 'bg-slate-700/80 text-slate-200'
                      }`}
                    >
                      {scoreText}
                    </span>
                    <div className="text-xs font-mono-chess text-slate-200 leading-relaxed flex flex-wrap gap-x-1.5 gap-y-0.5">
                      {line.pvSan.slice(0, compact ? 6 : 8).map((san, idx) => (
                        <span
                          key={`${line.multipv}-${idx}`}
                          className={idx === 0 ? 'font-bold text-sky-300' : 'text-slate-300'}
                        >
                          {formatSan(san, notation)}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="py-4 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
              <Zap className="w-4 h-4 text-sky-400 animate-pulse" />
              {t.analyzing}
            </div>
          )}

          {/* Footer controls */}
          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-1 text-[11px] text-slate-400">
              <span>{t.depthLabel}</span>
              {[10, 13, 16].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => onChangeDepth(d)}
                  className={`px-2 py-0.5 rounded-md font-mono-chess font-bold transition cursor-pointer ${
                    depth === d
                      ? 'bg-sky-500/25 text-sky-300 border border-sky-400/30'
                      : 'bg-slate-800/70 text-slate-400 hover:text-white'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>

            {onPlayFromHere && (
              <button
                type="button"
                onClick={onPlayFromHere}
                className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-400/25 text-[11px] font-bold flex items-center gap-1.5 transition cursor-pointer"
              >
                <Swords className="w-3.5 h-3.5" />
                {t.sparringBtn}
              </button>
            )}
          </div>
        </div>
      ) : (
        onPlayFromHere && (
          <div className="px-4 py-2.5 flex items-center justify-between bg-slate-900/40">
            <span className="text-xs text-slate-400">{t.practicePrompt}</span>
            <button
              type="button"
              onClick={onPlayFromHere}
              className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-400/25 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
            >
              <Swords className="w-3.5 h-3.5" />
              {t.playVsStockfishBtn}
            </button>
          </div>
        )
      )}
    </div>
  );
});
