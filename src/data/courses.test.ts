import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { BUILTIN_COURSES } from './courses';
import { localizeCourse } from '../utils/courseLocalization';
import { exportCourseToPgn, importPgnToCourse } from '../utils/pgnParser';
import { buildMoveTree } from '../utils/moveTree';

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
});
