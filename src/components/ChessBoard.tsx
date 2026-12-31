import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Chess, Square } from 'chess.js';
import { ArrowColor, BoardArrow, BoardThemeId, Language, PieceColor } from '../types/chess';
import { getText } from '../utils/i18n';
import { ChessPieceSvg } from './ChessPieces';

export interface SquareBadge {
  square: string;
  kind: 'correct' | 'wrong' | 'hint' | 'book';
}

interface ChessBoardProps {
  fen: string;
  orientation: PieceColor;
  theme?: BoardThemeId;
  language?: Language;
  interactive?: boolean;
  allowedColor?: PieceColor | 'both';
  lastMove?: { from: string; to: string } | null;
  arrows?: BoardArrow[];
  hintSquare?: string | null;
  badge?: SquareBadge | null;
  shakeKey?: number;
  onMove?: (from: string, to: string, promotion?: string) => boolean | void;
}

type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
interface SimplePiece {
  color: PieceColor;
  type: PieceType;
}

const BOARD_THEMES: Record<
  BoardThemeId,
  {
    light: string;
    dark: string;
    coordLight: string;
    coordDark: string;
    lastFrom: string;
    lastTo: string;
    selected: string;
  }
> = {
  chessly: {
    light: '#E2E7F4',
    dark: '#6D7BA3',
    coordLight: '#4E5B80',
    coordDark: '#DCE3F5',
    lastFrom: 'rgba(99, 102, 241, 0.42)',
    lastTo: 'rgba(99, 102, 241, 0.56)',
    selected: 'rgba(139, 92, 246, 0.55)',
  },
  emerald: {
    light: '#EEEED2',
    dark: '#769656',
    coordLight: '#5C7942',
    coordDark: '#EEEED2',
    lastFrom: 'rgba(246, 246, 105, 0.46)',
    lastTo: 'rgba(246, 246, 105, 0.62)',
    selected: 'rgba(186, 202, 43, 0.65)',
  },
  wood: {
    light: '#F0D9B5',
    dark: '#B58863',
    coordLight: '#8E6240',
    coordDark: '#F0D9B5',
    lastFrom: 'rgba(245, 198, 66, 0.42)',
    lastTo: 'rgba(245, 198, 66, 0.58)',
    selected: 'rgba(234, 179, 8, 0.55)',
  },
  classic: {
    light: '#DEE3E6',
    dark: '#8CA2AD',
    coordLight: '#5E7581',
    coordDark: '#E5EAED',
    lastFrom: 'rgba(56, 189, 248, 0.38)',
    lastTo: 'rgba(56, 189, 248, 0.54)',
    selected: 'rgba(99, 102, 241, 0.5)',
  },
};

const ARROW_STYLES: Record<ArrowColor, string> = {
  green: '#10B981',
  amber: '#F59E0B',
  red: '#EF4444',
  blue: '#38BDF8',
  purple: '#A855F7',
};

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

function squareToGrid(square: string, orientation: PieceColor): { col: number; row: number } {
  const fileIdx = FILES.indexOf(square[0]);
  const rankIdx = RANKS.indexOf(square[1]);
  const col = orientation === 'w' ? fileIdx : 7 - fileIdx;
  const row = orientation === 'w' ? rankIdx : 7 - rankIdx;
  return { col, row };
}

function squareToCoords(square: string, orientation: PieceColor): { x: number; y: number } {
  const { col, row } = squareToGrid(square, orientation);
  return { x: col * 100 + 50, y: row * 100 + 50 };
}

function boardToPieceMap(chess: Chess): Map<string, SimplePiece> {
  const map = new Map<string, SimplePiece>();
  const mat = chess.board();
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = mat[r][c];
      if (p) {
        map.set(`${FILES[c]}${RANKS[r]}`, { color: p.color, type: p.type });
      }
    }
  }
  return map;
}

interface MoveTransition {
  from: string;
  to: string;
}

interface CapturedGhost {
  square: string;
  piece: SimplePiece;
}

function computeBoardTransition(
  prevMap: Map<string, SimplePiece>,
  nextMap: Map<string, SimplePiece>,
  hintMove?: { from: string; to: string } | null
): { moves: MoveTransition[]; captures: CapturedGhost[]; appearedFresh: string[] } {
  const disappeared: Array<{ sq: string; piece: SimplePiece }> = [];
  const appeared: Array<{ sq: string; piece: SimplePiece }> = [];

  for (const [sq, p] of prevMap.entries()) {
    const np = nextMap.get(sq);
    if (!np || np.color !== p.color || np.type !== p.type) {
      disappeared.push({ sq, piece: p });
    }
  }

  for (const [sq, p] of nextMap.entries()) {
    const pp = prevMap.get(sq);
    if (!pp || pp.color !== p.color || pp.type !== p.type) {
      appeared.push({ sq, piece: p });
    }
  }

  // Only glide for single-move transitions (normal, capture, castle, en passant, promotion, or 1-ply step back)
  if (appeared.length === 0 || appeared.length > 2 || disappeared.length > 3) {
    return { moves: [], captures: [], appearedFresh: [] };
  }

  const usedDisappeared = new Set<number>();
  const usedAppeared = new Set<number>();
  const moves: MoveTransition[] = [];

  // 1) Prefer exact lastMove hint match if consistent
  if (hintMove) {
    const dIdx = disappeared.findIndex((d) => d.sq === hintMove.from);
    const aIdx = appeared.findIndex((a) => a.sq === hintMove.to);
    if (dIdx !== -1 && aIdx !== -1 && disappeared[dIdx].piece.color === appeared[aIdx].piece.color) {
      moves.push({ from: disappeared[dIdx].sq, to: appeared[aIdx].sq });
      usedDisappeared.add(dIdx);
      usedAppeared.add(aIdx);
    }
  }

  // 2) Match remaining appeared pieces with identical (color, type) disappeared pieces
  appeared.forEach((a, aIdx) => {
    if (usedAppeared.has(aIdx)) return;
    let bestD = -1;
    let bestDist = Infinity;
    disappeared.forEach((d, dIdx) => {
      if (usedDisappeared.has(dIdx)) return;
      if (d.piece.color === a.piece.color && d.piece.type === a.piece.type) {
        const dist =
          Math.abs(FILES.indexOf(d.sq[0]) - FILES.indexOf(a.sq[0])) +
          Math.abs(RANKS.indexOf(d.sq[1]) - RANKS.indexOf(a.sq[1]));
        if (dist < bestDist) {
          bestDist = dist;
          bestD = dIdx;
        }
      }
    });
    if (bestD !== -1) {
      moves.push({ from: disappeared[bestD].sq, to: a.sq });
      usedDisappeared.add(bestD);
      usedAppeared.add(aIdx);
    }
  });

  // 3) Fallback for pawn promotions (same color pawn disappeared, promoted piece appeared)
  appeared.forEach((a, aIdx) => {
    if (usedAppeared.has(aIdx)) return;
    const dIdx = disappeared.findIndex(
      (d, idx) => !usedDisappeared.has(idx) && d.piece.color === a.piece.color && d.piece.type === 'p'
    );
    if (dIdx !== -1) {
      moves.push({ from: disappeared[dIdx].sq, to: a.sq });
      usedDisappeared.add(dIdx);
      usedAppeared.add(aIdx);
    }
  });

  // Remaining disappeared pieces are captured pieces (fade-out ghost!)
  const captures: CapturedGhost[] = [];
  disappeared.forEach((d, idx) => {
    if (!usedDisappeared.has(idx)) {
      captures.push({ square: d.sq, piece: d.piece });
    }
  });

  // Remaining appeared pieces (e.g., restored captured piece when stepping backward with ←)
  const appearedFresh: string[] = [];
  appeared.forEach((a, idx) => {
    if (!usedAppeared.has(idx)) {
      appearedFresh.push(a.sq);
    }
  });

  return { moves, captures, appearedFresh };
}

export const ChessBoard: React.FC<ChessBoardProps> = ({
  fen,
  orientation,
  theme = 'chessly',
  language = 'es',
  interactive = true,
  allowedColor = 'both',
  lastMove,
  arrows = [],
  hintSquare,
  badge,
  shakeKey = 0,
  onMove,
}) => {
  const boardRef = useRef<HTMLDivElement>(null);
  const pieceWrapperRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const prevSnapshotRef = useRef<{
    fen: string;
    orientation: PieceColor;
    pieceMap: Map<string, SimplePiece>;
  } | null>(null);
  const skipNextAnimRef = useRef(false);

  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{
    from: string;
    to: string;
    color: PieceColor;
  } | null>(null);
  const [userArrows, setUserArrows] = useState<BoardArrow[]>([]);
  const [animatingSquares, setAnimatingSquares] = useState<Set<string>>(new Set());
  const [capturedGhosts, setCapturedGhosts] = useState<CapturedGhost[]>([]);
  const rightDragStartRef = useRef<string | null>(null);

  const [dragState, setDragState] = useState<{
    from: string;
    piece: SimplePiece;
    x: number;
    y: number;
    hoverSquare: string | null;
  } | null>(null);

  const palette = BOARD_THEMES[theme] ?? BOARD_THEMES.chessly;

  const chess = useMemo(() => {
    try {
      return new Chess(fen);
    } catch {
      return new Chess();
    }
  }, [fen]);

  const currentPieceMap = useMemo(() => boardToPieceMap(chess), [chess]);

  // Clear selection/user arrows when FEN changes
  useEffect(() => {
    setSelectedSquare(null);
    setPendingPromotion(null);
    setUserArrows([]);
  }, [fen]);

  // Smooth GPU-accelerated FLIP glide animation on every move (forward, castling, captures, and ←/→ replay!)
  useLayoutEffect(() => {
    const prev = prevSnapshotRef.current;
    prevSnapshotRef.current = { fen, orientation, pieceMap: currentPieceMap };

    if (!prev || prev.fen === fen || prev.orientation !== orientation) {
      return;
    }

    if (skipNextAnimRef.current) {
      skipNextAnimRef.current = false;
      return;
    }

    const { moves, captures, appearedFresh } = computeBoardTransition(
      prev.pieceMap,
      currentPieceMap,
      lastMove
    );

    if (moves.length === 0 && captures.length === 0 && appearedFresh.length === 0) {
      return;
    }

    const activeSet = new Set<string>();
    const runningAnims: Animation[] = [];

    for (const mv of moves) {
      const el = pieceWrapperRefs.current.get(mv.to);
      if (!el || typeof el.animate !== 'function') continue;

      const fromGrid = squareToGrid(mv.from, orientation);
      const toGrid = squareToGrid(mv.to, orientation);
      const dxPct = (fromGrid.col - toGrid.col) * 100;
      const dyPct = (fromGrid.row - toGrid.row) * 100;

      activeSet.add(mv.to);

      const anim = el.animate(
        [
          {
            transform: `translate(${dxPct}%, ${dyPct}%) scale(1)`,
            filter: 'drop-shadow(0 3px 4px rgba(0, 0, 0, 0.32))',
          },
          {
            transform: `translate(${dxPct * 0.42}%, ${dyPct * 0.42}%) scale(1.13)`,
            filter: 'drop-shadow(0 14px 16px rgba(0, 0, 0, 0.48))',
            offset: 0.45,
          },
          {
            transform: 'translate(0%, 0%) scale(1)',
            filter: 'drop-shadow(0 0px 0px rgba(0, 0, 0, 0))',
          },
        ],
        {
          duration: 280,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        }
      );
      runningAnims.push(anim);
    }

    // Subtle fade-in for restored pieces when stepping backward over a capture
    for (const sq of appearedFresh) {
      const el = pieceWrapperRefs.current.get(sq);
      if (!el || typeof el.animate !== 'function') continue;
      const anim = el.animate(
        [
          { opacity: 0, transform: 'scale(0.65)' },
          { opacity: 1, transform: 'scale(1)' },
        ],
        {
          duration: 220,
          easing: 'ease-out',
        }
      );
      runningAnims.push(anim);
    }

    if (activeSet.size > 0) {
      setAnimatingSquares(activeSet);
    }
    if (captures.length > 0) {
      setCapturedGhosts(captures);
    }

    const cleanupTimer = window.setTimeout(() => {
      setAnimatingSquares(new Set());
      setCapturedGhosts([]);
    }, 300);

    return () => {
      window.clearTimeout(cleanupTimer);
      runningAnims.forEach((a) => a.cancel());
    };
  }, [fen, orientation, currentPieceMap, lastMove]);

  const legalTargets = useMemo(() => {
    const activeSq = dragState?.from ?? selectedSquare;
    if (!activeSq || !interactive) return new Map<string, boolean>();
    const moves = chess.moves({ square: activeSq as Square, verbose: true });
    const map = new Map<string, boolean>();
    for (const m of moves) {
      map.set(m.to, Boolean(m.captured));
    }
    return map;
  }, [chess, selectedSquare, dragState?.from, interactive]);

  const checkedKingSquare = useMemo(() => {
    if (!chess.inCheck()) return null;
    const turn = chess.turn();
    const board = chess.board();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (p && p.type === 'k' && p.color === turn) {
          return `${FILES[c]}${RANKS[r]}`;
        }
      }
    }
    return null;
  }, [chess]);

  const canInteractWithPiece = (pieceColor: PieceColor): boolean => {
    if (!interactive) return false;
    if (chess.turn() !== pieceColor) return false;
    if (allowedColor !== 'both' && allowedColor !== pieceColor) return false;
    return true;
  };

  const getSquareFromPoint = (clientX: number, clientY: number): string | null => {
    const el = boardRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (
      clientX < rect.left ||
      clientX > rect.right ||
      clientY < rect.top ||
      clientY > rect.bottom
    ) {
      return null;
    }
    const col = Math.floor(((clientX - rect.left) / rect.width) * 8);
    const row = Math.floor(((clientY - rect.top) / rect.height) * 8);
    const clampedCol = Math.max(0, Math.min(7, col));
    const clampedRow = Math.max(0, Math.min(7, row));
    const file = orientation === 'w' ? FILES[clampedCol] : FILES[7 - clampedCol];
    const rank = orientation === 'w' ? RANKS[clampedRow] : RANKS[7 - clampedRow];
    return `${file}${rank}`;
  };

  const attemptMove = (from: string, to: string, viaDrag = false) => {
    if (!onMove || from === to) return;
    const verboseMoves = chess.moves({ square: from as Square, verbose: true });
    const matching = verboseMoves.filter((m) => m.to === to);
    if (matching.length === 0) return;

    const isPromotion = matching.some((m) => Boolean(m.promotion));
    if (isPromotion) {
      setPendingPromotion({ from, to, color: chess.turn() });
      setSelectedSquare(null);
      return;
    }

    if (viaDrag) {
      skipNextAnimRef.current = true;
    }
    onMove(from, to);
    setSelectedSquare(null);
  };

  // Global drag listeners
  useEffect(() => {
    if (!dragState) return;

    const handleMove = (e: PointerEvent) => {
      const hoverSq = getSquareFromPoint(e.clientX, e.clientY);
      setDragState((prev) =>
        prev
          ? {
              ...prev,
              x: e.clientX,
              y: e.clientY,
              hoverSquare: hoverSq,
            }
          : null
      );
    };

    const handleUp = (e: PointerEvent) => {
      const dropSq = getSquareFromPoint(e.clientX, e.clientY);
      const fromSq = dragState.from;
      setDragState(null);
      if (dropSq && dropSq !== fromSq) {
        attemptMove(fromSq, dropSq, true);
      }
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };
  });

  const orderedRows = orientation === 'w' ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0];
  const orderedCols = orientation === 'w' ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0];
  const boardMatrix = chess.board();
  const combinedArrows = [...arrows, ...userArrows];

  return (
    <div
      key={shakeKey}
      className={`relative select-none rounded-2xl overflow-hidden shadow-2xl shadow-black/60 ring-1 ring-white/10 ${
        shakeKey > 0 ? 'animate-board-shake' : ''
      }`}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div
        ref={boardRef}
        className="relative grid grid-cols-8 grid-rows-8 aspect-square w-full touch-none"
      >
        {orderedRows.map((r, visualRowIdx) =>
          orderedCols.map((c, visualColIdx) => {
            const square = `${FILES[c]}${RANKS[r]}`;
            const isLight = (r + c) % 2 === 0;
            const piece = boardMatrix[r][c];
            const isSelected = selectedSquare === square;
            const isLastFrom = lastMove?.from === square;
            const isLastTo = lastMove?.to === square;
            const isLegalTarget = legalTargets.has(square);
            const isCaptureTarget = legalTargets.get(square) === true;
            const isHint = hintSquare === square;
            const isKingCheck = checkedKingSquare === square;
            const isHoverTarget = dragState?.hoverSquare === square && isLegalTarget;
            const isDraggingOrigin = dragState?.from === square;
            const isAnimatingHere = animatingSquares.has(square);
            const capturedGhost = capturedGhosts.find((g) => g.square === square);

            let overlayBg: string | undefined;
            if (isSelected) overlayBg = palette.selected;
            else if (isLastTo) overlayBg = palette.lastTo;
            else if (isLastFrom) overlayBg = palette.lastFrom;

            const showRankLabel = visualColIdx === 0;
            const showFileLabel = visualRowIdx === 7;

            return (
              <div
                key={square}
                data-square={square}
                style={{ backgroundColor: isLight ? palette.light : palette.dark }}
                className={`relative flex items-center justify-center cursor-pointer ${
                  isAnimatingHere ? 'z-30' : 'z-0'
                }`}
                onPointerDown={(e) => {
                  // Right click draws tactical arrows
                  if (e.button === 2) {
                    rightDragStartRef.current = square;
                    return;
                  }
                  if (e.button !== 0) return;
                  if (userArrows.length > 0) setUserArrows([]);

                  if (selectedSquare && legalTargets.has(square)) {
                    attemptMove(selectedSquare, square, false);
                    return;
                  }

                  if (piece && canInteractWithPiece(piece.color)) {
                    setSelectedSquare(square);
                    setDragState({
                      from: square,
                      piece: { color: piece.color, type: piece.type },
                      x: e.clientX,
                      y: e.clientY,
                      hoverSquare: square,
                    });
                  } else {
                    setSelectedSquare(null);
                  }
                }}
                onPointerUp={(e) => {
                  if (e.button === 2 && rightDragStartRef.current) {
                    const fromSq = rightDragStartRef.current;
                    rightDragStartRef.current = null;
                    if (fromSq !== square) {
                      setUserArrows((prev) => {
                        const exists = prev.some((a) => a.from === fromSq && a.to === square);
                        if (exists) {
                          return prev.filter((a) => !(a.from === fromSq && a.to === square));
                        }
                        return [...prev, { from: fromSq, to: square, color: 'amber' }];
                      });
                    }
                  }
                }}
              >
                {/* Highlight overlay */}
                {overlayBg && (
                  <div
                    className="absolute inset-0 pointer-events-none"
                    style={{ backgroundColor: overlayBg }}
                  />
                )}

                {/* Hint square pulsing ring */}
                {isHint && (
                  <div className="absolute inset-1 rounded-lg ring-4 ring-amber-400/90 bg-amber-400/20 animate-pulse pointer-events-none" />
                )}

                {/* King in check glow */}
                {isKingCheck && (
                  <div
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      background:
                        'radial-gradient(circle, rgba(239,68,68,0.85) 0%, rgba(239,68,68,0.35) 58%, transparent 78%)',
                    }}
                  />
                )}

                {/* Drag hover ring */}
                {isHoverTarget && (
                  <div className="absolute inset-0 ring-4 ring-inset ring-indigo-300/90 pointer-events-none" />
                )}

                {/* Legal move dot or capture ring */}
                {isLegalTarget && !isCaptureTarget && (
                  <div className="w-[30%] h-[30%] rounded-full bg-slate-950/28 pointer-events-none z-10" />
                )}
                {isLegalTarget && isCaptureTarget && (
                  <div className="absolute inset-[7%] rounded-full border-[5px] border-slate-950/30 pointer-events-none z-10" />
                )}

                {/* Captured piece fade-out ghost */}
                {capturedGhost && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10 animate-capture-fade">
                    <div className="w-[86%] h-[86%]">
                      <ChessPieceSvg
                        color={capturedGhost.piece.color}
                        type={capturedGhost.piece.type}
                      />
                    </div>
                  </div>
                )}

                {/* Piece wrapped in full-square container so % translations = exact square units */}
                {piece && (
                  <div
                    ref={(el) => {
                      if (el) pieceWrapperRefs.current.set(square, el);
                      else pieceWrapperRefs.current.delete(square);
                    }}
                    className={`w-full h-full flex items-center justify-center pointer-events-none will-change-transform ${
                      isAnimatingHere ? 'z-30' : 'z-10'
                    }`}
                  >
                    <div
                      className={`w-[86%] h-[86%] transition-opacity duration-150 ${
                        isDraggingOrigin ? 'opacity-25 scale-90' : 'opacity-100'
                      }`}
                    >
                      <ChessPieceSvg color={piece.color} type={piece.type} />
                    </div>
                  </div>
                )}

                {/* Board coordinates */}
                {showRankLabel && (
                  <span
                    style={{ color: isLight ? palette.coordLight : palette.coordDark }}
                    className="absolute top-0.5 left-1 text-[10px] sm:text-[11px] font-bold leading-none pointer-events-none select-none z-10"
                  >
                    {RANKS[r]}
                  </span>
                )}
                {showFileLabel && (
                  <span
                    style={{ color: isLight ? palette.coordLight : palette.coordDark }}
                    className="absolute bottom-0.5 right-1 text-[10px] sm:text-[11px] font-bold leading-none pointer-events-none select-none z-10"
                  >
                    {FILES[c]}
                  </span>
                )}
              </div>
            );
          })
        )}

        {/* SVG Tactical & Engine Arrows Overlay (uniform translucency with zero seam overlap) */}
        {combinedArrows.length > 0 && (
          <svg
            viewBox="0 0 800 800"
            className="absolute inset-0 w-full h-full pointer-events-none z-20"
          >
            <defs>
              {(['green', 'amber', 'red', 'blue', 'purple'] as ArrowColor[]).map((col) => (
                <marker
                  key={col}
                  id={`arrowhead-${col}`}
                  markerWidth="4.2"
                  markerHeight="4.2"
                  refX="2.5"
                  refY="2.1"
                  orient="auto"
                >
                  <polygon points="0 0, 4.2 2.1, 0 4.2" fill={ARROW_STYLES[col]} />
                </marker>
              ))}
            </defs>
            <g opacity="0.56">
              {combinedArrows.map((arrow, idx) => {
                const from = squareToCoords(arrow.from, orientation);
                const to = squareToCoords(arrow.to, orientation);
                const dx = to.x - from.x;
                const dy = to.y - from.y;
                const dist = Math.hypot(dx, dy);
                if (dist < 1) return null;
                const startOffset = 18;
                const endOffset = 26;
                const x1 = from.x + (dx / dist) * startOffset;
                const y1 = from.y + (dy / dist) * startOffset;
                const x2 = to.x - (dx / dist) * endOffset;
                const y2 = to.y - (dy / dist) * endOffset;
                const colorKey: ArrowColor = arrow.color ?? 'green';
                return (
                  <line
                    key={`${arrow.from}-${arrow.to}-${idx}`}
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke={ARROW_STYLES[colorKey]}
                    strokeWidth="15"
                    strokeLinecap="round"
                    markerEnd={`url(#arrowhead-${colorKey})`}
                  />
                );
              })}
            </g>
          </svg>
        )}

        {/* Dedicated Top-Layer Feedback Badge (✓ / ✕ / !) — never clipped by adjacent squares or board edges */}
        {badge && (() => {
          const { col, row } = squareToGrid(badge.square, orientation);
          if (col < 0 || col > 7 || row < 0 || row > 7) return null;
          return (
            <div className="absolute inset-0 pointer-events-none z-[35]">
              <div
                style={{
                  left: `${col * 12.5}%`,
                  top: `${row * 12.5}%`,
                  width: '12.5%',
                  height: '12.5%',
                }}
                className="absolute"
              >
                <div
                  key={`${badge.square}-${badge.kind}`}
                  data-feedback-badge={badge.kind}
                  className={`absolute top-0.5 right-0.5 w-5 h-5 sm:w-6 sm:h-6 rounded-full flex items-center justify-center text-[11px] sm:text-xs font-extrabold text-white shadow-lg ring-2 ring-[#0B0F19] animate-badge-pop ${
                    badge.kind === 'correct'
                      ? 'bg-emerald-500'
                      : badge.kind === 'wrong'
                        ? 'bg-rose-500'
                        : badge.kind === 'hint'
                          ? 'bg-amber-500'
                          : 'bg-indigo-500'
                  }`}
                >
                  {badge.kind === 'correct'
                    ? '✓'
                    : badge.kind === 'wrong'
                      ? '✕'
                      : badge.kind === 'hint'
                        ? '!'
                        : '★'}
                </div>
              </div>
            </div>
          );
        })()}

        {/* Pawn Promotion Picker */}
        {pendingPromotion && (
          <div className="absolute inset-0 z-40 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center">
            <div className="bg-[#151C2F] border border-indigo-400/30 rounded-2xl p-4 shadow-2xl">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-300 mb-3 text-center">
                {getText(language).board.choosePromotion}
              </p>
              <div className="flex gap-2">
                {(['q', 'r', 'b', 'n'] as const).map((promo) => (
                  <button
                    key={promo}
                    type="button"
                    onClick={() => {
                      onMove?.(pendingPromotion.from, pendingPromotion.to, promo);
                      setPendingPromotion(null);
                    }}
                    className="w-16 h-16 rounded-xl bg-slate-800/90 hover:bg-indigo-600/40 border border-white/10 hover:border-indigo-400 p-2 transition cursor-pointer"
                  >
                    <ChessPieceSvg color={pendingPromotion.color} type={promo} />
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Floating dragged piece */}
      {dragState && (
        <div
          className="fixed pointer-events-none z-50 w-16 h-16 -translate-x-1/2 -translate-y-1/2 drop-shadow-2xl scale-110"
          style={{ left: dragState.x, top: dragState.y }}
        >
          <ChessPieceSvg color={dragState.piece.color} type={dragState.piece.type} />
        </div>
      )}
    </div>
  );
};
