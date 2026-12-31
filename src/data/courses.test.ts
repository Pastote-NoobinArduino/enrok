import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { BUILTIN_COURSES } from './courses';
import { localizeCourse } from '../utils/courseLocalization';
import { exportCourseToPgn, importPgnToCourse } from '../utils/pgnParser';
import { buildMoveTree, shuffleDrillQueue } from '../utils/moveTree';
import { buildMistakeAnalysis } from '../utils/mistakeAnalyzer';

describe('Opening courses integrity', () => {
  it('validates every single move in every course line and preview using chess.js', () => {
    const seenLineIds = new Set<string>();
    const seenLessonIds = new Set<string>();

    for (const course of BUILTIN_COURSES) {
      // Verify previewMoves
      const previewChess = new Chess();
      for (const san of course.previewMoves) {
        const res = previewChess.move(san);
        expect(res, `Invalid preview move "${san}" in course ${course.id}`).not.toBeNull();
      }

      for (const unit of course.units) {
        for (const lesson of unit.lessons) {
          expect(seenLessonIds.has(lesson.id), `Duplicate lesson id ${lesson.id}`).toBe(false);
          seenLessonIds.add(lesson.id);
          expect(lesson.lines.length, `Empty lesson ${lesson.id}`).toBeGreaterThan(0);

          for (const line of lesson.lines) {
            expect(seenLineIds.has(line.id), `Duplicate line id ${line.id}`).toBe(false);
            seenLineIds.add(line.id);

            const chess = new Chess(line.startFen);
            line.moves.forEach((m, idx) => {
              const played = chess.move(m.san);
              expect(
                played,
                `Illegal move #${idx + 1} "${m.san}" in ${course.id} -> ${line.id}`
              ).not.toBeNull();
            });
          }
        }
      }
    }
  });

  it('parses nested PGN subvariations, comments, and Spanish SAN notation cleanly', () => {
    const samplePgn = `
[Event "Estudio Vienesa"]
[White "Blancas"]
[Black "Negras"]

1. e4 e5 2. Cc3 Cf6 {Respuesta principal} 3. f4 d5 (3... exf4 {Gambito aceptado} 4. e5 Cg8 5. Cf3) 4. fxe5 Cxe4 5. Cf3 (5. Df3 {Variante agresiva} Cxc3 6. bxc3) 5... Ae7 6. d4 *
`;
    const preview = importPgnToCourse({
      rawPgn: samplePgn,
      title: 'Mi Estudio Vienés',
      color: 'w',
    });

    expect(preview.totalLines).toBe(3);
    expect(preview.mainlineCount).toBe(1);
    expect(preview.subvariationCount).toBe(2);
    expect(preview.warnings).toHaveLength(0);
    expect(preview.course.units).toHaveLength(2);

    const tree = buildMoveTree(
      preview.course.units.flatMap((u) => u.lessons.flatMap((l) => l.lines))
    );
    expect(tree.children[0].san).toBe('e4');
  });

  it('round-trips a built-in course through PGN export and re-import', () => {
    const vienna = BUILTIN_COURSES[0];
    const pgn = exportCourseToPgn(vienna);
    const reimported = importPgnToCourse({
      rawPgn: pgn,
      title: 'Vienesa Exportada',
      color: 'w',
    });

    const originalLineCount = vienna.units.reduce(
      (sum, u) => sum + u.lessons.reduce((s, l) => s + l.lines.length, 0),
      0
    );
    expect(reimported.totalLines).toBe(originalLineCount);
    expect(reimported.warnings).toHaveLength(0);
  });

  it('localizes all built-in courses to English while keeping every ID and SAN move intact', () => {
    for (const course of BUILTIN_COURSES) {
      const en = localizeCourse(course, 'en');
      expect(en.id).toBe(course.id);
      expect(en.title).not.toBe(course.title);
      expect(en.units.length).toBe(course.units.length);
      en.units.forEach((u, ui) => {
        expect(u.id).toBe(course.units[ui].id);
        expect(u.title).not.toBe(course.units[ui].title);
        u.lessons.forEach((l, li) => {
          expect(l.id).toBe(course.units[ui].lessons[li].id);
          l.lines.forEach((ln, lni) => {
            const origLine = course.units[ui].lessons[li].lines[lni];
            expect(ln.id).toBe(origLine.id);
            expect(ln.moves.map((m) => m.san)).toEqual(origLine.moves.map((m) => m.san));
          });
        });
      });
    }
  });

  it('shuffles drill queues so the original first variation is never first when 2+ lines exist', () => {
    const sample = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }];
    for (let trial = 0; trial < 40; trial++) {
      const shuffled = shuffleDrillQueue(sample, (x) => x.id);
      expect(shuffled).toHaveLength(sample.length);
      expect(shuffled[0].id).not.toBe('a');
      expect(new Set(shuffled.map((x) => x.id))).toEqual(new Set(['a', 'b', 'c', 'd']));
    }
  });

  it('diagnoses hung pieces and builds interactive Stockfish refutation steps on mistakes', () => {
    const before = new Chess();
    before.move('e4');
    before.move('e5');
    const beforeFen = before.fen();
    const wrong = before.move('Qh5'); // not hanging yet; let's test hanging queen: 1.e4 e5 2.Qg4?? d5 / or 1.e4 e5 2.Nf3 Nc6 3.Nxe5?? Nxe5
    expect(wrong).not.toBeNull();

    const pos = new Chess();
    pos.move('e4');
    pos.move('e5');
    pos.move('Nf3');
    pos.move('Nc6');
    const posBefore = pos.fen();
    const blunder = pos.move('Nxe5')!;
    const posAfter = pos.fen();

    const analysis = buildMistakeAnalysis({
      beforeFen: posBefore,
      afterFen: posAfter,
      wrongMove: { san: blunder.san, from: blunder.from, to: blunder.to, piece: blunder.piece },
      expectedSan: 'Bc4',
      playerColor: 'w',
      beforeEval: {
        fen: posBefore,
        depth: 10,
        nps: 1000,
        lines: [{ multipv: 1, depth: 10, scoreCp: 30, pvUci: ['f1c4'], pvSan: ['Bc4'] }],
        isThinking: false,
      },
      afterEval: {
        fen: posAfter,
        depth: 11,
        nps: 1000,
        lines: [
          {
            multipv: 1,
            depth: 11,
            scoreCp: -320,
            pvUci: ['c6e5', 'd2d4', 'e5c6'],
            pvSan: ['Nxe5', 'd4', 'Nc6'],
          },
        ],
        isThinking: false,
      },
      language: 'es',
      notation: 'es',
    });

    expect(analysis.severity).toBe('blunder');
    expect(analysis.reason).toContain('caballo');
    expect(analysis.reason).toContain('e5');
    expect(analysis.refutationSteps.length).toBeGreaterThanOrEqual(4);
    expect(analysis.refutationArrow).toEqual({ from: 'c6', to: 'e5' });
    expect(beforeFen).toBeTruthy();
  });
});
