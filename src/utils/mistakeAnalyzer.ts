import { Chess } from 'chess.js';
import { EngineEvaluation, Language, NotationStyle, PieceColor } from '../types/chess';
import { formatEvalScore, formatSan } from './notation';

export interface MistakePreviewStep {
  fen: string;
  san?: string;
  from?: string;
  to?: string;
  moverColor?: PieceColor;
  isMistake?: boolean;
}

export interface MistakeAnalysisResult {
  wrongSan: string;
  wrongFrom: string;
  wrongTo: string;
  expectedSan: string;
  evalLabel: string;
  severity: 'blunder' | 'mistake' | 'inaccuracy';
  reason: string;
  refutationSteps: MistakePreviewStep[]; // [0]=before, [1]=wrong move, [2..]=Stockfish punishment
  refutationArrow: { from: string; to: string } | null;
}

const PIECE_NAMES: Record<Language, Record<string, string>> = {
  es: {
    p: 'peón',
    n: 'caballo',
    b: 'alfil',
    r: 'torre',
    q: 'dama',
    k: 'rey',
  },
  en: {
    p: 'pawn',
    n: 'knight',
    b: 'bishop',
    r: 'rook',
    q: 'queen',
    k: 'king',
  },
};

function toPlayerPerspectiveCp(
  ev: EngineEvaluation | null,
  playerColor: PieceColor
): { cp?: number; mate?: number } {
  const top = ev?.lines[0];
  if (!top) return {};
  const sign = playerColor === 'w' ? 1 : -1;
  return {
    cp: top.scoreCp !== undefined ? top.scoreCp * sign : undefined,
    mate: top.mate !== undefined ? top.mate * sign : undefined,
  };
}

export function buildMistakeAnalysis(params: {
  beforeFen: string;
  afterFen: string;
  wrongMove: { san: string; from: string; to: string; piece: string };
  expectedSan: string;
  playerColor: PieceColor;
  beforeEval: EngineEvaluation | null;
  afterEval: EngineEvaluation;
  language: Language;
  notation: NotationStyle;
}): MistakeAnalysisResult {
  const {
    beforeFen,
    afterFen,
    wrongMove,
    expectedSan,
    playerColor,
    beforeEval,
    afterEval,
    language,
    notation,
  } = params;

  const topLine = afterEval.lines[0];
  const evalLabel = topLine ? formatEvalScore(topLine.scoreCp, topLine.mate) : '0.0';

  const beforeScore = toPlayerPerspectiveCp(beforeEval, playerColor);
  const afterScore = toPlayerPerspectiveCp(afterEval, playerColor);

  const cpDrop =
    beforeScore.cp !== undefined && afterScore.cp !== undefined
      ? beforeScore.cp - afterScore.cp
      : undefined;

  // Build interactive board preview steps: [0]=before, [1]=user's wrong move, [2..]=Stockfish refutation
  const refutationSteps: MistakePreviewStep[] = [
    { fen: beforeFen },
    {
      fen: afterFen,
      san: wrongMove.san,
      from: wrongMove.from,
      to: wrongMove.to,
      moverColor: playerColor,
      isMistake: true,
    },
  ];

  let firstRefMove: {
    san: string;
    from: string;
    to: string;
    captured?: string;
    piece: string;
  } | null = null;

  const pvUci = topLine?.pvUci ?? [];
  if (pvUci.length > 0) {
    try {
      const chess = new Chess(afterFen);
      for (let i = 0; i < Math.min(6, pvUci.length); i++) {
        const uci = pvUci[i];
        if (uci.length < 4) break;
        const moverColor = chess.turn();
        const played = chess.move({
          from: uci.slice(0, 2),
          to: uci.slice(2, 4),
          promotion: uci.length >= 5 ? uci[4] : undefined,
        });
        if (!played) break;
        if (i === 0) {
          firstRefMove = {
            san: played.san,
            from: played.from,
            to: played.to,
            captured: played.captured,
            piece: played.piece,
          };
        }
        refutationSteps.push({
          fen: chess.fen(),
          san: played.san,
          from: played.from,
          to: played.to,
          moverColor,
        });
      }
    } catch {
      // ignore invalid PV
    }
  }

  const refSanFmt = firstRefMove ? formatSan(firstRefMove.san, notation) : '';
  const expectedFmt = formatSan(expectedSan, notation);
  const names = PIECE_NAMES[language];

  const isForcedMateAgainst = afterScore.mate !== undefined && afterScore.mate < 0;
  const severity: 'blunder' | 'mistake' | 'inaccuracy' =
    isForcedMateAgainst || (cpDrop !== undefined && cpDrop >= 220) || (afterScore.cp !== undefined && afterScore.cp <= -220)
      ? 'blunder'
      : (cpDrop !== undefined && cpDrop >= 95) || (afterScore.cp !== undefined && afterScore.cp <= -100)
        ? 'mistake'
        : 'inaccuracy';

  const dropLabel =
    cpDrop !== undefined && cpDrop >= 60
      ? language === 'es'
        ? ` (-${(cpDrop / 100).toFixed(1)} pts)`
        : ` (-${(cpDrop / 100).toFixed(1)} eval)`
      : ` (${evalLabel})`;

  let reason = '';

  if (isForcedMateAgainst) {
    const mateIn = Math.abs(afterScore.mate ?? 1);
    reason =
      language === 'es'
        ? `Permite jaque mate forzado en ${mateIn}. Stockfish remata con ${refSanFmt || '#'}.`
        : `Allows forced checkmate in ${mateIn}. Stockfish finishes with ${refSanFmt || '#'}.`;
  } else if (firstRefMove?.captured && firstRefMove.to === wrongMove.to && severity !== 'inaccuracy') {
    const movedPiece = names[wrongMove.piece] ?? 'pieza';
    reason =
      language === 'es'
        ? `Deja tu ${movedPiece} vulnerable en ${wrongMove.to}: el rival castiga capturando con ${refSanFmt}${dropLabel}.`
        : `Leaves your ${movedPiece} vulnerable on ${wrongMove.to}: opponent punishes with ${refSanFmt}${dropLabel}.`;
  } else if (firstRefMove?.captured && severity !== 'inaccuracy') {
    const lostPiece = names[firstRefMove.captured] ?? 'pieza';
    reason =
      language === 'es'
        ? `Permite que el rival gane tu ${lostPiece} en ${firstRefMove.to} con ${refSanFmt}${dropLabel}.`
        : `Allows opponent to win your ${lostPiece} on ${firstRefMove.to} with ${refSanFmt}${dropLabel}.`;
  } else if (firstRefMove && firstRefMove.san.includes('+') && severity !== 'inaccuracy') {
    reason =
      language === 'es'
        ? `Permite un jaque táctico (${refSanFmt}) que descoordina tu posición${dropLabel}.`
        : `Allows a tactical check (${refSanFmt}) that disrupts your position${dropLabel}.`;
  } else if (severity === 'blunder') {
    reason =
      language === 'es'
        ? `Error táctico importante${dropLabel}: Stockfish castiga con ${refSanFmt || 'una réplica fuerte'} y toma clara ventaja.`
        : `Major tactical mistake${dropLabel}: Stockfish punishes with ${refSanFmt || 'a strong reply'} and takes a winning edge.`;
  } else if (severity === 'mistake') {
    reason =
      language === 'es'
        ? `Cede ventaja e iniciativa${dropLabel}: el rival aprovecha con ${refSanFmt}, mientras que ${expectedFmt} mantiene el plan del repertorio.`
        : `Gives away initiative${dropLabel}: opponent takes over with ${refSanFmt}, whereas ${expectedFmt} keeps the repertoire plan.`;
  } else {
    reason =
      language === 'es'
        ? `No pierde material al instante (${evalLabel}), pero es menos precisa que ${expectedFmt}: el rival responde cómodo con ${refSanFmt || 'la línea del motor'}.`
        : `Doesn't lose material immediately (${evalLabel}), but is less accurate than ${expectedFmt}: opponent replies comfortably with ${refSanFmt || 'the engine line'}.`;
  }

  return {
    wrongSan: wrongMove.san,
    wrongFrom: wrongMove.from,
    wrongTo: wrongMove.to,
    expectedSan,
    evalLabel,
    severity,
    reason,
    refutationSteps,
    refutationArrow: firstRefMove ? { from: firstRefMove.from, to: firstRefMove.to } : null,
  };
}
