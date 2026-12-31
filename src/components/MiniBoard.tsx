import React, { useMemo } from 'react';
import { Chess } from 'chess.js';
import { PieceColor } from '../types/chess';
import { ChessPieceSvg } from './ChessPieces';

interface MiniBoardProps {
  moves: string[];
  orientation: PieceColor;
  className?: string;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];
const WHITE_ORDER = [0, 1, 2, 3, 4, 5, 6, 7];
const BLACK_ORDER = [7, 6, 5, 4, 3, 2, 1, 0];

type CachedBoard = {
  board: ReturnType<Chess['board']>;
  lastMove: { from: string; to: string } | null;
};

const miniBoardCache = new Map<string, CachedBoard>();

function getMiniBoardPosition(movesKey: string, moves: string[]): CachedBoard {
  const cached = miniBoardCache.get(movesKey);
  if (cached) return cached;

  const chess = new Chess();
  let last: { from: string; to: string } | null = null;
  for (const san of moves) {
    const m = chess.move(san);
    if (!m) break;
    last = { from: m.from, to: m.to };
  }
  const entry: CachedBoard = { board: chess.board(), lastMove: last };
  if (miniBoardCache.size > 64) {
    const firstKey = miniBoardCache.keys().next().value;
    if (firstKey !== undefined) miniBoardCache.delete(firstKey);
  }
  miniBoardCache.set(movesKey, entry);
  return entry;
}

export const MiniBoard: React.FC<MiniBoardProps> = React.memo(
  ({ moves, orientation, className = '' }) => {
    const movesKey = moves.join(' ');
    const { board, lastMove } = useMemo(
      () => getMiniBoardPosition(movesKey, moves),
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [movesKey]
    );

    const rows = orientation === 'w' ? WHITE_ORDER : BLACK_ORDER;
    const cols = orientation === 'w' ? WHITE_ORDER : BLACK_ORDER;

    return (
      <div
        className={`grid grid-cols-8 grid-rows-8 aspect-square rounded-lg overflow-hidden ring-1 ring-white/15 shadow-inner ${className}`}
      >
        {rows.map((r) =>
          cols.map((c) => {
            const sq = `${FILES[c]}${RANKS[r]}`;
            const isLight = (r + c) % 2 === 0;
            const isHighlight = lastMove?.from === sq || lastMove?.to === sq;
            const piece = board[r][c];
            return (
              <div
                key={sq}
                style={{
                  backgroundColor: isHighlight
                    ? isLight
                      ? '#A5B4FC'
                      : '#6366F1'
                    : isLight
                      ? '#D8DFEE'
                      : '#5A698E',
                }}
                className="flex items-center justify-center"
              >
                {piece && (
                  <ChessPieceSvg color={piece.color} type={piece.type} className="w-[88%] h-[88%]" />
                )}
              </div>
            );
          })
        )}
      </div>
    );
  }
);
