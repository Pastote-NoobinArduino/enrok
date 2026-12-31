import { Chess } from 'chess.js';
import {
  AnnotatedMove,
  Course,
  CourseAccent,
  CourseUnit,
  Lesson,
  OpeningLine,
  PieceColor,
} from '../types/chess';
import { formatSan, spanishSanToEnglish } from './notation';

interface RawPgnNode {
  san: string;
  fen: string;
  ply: number;
  comment?: string;
  nag?: string;
  children: RawPgnNode[];
}

interface ParsedPgnGame {
  headers: Record<string, string>;
  startFen?: string;
  rootChildren: RawPgnNode[];
  warnings: string[];
}

type Token =
  | { type: 'comment'; value: string }
  | { type: 'lparen' }
  | { type: 'rparen' }
  | { type: 'nag'; value: string }
  | { type: 'result'; value: string }
  | { type: 'move'; value: string };

const NAG_TEXT: Record<string, string> = {
  $1: '!',
  $2: '?',
  $3: '!!',
  $4: '??',
  $5: '!?',
  $6: '?!',
};

function tokenizeMoveText(text: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const len = text.length;

  while (i < len) {
    const ch = text[i];

    // Skip whitespace
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    // Semicolon line comment
    if (ch === ';') {
      let end = text.indexOf('\n', i);
      if (end === -1) end = len;
      const val = text.slice(i + 1, end).trim();
      if (val) tokens.push({ type: 'comment', value: val });
      i = end + 1;
      continue;
    }

    // Brace comment { ... }
    if (ch === '{') {
      let end = text.indexOf('}', i + 1);
      if (end === -1) end = len;
      const raw = text.slice(i + 1, end);
      // Clean Lichess [%cal ...] / [%csl ...] / [%clk ...] tags nicely
      const cleaned = raw.replace(/\[%[a-zA-Z]+[^\]]*\]/g, '').replace(/\s+/g, ' ').trim();
      if (cleaned) tokens.push({ type: 'comment', value: cleaned });
      i = end + 1;
      continue;
    }

    if (ch === '(') {
      tokens.push({ type: 'lparen' });
      i++;
      continue;
    }

    if (ch === ')') {
      tokens.push({ type: 'rparen' });
      i++;
      continue;
    }

    // Read word token
    let j = i;
    while (j < len && !/[\s(){};]/.test(text[j])) {
      j++;
    }
    const word = text.slice(i, j);
    i = j;

    if (!word) continue;

    // Result tokens
    if (word === '1-0' || word === '0-1' || word === '1/2-1/2' || word === '*') {
      tokens.push({ type: 'result', value: word });
      continue;
    }

    // NAG tokens ($1, $2, etc.)
    if (/^\$\d+$/.test(word)) {
      tokens.push({ type: 'nag', value: word });
      continue;
    }

    // Move numbers like "1.", "12...", "1.e4" -> strip leading move numbers
    if (/^\d+\.+$/.test(word)) {
      continue;
    }

    const stripped = word.replace(/^\d+\.+/, '');
    if (!stripped) continue;

    tokens.push({ type: 'move', value: stripped });
  }

  return tokens;
}

function tryPlayMove(chess: Chess, rawMove: string): { san: string; nag?: string } | null {
  // Extract trailing !/? glyphs
  const nagMatch = rawMove.match(/([!?]+)$/);
  const nag = nagMatch ? nagMatch[1] : undefined;
  let candidate = rawMove.replace(/[!?]+$/, '').trim();
  if (!candidate) return null;

  candidate = candidate.replace(/0-0-0/g, 'O-O-O').replace(/0-0/g, 'O-O');

  // 1) Try standard English SAN directly
  try {
    const res = chess.move(candidate);
    if (res) return { san: res.san, nag };
  } catch {
    // fallback below
  }

  // 2) Try Spanish SAN conversion (C->N, A->B, T->R, D->Q, R->K)
  const converted = spanishSanToEnglish(candidate);
  if (converted !== candidate) {
    try {
      const res = chess.move(converted);
      if (res) return { san: res.san, nag };
    } catch {
      // fallback below
    }
  }

  // 3) Try sloppy / stripping + or #
  const cleanCandidate = converted.replace(/[+#]+$/, '');
  try {
    const res = chess.move(cleanCandidate);
    if (res) return { san: res.san, nag };
  } catch {
    // give up
  }

  return null;
}

function parseGameSection(section: string): ParsedPgnGame | null {
  const headers: Record<string, string> = {};
  const lines = section.split(/\r?\n/);
  const moveLines: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    const headerMatch = trimmed.match(/^\[([A-Za-z0-9_]+)\s+"(.*)"\]$/);
    if (headerMatch) {
      headers[headerMatch[1]] = headerMatch[2];
    } else if (trimmed.length > 0) {
      moveLines.push(trimmed);
    }
  }

  const moveText = moveLines.join(' ').trim();
  if (!moveText) return null;

  const startFen = headers.FEN && headers.FEN.trim() ? headers.FEN.trim() : undefined;
  const warnings: string[] = [];
  const tokens = tokenizeMoveText(moveText);

  const rootHolder: RawPgnNode = {
    san: '__ROOT__',
    fen: startFen ?? new Chess().fen(),
    ply: 0,
    children: [],
  };

  let idx = 0;

  function parseBranch(parentNode: RawPgnNode, baseFen: string, basePly: number) {
    const chess = new Chess(baseFen);
    let current = parentNode;
    let prevParent = parentNode;
    let prevFen = baseFen;
    let prevPly = basePly;
    let currentPly = basePly;

    while (idx < tokens.length) {
      const tok = tokens[idx];

      if (tok.type === 'rparen') {
        idx++;
        return;
      }

      if (tok.type === 'lparen') {
        idx++;
        // RAV branches off the position BEFORE `current` move
        parseBranch(prevParent, prevFen, prevPly);
        continue;
      }

      if (tok.type === 'comment') {
        if (current !== rootHolder) {
          current.comment = current.comment ? `${current.comment} ${tok.value}` : tok.value;
        }
        idx++;
        continue;
      }

      if (tok.type === 'nag') {
        if (current !== rootHolder && NAG_TEXT[tok.value]) {
          current.nag = NAG_TEXT[tok.value];
        }
        idx++;
        continue;
      }

      if (tok.type === 'result') {
        idx++;
        continue;
      }

      if (tok.type === 'move') {
        const beforeFen = chess.fen();
        const played = tryPlayMove(chess, tok.value);
        if (!played) {
          warnings.push(`Jugada ignorada o inválida: "${tok.value}"`);
          idx++;
          continue;
        }

        const afterFen = chess.fen();
        const nextPly = currentPly + 1;

        // Reuse existing identical child if present
        let child = current.children.find((c) => c.san === played.san);
        if (!child) {
          child = {
            san: played.san,
            fen: afterFen,
            ply: nextPly,
            nag: played.nag,
            children: [],
          };
          current.children.push(child);
        }

        prevParent = current;
        prevFen = beforeFen;
        prevPly = currentPly;
        current = child;
        currentPly = nextPly;
        idx++;
      }
    }
  }

  parseBranch(rootHolder, rootHolder.fen, 0);

  if (rootHolder.children.length === 0) return null;

  return {
    headers,
    startFen,
    rootChildren: rootHolder.children,
    warnings,
  };
}

/**
 * Splits a raw multi-game PGN file into individual game strings.
 */
function splitPgnGames(rawPgn: string): string[] {
  const normalized = rawPgn.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];

  const lines = normalized.split('\n');
  const games: string[] = [];
  let buffer: string[] = [];
  let hasMoveText = false;

  for (const line of lines) {
    const trimmed = line.trim();
    const isHeader = /^\[[A-Za-z0-9_]+\s+".*"\]$/.test(trimmed);

    if (isHeader && hasMoveText) {
      games.push(buffer.join('\n').trim());
      buffer = [line];
      hasMoveText = false;
    } else {
      if (!isHeader && trimmed.length > 0) {
        hasMoveText = true;
      }
      buffer.push(line);
    }
  }

  if (buffer.length > 0) {
    const joined = buffer.join('\n').trim();
    if (joined) games.push(joined);
  }

  return games;
}

interface ExtractedPath {
  moves: AnnotatedMove[];
  isMainline: boolean;
  branchMoveLabel?: string;
  chapterTitle: string;
  startFen?: string;
}

function extractPathsFromGame(game: ParsedPgnGame, gameIndex: number): ExtractedPath[] {
  const rawTitle =
    game.headers.ChapterName ||
    game.headers.Opening ||
    game.headers.Variation ||
    game.headers.Event ||
    `Capítulo ${gameIndex + 1}`;

  const chapterTitle =
    rawTitle === '?' || rawTitle.toLowerCase() === 'casual game'
      ? `Variante ${gameIndex + 1}`
      : rawTitle.includes(':')
        ? rawTitle.split(':').slice(1).join(':').trim() || rawTitle
        : rawTitle;

  const paths: ExtractedPath[] = [];

  function dfs(
    node: RawPgnNode,
    acc: AnnotatedMove[],
    stillMainline: boolean,
    branchLabel?: string
  ) {
    const noteParts: string[] = [];
    if (node.nag) noteParts.push(`(${node.nag})`);
    if (node.comment) noteParts.push(node.comment);

    const nextAcc: AnnotatedMove[] = [
      ...acc,
      {
        san: node.san,
        comment: noteParts.length > 0 ? noteParts.join(' ') : undefined,
      },
    ];

    if (node.children.length === 0) {
      paths.push({
        moves: nextAcc,
        isMainline: stillMainline,
        branchMoveLabel: branchLabel,
        chapterTitle,
        startFen: game.startFen,
      });
      return;
    }

    node.children.forEach((child, childIdx) => {
      const childIsMain = stillMainline && childIdx === 0;
      const moveNum = Math.floor((child.ply - 1) / 2) + 1;
      const prefix = (child.ply - 1) % 2 === 0 ? `${moveNum}.` : `${moveNum}...`;
      const nextBranchLabel =
        branchLabel ?? (!childIsMain ? `${prefix}${formatSan(child.san, 'es')}` : undefined);

      dfs(child, nextAcc, childIsMain, nextBranchLabel);
    });
  }

  game.rootChildren.forEach((child, childIdx) => {
    const isMain = childIdx === 0;
    const label = isMain ? undefined : `1.${formatSan(child.san, 'es')}`;
    dfs(child, [], isMain, label);
  });

  return paths;
}

export interface PgnImportPreview {
  course: Course;
  totalLines: number;
  mainlineCount: number;
  subvariationCount: number;
  warnings: string[];
}

export function importPgnToCourse(options: {
  rawPgn: string;
  title: string;
  subtitle?: string;
  color: PieceColor;
  accent?: CourseAccent;
}): PgnImportPreview {
  const sections = splitPgnGames(options.rawPgn);
  if (sections.length === 0) {
    throw new Error('El PGN está vacío. Pega al menos una línea con jugadas válidas.');
  }

  const allPaths: ExtractedPath[] = [];
  const allWarnings: string[] = [];

  sections.forEach((sec, idx) => {
    const parsed = parseGameSection(sec);
    if (!parsed) return;
    allWarnings.push(...parsed.warnings);
    allPaths.push(...extractPathsFromGame(parsed, idx));
  });

  if (allPaths.length === 0) {
    throw new Error('No se pudieron leer jugadas válidas en el PGN. Revisa el formato.');
  }

  const courseId = `custom-${Date.now().toString(36)}`;
  const mainPaths = allPaths.filter((p) => p.isMainline);
  const subPaths = allPaths.filter((p) => !p.isMainline);

  const buildLines = (paths: ExtractedPath[], prefix: string): OpeningLine[] =>
    paths.map((p, idx) => ({
      id: `${courseId}-${prefix}-${idx + 1}`,
      name: p.isMainline
        ? `${p.chapterTitle} (Línea Principal)`
        : `${p.chapterTitle} — Subvariante ${p.branchMoveLabel ?? idx + 1}`,
      summary: p.isMainline
        ? `Línea principal importada desde PGN (${p.moves.length} medias jugadas).`
        : `Desviación en ${p.branchMoveLabel ?? 'la apertura'} (${p.moves.length} medias jugadas).`,
      startFen: p.startFen,
      moves: p.moves,
    }));

  const chunkLessons = (
    lines: OpeningLine[],
    unitPrefix: string,
    kind: 'mainline' | 'subvariation'
  ): Lesson[] => {
    const chunkSize = 4;
    const lessons: Lesson[] = [];
    for (let i = 0; i < lines.length; i += chunkSize) {
      const slice = lines.slice(i, i + chunkSize);
      const num = Math.floor(i / chunkSize) + 1;
      lessons.push({
        id: `${courseId}-${unitPrefix}-l${num}`,
        title:
          kind === 'mainline'
            ? lessons.length === 0
              ? 'Líneas Principales'
              : `Líneas Principales ${num}`
            : `Subvariantes — Bloque ${num}`,
        subtitle: `${slice.length} ${slice.length === 1 ? 'variante' : 'variantes'} del estudio PGN`,
        kind,
        xpReward: kind === 'mainline' ? 40 : 50,
        lines: slice,
      });
    }
    return lessons;
  };

  const units: CourseUnit[] = [];

  if (mainPaths.length > 0) {
    const mainLines = buildLines(mainPaths, 'main');
    units.push({
      id: `${courseId}-u1`,
      title: 'Unidad 1: Variantes Principales',
      subtitle: 'Domina primero la columna vertebral del repertorio importado',
      kind: 'mainline',
      lessons: chunkLessons(mainLines, 'u1', 'mainline'),
    });
  }

  if (subPaths.length > 0) {
    const subLines = buildLines(subPaths, 'sub');
    units.push({
      id: `${courseId}-u2`,
      title: 'Unidad 2: Subvariantes y Desviaciones',
      subtitle: 'Todas las ramas secundarias entre paréntesis del PGN',
      kind: 'subvariations',
      lessons: chunkLessons(subLines, 'u2', 'subvariation'),
    });
  }

  const previewMoves = allPaths[0].moves.slice(0, 8).map((m) => m.san);

  const course: Course = {
    id: courseId,
    title: options.title.trim() || 'Mi Repertorio PGN',
    subtitle:
      options.subtitle?.trim() ||
      `Repertorio importado (${allPaths.length} ${allPaths.length === 1 ? 'línea' : 'líneas'})`,
    description: `Curso personalizado creado desde PGN con ${mainPaths.length} ${mainPaths.length === 1 ? 'línea principal' : 'líneas principales'} y ${subPaths.length} ${subPaths.length === 1 ? 'subvariante' : 'subvariantes'} entrenables estilo drill.`,
    color: options.color,
    eco: 'PGN',
    difficulty: 'Todos los niveles',
    isCustom: true,
    accent: options.accent ?? (options.color === 'w' ? 'indigo' : 'emerald'),
    iconPiece: options.color === 'w' ? 'N' : 'B',
    previewMoves,
    units,
  };

  return {
    course,
    totalLines: allPaths.length,
    mainlineCount: mainPaths.length,
    subvariationCount: subPaths.length,
    warnings: allWarnings,
  };
}

/**
 * Exports any Course into a clean, Lichess-compatible PGN string with subvariations and comments.
 */
export function exportCourseToPgn(course: Course): string {
  const blocks: string[] = [];

  for (const unit of course.units) {
    for (const lesson of unit.lessons) {
      for (const line of lesson.lines) {
        const headers = [
          `[Event "${course.title}: ${lesson.title} — ${line.name}"]`,
          `[Site "Gambitly Trainer"]`,
          `[White "${course.color === 'w' ? 'Alumno (Repertorio)' : 'Rival'}"]`,
          `[Black "${course.color === 'b' ? 'Alumno (Repertorio)' : 'Rival'}"]`,
          `[Result "*"]`,
        ];
        if (line.startFen) {
          headers.push(`[SetUp "1"]`, `[FEN "${line.startFen}"]`);
        }

        const moveChunks: string[] = [];
        line.moves.forEach((m, idx) => {
          const moveNum = Math.floor(idx / 2) + 1;
          if (idx % 2 === 0) {
            moveChunks.push(`${moveNum}. ${m.san}`);
          } else {
            if (idx === 0) moveChunks.push(`${moveNum}... ${m.san}`);
            else moveChunks.push(m.san);
          }
          if (m.comment) {
            moveChunks.push(`{ ${m.comment.replace(/[{}]/g, '')} }`);
          }
        });
        moveChunks.push('*');

        blocks.push(`${headers.join('\n')}\n\n${moveChunks.join(' ')}`);
      }
    }
  }

  return blocks.join('\n\n\n');
}
