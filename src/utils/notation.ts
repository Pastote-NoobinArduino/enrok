import { NotationStyle } from '../types/chess';

const ES_MAP: Record<string, string> = {
  K: 'R',
  Q: 'D',
  R: 'T',
  B: 'A',
  N: 'C',
};

const FIGURINE_MAP: Record<string, string> = {
  K: '♚',
  Q: '♛',
  R: '♜',
  B: '♝',
  N: '♞',
};

/**
 * Formats an English SAN string (from chess.js) into Spanish, English, or Figurine notation.
 */
export function formatSan(san: string, style: NotationStyle = 'es'): string {
  if (!san || style === 'en') return san;
  if (san.startsWith('O-O')) return san;

  const map = style === 'es' ? ES_MAP : FIGURINE_MAP;

  // Replace leading piece letter and promotion piece letter (=Q, =R, =B, =N)
  let out = san;
  if (out.length > 0 && map[out[0]]) {
    out = map[out[0]] + out.slice(1);
  }
  out = out.replace(/=([QRBN])/g, (_, p: string) => `=${map[p] ?? p}`);
  return out;
}

/**
 * Converts Spanish piece letters back to English SAN for PGN import compatibility.
 */
export function spanishSanToEnglish(token: string): string {
  if (!token || token.startsWith('O-O') || token.startsWith('0-0')) {
    return token.replace(/0-0-0/g, 'O-O-O').replace(/0-0/g, 'O-O');
  }
  const reverseMap: Record<string, string> = {
    R: 'K',
    D: 'Q',
    T: 'R',
    A: 'B',
    C: 'N',
  };

  let out = token;
  if (out.length > 0 && reverseMap[out[0]]) {
    out = reverseMap[out[0]] + out.slice(1);
  }
  out = out.replace(/=([DTAC])/g, (_, p: string) => `=${reverseMap[p] ?? p}`);
  return out;
}

export function formatEvalScore(scoreCp?: number, mate?: number): string {
  if (mate !== undefined) {
    const sign = mate > 0 ? '+' : '-';
    return `${sign}M${Math.abs(mate)}`;
  }
  if (scoreCp === undefined) return '0.0';
  const pawns = scoreCp / 100;
  if (Math.abs(pawns) < 0.05) return '0.0';
  return `${pawns > 0 ? '+' : ''}${pawns.toFixed(1)}`;
}

/**
 * Maps centipawns or mate score (White's perspective) into a 0..100 fill percentage for White.
 */
export function evalToWhitePercent(scoreCp?: number, mate?: number): number {
  if (mate !== undefined) {
    return mate > 0 ? 98 : 2;
  }
  if (scoreCp === undefined) return 50;
  // Smooth logistic curve: +/-400cp ≈ 88%/12%
  const clamped = Math.max(-1500, Math.min(1500, scoreCp));
  const winProb = 1 / (1 + Math.exp(-0.0042 * clamped));
  return Math.max(3, Math.min(97, Math.round(winProb * 1000) / 10));
}

export function getMoveNumberLabel(ply: number): string {
  const moveNum = Math.floor(ply / 2) + 1;
  return ply % 2 === 0 ? `${moveNum}.` : `${moveNum}...`;
}
