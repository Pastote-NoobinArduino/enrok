import { Chess } from 'chess.js';
import { Course, MoveTreeNode, OpeningLine } from '../types/chess';

/**
 * Flattens all lines inside a Course.
 */
export function getAllCourseLines(course: Course): Array<{
  unitId: string;
  lessonId: string;
  line: OpeningLine;
}> {
  const result: Array<{ unitId: string; lessonId: string; line: OpeningLine }> = [];
  for (const unit of course.units) {
    for (const lesson of unit.lessons) {
      for (const line of lesson.lines) {
        result.push({ unitId: unit.id, lessonId: lesson.id, line });
      }
    }
  }
  return result;
}

/**
 * Builds a merged move tree from a list of OpeningLines (for the Explorer & Variation Tree viewer).
 */
export function buildMoveTree(lines: OpeningLine[]): MoveTreeNode {
  const initialFen = lines[0]?.startFen ?? new Chess().fen();
  const root: MoveTreeNode = {
    id: 'root',
    ply: 0,
    san: 'Inicio',
    uci: '',
    fen: initialFen,
    from: '',
    to: '',
    lineIds: lines.map((l) => l.id),
    children: [],
    isMainline: true,
  };

  lines.forEach((line, lineIdx) => {
    const chess = new Chess(line.startFen);
    let current = root;

    line.moves.forEach((m, plyIdx) => {
      const moved = chess.move(m.san);
      if (!moved) return;

      const uci = `${moved.from}${moved.to}${moved.promotion ?? ''}`;
      let child = current.children.find((c) => c.san === moved.san);

      if (!child) {
        child = {
          id: `${current.id}_${moved.san}`,
          ply: plyIdx + 1,
          san: moved.san,
          uci,
          fen: chess.fen(),
          from: moved.from,
          to: moved.to,
          comment: m.comment,
          lineIds: [line.id],
          children: [],
          isMainline: lineIdx === 0 && current.isMainline && current.children.length === 0,
        };
        current.children.push(child);
      } else {
        if (!child.lineIds.includes(line.id)) {
          child.lineIds.push(line.id);
        }
        if (!child.comment && m.comment) {
          child.comment = m.comment;
        }
      }

      current = child;
    });
  });

  return root;
}

const repertoireMapCache = new WeakMap<Course, Map<string, Set<string>>>();

/**
 * Returns a lookup map: FEN (board+turn+castling+ep) -> Set of repertoire SANs for the player
 * across all lines of a course. Cached per Course object to avoid repeated Chess parsing.
 */
export function buildCourseRepertoireMap(course: Course): Map<string, Set<string>> {
  const cached = repertoireMapCache.get(course);
  if (cached) return cached;

  const map = new Map<string, Set<string>>();

  for (const { line } of getAllCourseLines(course)) {
    const chess = new Chess(line.startFen);
    for (const m of line.moves) {
      const turn = chess.turn();
      const key = normalizeFenKey(chess.fen());
      const played = chess.move(m.san);
      if (!played) break;

      if (turn === course.color) {
        let set = map.get(key);
        if (!set) {
          set = new Set<string>();
          map.set(key, set);
        }
        set.add(played.san);
      }
    }
  }

  repertoireMapCache.set(course, map);
  return map;
}

export function normalizeFenKey(fen: string): string {
  // Ignore halfmove clock and fullmove number so transpositions match cleanly
  return fen.split(' ').slice(0, 4).join(' ');
}
