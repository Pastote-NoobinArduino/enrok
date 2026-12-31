import React from 'react';
import { EngineEvaluation, Language, PieceColor } from '../types/chess';
import { getText } from '../utils/i18n';
import { evalToWhitePercent, formatEvalScore } from '../utils/notation';

interface EvalBarProps {
  evaluation: EngineEvaluation | null;
  orientation: PieceColor;
  active: boolean;
  language?: Language;
}

export const EvalBar: React.FC<EvalBarProps> = React.memo(({
  evaluation,
  orientation,
  active,
  language = 'es',
}) => {
  const t = getText(language).stockfish;
  const topLine = evaluation?.lines[0];
  const whitePct = active && topLine ? evalToWhitePercent(topLine.scoreCp, topLine.mate) : 50;
  const label = active && topLine ? formatEvalScore(topLine.scoreCp, topLine.mate) : '0.0';
  const whiteWinning = whitePct >= 50;

  return (
    <div
      className="relative w-7 sm:w-8 h-full min-h-[260px] rounded-xl overflow-hidden bg-[#1D2433] border border-white/10 shadow-inner flex flex-col justify-between select-none"
      title={active ? t.evalTooltip(label) : t.evalInactiveTooltip}
    >
      <div
        className={`absolute left-0 right-0 bg-gradient-to-b from-slate-100 to-slate-200 transition-all duration-500 ease-out ${
          orientation === 'w' ? 'bottom-0' : 'top-0'
        }`}
        style={{ height: `${whitePct}%` }}
      />

      <div className="absolute left-0 right-0 top-1/2 h-[2px] bg-indigo-500/40 z-10" />

      <div className="relative z-20 pt-1.5 text-center">
        {((orientation === 'w' && !whiteWinning) || (orientation === 'b' && whiteWinning)) && (
          <span
            className={`text-[10px] font-extrabold font-mono-chess leading-none ${
              orientation === 'b' ? 'text-slate-900' : 'text-slate-100'
            }`}
          >
            {label}
          </span>
        )}
      </div>

      <div className="relative z-20 pb-1.5 text-center">
        {((orientation === 'w' && whiteWinning) || (orientation === 'b' && !whiteWinning)) && (
          <span
            className={`text-[10px] font-extrabold font-mono-chess leading-none ${
              orientation === 'w' ? 'text-slate-900' : 'text-slate-100'
            }`}
          >
            {label}
          </span>
        )}
      </div>
    </div>
  );
});
