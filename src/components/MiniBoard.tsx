import React, { useMemo } from 'react';
import { Chess } from 'chess.js';
import { PieceColor } from '../types/chess';
import { ChessPieceSvg } from './ChessPieces';

interface MiniBoardProps {
  moves: string[];
  orientation: PieceColor;
  className?: string;
}

export const MiniBoard: React.FC<MiniBoardProps> = ({ moves, orientation, className = '' }) => {
  const { board, lastMove } = useMemo(() => {
    const chess = new Chess();
    let last: { from: string; to: string } | null = null;
    for (const san of moves) {
      const m = chess.move(san);
      if (!m) break;
      last = { from: m.from, to: m.to };
    }
    return { board: chess.board(), lastMove: last };
  }, [moves]);

  const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  const ranks = ['8', '7', '6', '5', '4', '3', '2', '1'];
  const rows = orientation === 'w' ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0];
  const cols = orientation === 'w' ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0];

  return (
    <div
      className={`grid grid-cols-8 grid-rows-8 aspect-square rounded-lg overflow-hidden ring-1 ring-white/15 shadow-inner ${className}`}
    >
      {rows.map((r) =>
        cols.map((c) => {
          const sq = `${files[c]}${ranks[r]}`;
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
              {piece && <ChessPieceSvg color={piece.color} type={piece.type} className="w-[88%] h-[88%]" />}
            </div>
          );
        })
      )}
    </div>
  );
};
