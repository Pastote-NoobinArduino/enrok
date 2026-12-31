import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  Crown,
  Download,
  Flame,
  GitBranch,
  Lock,
  Play,
  Sparkles,
  Star,
  Swords,
  Unlock,
  Zap,
} from 'lucide-react';
import { Course, Lesson, UnitKind, UserProgress } from '../types/chess';
import { getAllCourseLines } from '../utils/moveTree';

interface CoursePathViewProps {
  course: Course;
  progress: UserProgress;
  onBack: () => void;
  onStartLesson: (course: Course, lesson: Lesson, mode: 'learn' | 'drill') => void;
  onStartFullCourseDrill: (course: Course) => void;
  onOpenExplorer: (course: Course) => void;
  onOpenExportPgn: (courseId: string) => void;
  onToggleUnlockAll: () => void;
}

const UNIT_STYLES: Record<
  UnitKind,
  { banner: string; badge: string; nodeBg: string; nodeShadow: string; label: string }
> = {
  mainline: {
    banner: 'from-indigo-600/90 to-violet-700/90 border-indigo-400/40',
    badge: 'bg-indigo-950/60 text-indigo-100',
    nodeBg: 'bg-indigo-500 hover:bg-indigo-400',
    nodeShadow: 'shadow-[0_6px_0_0_#3730a3]',
    label: 'Principales',
  },
  responses: {
    banner: 'from-sky-600/90 to-indigo-700/90 border-sky-400/40',
    badge: 'bg-sky-950/60 text-sky-100',
    nodeBg: 'bg-sky-500 hover:bg-sky-400',
    nodeShadow: 'shadow-[0_6px_0_0_#0369a1]',
    label: 'Respuestas Clave',
  },
  subvariations: {
    banner: 'from-emerald-600/90 to-teal-700/90 border-emerald-400/40',
    badge: 'bg-emerald-950/60 text-emerald-100',
    nodeBg: 'bg-emerald-500 hover:bg-emerald-400',
    nodeShadow: 'shadow-[0_6px_0_0_#047857]',
    label: 'Subvariantes',
  },
  traps: {
    banner: 'from-amber-600/90 to-rose-700/90 border-amber-400/40',
    badge: 'bg-amber-950/60 text-amber-100',
    nodeBg: 'bg-amber-500 hover:bg-amber-400',
    nodeShadow: 'shadow-[0_6px_0_0_#b45309]',
    label: 'Celadas y Boss',
  },
};

export const CoursePathView: React.FC<CoursePathViewProps> = ({
  course,
  progress,
  onBack,
  onStartLesson,
  onStartFullCourseDrill,
  onOpenExplorer,
  onOpenExportPgn,
  onToggleUnlockAll,
}) => {
  const flatLessons = useMemo(
    () =>
      course.units.flatMap((u, unitIdx) =>
        u.lessons.map((lesson) => ({ unit: u, unitIdx, lesson }))
      ),
    [course]
  );

  // Determine first incomplete lesson to highlight as "Current"
  const activeLessonId = useMemo(() => {
    for (const item of flatLessons) {
      const lp = progress.lessonProgress[item.lesson.id];
      if (!lp || !lp.drilled) return item.lesson.id;
    }
    return flatLessons[0]?.lesson.id ?? '';
  }, [flatLessons, progress.lessonProgress]);

  const [selectedLessonId, setSelectedLessonId] = useState<string>(activeLessonId);

  const selectedEntry = useMemo(
    () => flatLessons.find((f) => f.lesson.id === selectedLessonId) ?? flatLessons[0],
    [flatLessons, selectedLessonId]
  );

  const allCourseLines = useMemo(() => getAllCourseLines(course), [course]);
  const masteredCount = allCourseLines.filter(
    ({ line }) => (progress.lineProgress[line.id]?.mastery ?? 0) >= 3
  ).length;
  const coursePct =
    allCourseLines.length > 0 ? Math.round((masteredCount / allCourseLines.length) * 100) : 0;

  // Check if a unit is unlocked (Unit 0 always unlocked; Unit N unlocks when prior unit has at least 1 drilled/learned lesson, or if unlockAllUnits is true)
  const isLessonUnlocked = (lessonId: string): boolean => {
    if (progress.settings.unlockAllUnits) return true;
    const idx = flatLessons.findIndex((f) => f.lesson.id === lessonId);
    if (idx <= 0) return true;
    const prevLesson = flatLessons[idx - 1].lesson;
    const prevProg = progress.lessonProgress[prevLesson.id];
    return Boolean(prevProg && (prevProg.learned || prevProg.drilled));
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Top Course Banner */}
      <div className="rounded-3xl bg-[#13192B] border border-white/10 p-5 sm:p-6 shadow-xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="px-3 py-1.5 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-xs font-bold text-slate-200 flex items-center gap-1.5 border border-white/8 transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Todos los cursos
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onToggleUnlockAll}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition cursor-pointer ${
                progress.settings.unlockAllUnits
                  ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300'
                  : 'bg-slate-800/80 border-white/10 text-slate-300 hover:text-white'
              }`}
              title="Activa para saltar directamente a cualquier subvariante sin completar las anteriores"
            >
              {progress.settings.unlockAllUnits ? (
                <Unlock className="w-3.5 h-3.5" />
              ) : (
                <Lock className="w-3.5 h-3.5" />
              )}
              {progress.settings.unlockAllUnits ? 'Modo Libre (Todo abierto)' : 'Camino Progresivo'}
            </button>
            <button
              type="button"
              onClick={() => onOpenExportPgn(course.id)}
              className="px-3 py-1.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-xs font-bold text-slate-200 border border-white/10 flex items-center gap-1.5 transition cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Exportar PGN
            </button>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`px-2.5 py-0.5 rounded-md text-[11px] font-extrabold uppercase ${
                  course.color === 'w'
                    ? 'bg-slate-100 text-slate-900'
                    : 'bg-slate-800 text-slate-100 border border-white/15'
                }`}
              >
                {course.color === 'w' ? '♔ Entrenando Blancas' : '♚ Entrenando Negras'}
              </span>
              <span className="text-xs font-mono-chess text-slate-400">{course.eco}</span>
              <span className="text-xs text-indigo-300 font-semibold">
                · {allCourseLines.length} {allCourseLines.length === 1 ? 'variante total' : 'variantes totales'}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white">{course.title}</h1>
            <p className="text-sm text-slate-300 max-w-2xl">{course.description}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onStartFullCourseDrill(course)}
              className="btn-3d px-5 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs sm:text-sm font-extrabold flex items-center gap-2 shadow-[0_4px_0_0_#3730a3] cursor-pointer"
            >
              <Flame className="w-4 h-4 fill-amber-300 text-amber-300" />
              Maratón Drill ({allCourseLines.length} {allCourseLines.length === 1 ? 'línea' : 'líneas'})
            </button>
            <button
              type="button"
              onClick={() => onOpenExplorer(course)}
              className="btn-3d px-4 py-3 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs sm:text-sm font-bold border border-white/10 flex items-center gap-2 shadow-[0_4px_0_0_#0f172a] cursor-pointer"
            >
              <GitBranch className="w-4 h-4 text-sky-400" />
              Árbol + Stockfish
            </button>
          </div>
        </div>

        {/* Mastery bar */}
        <div className="pt-1 space-y-1.5">
          <div className="flex justify-between text-xs font-bold">
            <span className="text-slate-300">
              Dominio del curso: {masteredCount} de {allCourseLines.length} variantes dominadas
            </span>
            <span className="text-emerald-300">{coursePct}%</span>
          </div>
          <div className="h-2.5 rounded-full bg-slate-900 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-violet-500 to-emerald-400 transition-all duration-500"
              style={{ width: `${coursePct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Main Split: Duolingo Path (left) + Selected Lesson Inspector (right sticky) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Duolingo Winding Lesson Path */}
        <div className="lg:col-span-7 space-y-8">
          {course.units.map((unit, uIdx) => {
            const style = UNIT_STYLES[unit.kind] ?? UNIT_STYLES.mainline;
            return (
              <div key={unit.id} className="space-y-5">
                {/* Unit Banner */}
                <div
                  className={`rounded-2xl bg-gradient-to-r ${style.banner} border p-4 sm:p-5 shadow-lg flex items-center justify-between gap-3`}
                >
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase ${style.badge}`}>
                        Unidad {uIdx + 1} · {style.label}
                      </span>
                    </div>
                    <h2 className="text-base sm:text-lg font-extrabold text-white">{unit.title}</h2>
                    <p className="text-xs text-white/80 mt-0.5">{unit.subtitle}</p>
                  </div>
                  <div className="hidden sm:flex flex-col items-end shrink-0 text-white/90 text-xs font-bold">
                    <span>{unit.lessons.length} {unit.lessons.length === 1 ? 'lección' : 'lecciones'}</span>
                    <span className="text-white/70 text-[11px]">
                      {(() => {
                        const count = unit.lessons.reduce((acc, l) => acc + l.lines.length, 0);
                        return `${count} ${count === 1 ? 'variante' : 'variantes'}`;
                      })()}
                    </span>
                  </div>
                </div>

                {/* Winding Lesson Nodes */}
                <div className="relative flex flex-col items-center gap-6 py-2">
                  {unit.lessons.map((lesson, lIdx) => {
                    const unlocked = isLessonUnlocked(lesson.id);
                    const lp = progress.lessonProgress[lesson.id];
                    const isCurrent = lesson.id === activeLessonId;
                    const isSelected = selectedEntry?.lesson.id === lesson.id;
                    const stars = lp?.stars ?? 0;
                    const masteredInLesson = lesson.lines.filter(
                      (ln) => (progress.lineProgress[ln.id]?.mastery ?? 0) >= 3
                    ).length;

                    // Duolingo sine-wave horizontal offset
                    const offsets = [0, -48, 0, 48];
                    const offsetX = offsets[(uIdx + lIdx) % offsets.length];

                    return (
                      <div
                        key={lesson.id}
                        className="relative flex flex-col items-center"
                        style={{ transform: `translateX(${offsetX}px)` }}
                      >
                        {/* Connector line to next node */}
                        {lIdx < unit.lessons.length - 1 && (
                          <div className="absolute top-16 h-12 w-0.5 border-l-2 border-dashed border-slate-700/80 pointer-events-none" />
                        )}

                        {/* Floating clickable "EMPEZAR" bubble on active lesson */}
                        {isCurrent && unlocked && (
                          <button
                            type="button"
                            onClick={() =>
                              onStartLesson(course, lesson, lp?.learned ? 'drill' : 'learn')
                            }
                            className="mb-2 px-3.5 py-1 rounded-xl bg-white hover:bg-indigo-50 text-indigo-950 text-[11px] font-extrabold uppercase tracking-wider shadow-lg animate-float-slow cursor-pointer transition"
                          >
                            {lp?.learned ? '¡Hacer Drill ▶!' : '¡Empezar clase ▶!'}
                          </button>
                        )}

                        {/* Circular Tactile Duolingo Node */}
                        <button
                          type="button"
                          onClick={() => {
                            if (!unlocked) {
                              setSelectedLessonId(lesson.id);
                              return;
                            }
                            if (isSelected || isCurrent) {
                              onStartLesson(course, lesson, lp?.learned ? 'drill' : 'learn');
                            } else {
                              setSelectedLessonId(lesson.id);
                            }
                          }}
                          title={
                            !unlocked
                              ? 'Lección bloqueada — haz clic para ver opciones'
                              : isSelected || isCurrent
                                ? 'Haz clic para iniciar esta clase'
                                : 'Haz clic para seleccionar esta clase'
                          }
                          className={`btn-3d relative w-20 h-20 rounded-full flex flex-col items-center justify-center transition cursor-pointer ${
                            !unlocked
                              ? 'bg-slate-800 text-slate-500 shadow-[0_6px_0_0_#1e293b] border-2 border-slate-700'
                              : stars >= 3
                                ? 'bg-gradient-to-b from-amber-400 to-amber-500 text-slate-950 shadow-[0_6px_0_0_#b45309]'
                                : `${style.nodeBg} text-white ${style.nodeShadow}`
                          } ${isCurrent && unlocked ? 'animate-node-pulse' : ''} ${
                            isSelected ? 'ring-4 ring-white/80 ring-offset-4 ring-offset-[#0B0F19]' : ''
                          }`}
                        >
                          {!unlocked ? (
                            <Lock className="w-7 h-7" />
                          ) : stars >= 3 ? (
                            <Crown className="w-8 h-8 fill-slate-950" />
                          ) : lesson.kind === 'boss' ? (
                            <Swords className="w-8 h-8" />
                          ) : lp?.drilled ? (
                            <Check className="w-8 h-8 stroke-[3]" />
                          ) : (
                            <Play className="w-7 h-7 fill-current ml-0.5" />
                          )}
                        </button>

                        {/* Stars + Title + Inline Quick Launch under node */}
                        <div className="mt-2.5 text-center max-w-[260px]">
                          <div className="flex items-center justify-center gap-1 mb-1">
                            {[1, 2, 3].map((s) => (
                              <Star
                                key={s}
                                className={`w-3.5 h-3.5 ${
                                  s <= stars
                                    ? 'text-amber-400 fill-amber-400'
                                    : 'text-slate-700'
                                }`}
                              />
                            ))}
                          </div>
                          <div className="text-sm font-extrabold text-white leading-snug">
                            {lesson.title}
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            {masteredInLesson}/{lesson.lines.length} dominadas · +{lesson.xpReward} XP
                          </div>

                          {/* Inline Duolingo-style quick action buttons on the selected node */}
                          {isSelected && unlocked && (
                            <div className="mt-2.5 flex items-center justify-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => onStartLesson(course, lesson, 'learn')}
                                className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-extrabold shadow cursor-pointer transition"
                              >
                                Aprender
                              </button>
                              <button
                                type="button"
                                onClick={() => onStartLesson(course, lesson, 'drill')}
                                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-extrabold shadow cursor-pointer transition"
                              >
                                Drill
                              </button>
                            </div>
                          )}

                          {isSelected && !unlocked && (
                            <button
                              type="button"
                              onClick={onToggleUnlockAll}
                              className="mt-2 px-3 py-1 rounded-xl bg-slate-800 hover:bg-indigo-600 text-slate-200 hover:text-white text-[11px] font-bold border border-white/10 transition cursor-pointer"
                            >
                              🔓 Desbloquear (Modo Libre)
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Sticky Right Inspector Card for Selected Lesson */}
        {selectedEntry && (
          <div className="lg:col-span-5 lg:sticky lg:top-22">
            {(() => {
              const { lesson, unit } = selectedEntry;
              const unlocked = isLessonUnlocked(lesson.id);
              const lp = progress.lessonProgress[lesson.id];

              return (
                <div className="rounded-3xl bg-[#13192B] border border-white/12 p-5 sm:p-6 shadow-2xl space-y-5">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2.5 py-0.5 rounded-lg bg-indigo-500/15 border border-indigo-400/25 text-indigo-300 text-[11px] font-bold">
                        {unit.title.split(':')[0]}
                      </span>
                      <span className="text-xs font-extrabold text-amber-300 flex items-center gap-1">
                        <Zap className="w-3.5 h-3.5 fill-amber-400" />
                        +{lesson.xpReward} XP
                      </span>
                    </div>
                    <h3 className="text-xl font-extrabold text-white">{lesson.title}</h3>
                    <p className="text-xs text-slate-300 leading-relaxed">{lesson.subtitle}</p>
                  </div>

                  {/* Action Buttons */}
                  {unlocked ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => onStartLesson(course, lesson, 'learn')}
                        className="btn-3d py-3 px-4 rounded-2xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-extrabold border border-white/12 shadow-[0_4px_0_0_#0f172a] flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <BookOpen className="w-4 h-4 text-sky-400" />
                        1. Aprender (Guiado)
                      </button>
                      <button
                        type="button"
                        onClick={() => onStartLesson(course, lesson, 'drill')}
                        className="btn-3d py-3 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold shadow-[0_4px_0_0_#047857] flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Sparkles className="w-4 h-4" />
                        2. Drill Intensivo
                      </button>
                    </div>
                  ) : (
                    <div className="rounded-2xl bg-slate-900/90 border border-white/10 p-4 space-y-2.5 text-center">
                      <Lock className="w-6 h-6 text-slate-400 mx-auto" />
                      <p className="text-xs text-slate-300">
                        Completa la lección anterior para desbloquear esta etapa — o activa{' '}
                        <strong className="text-white">Modo Libre</strong> para practicarla ahora mismo.
                      </p>
                      <button
                        type="button"
                        onClick={onToggleUnlockAll}
                        className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white cursor-pointer"
                      >
                        Desbloquear todas las unidades
                      </button>
                    </div>
                  )}

                  {/* Best Accuracy badge if drilled */}
                  {lp?.drilled && (
                    <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/20 px-3.5 py-2 flex items-center justify-between text-xs">
                      <span className="text-emerald-200 font-semibold">Mejor precisión en Drill</span>
                      <span className="font-extrabold text-emerald-300">{lp.bestAccuracy}%</span>
                    </div>
                  )}

                  {/* List of Variations inside this Lesson */}
                  <div className="space-y-2">
                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                      Variantes incluidas ({lesson.lines.length})
                    </h4>
                    <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                      {lesson.lines.map((line, idx) => {
                        const st = progress.lineProgress[line.id];
                        const mastery = st?.mastery ?? 0;
                        return (
                          <div
                            key={line.id}
                            className="rounded-xl bg-slate-900/80 border border-white/6 p-3 space-y-1.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="text-xs font-bold text-white leading-snug">
                                <span className="text-indigo-400 mr-1.5">{idx + 1}.</span>
                                {line.name}
                              </div>
                              <span className="text-[10px] font-mono-chess text-slate-400 shrink-0">
                                {Math.ceil(line.moves.length / 2)} jug.
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-400 leading-relaxed line-clamp-2">
                              {line.summary}
                            </p>
                            {/* 5-segment mastery pips */}
                            <div className="flex items-center justify-between pt-1">
                              <div className="flex gap-1">
                                {[1, 2, 3, 4, 5].map((pip) => (
                                  <span
                                    key={pip}
                                    className={`w-5 h-1.5 rounded-full ${
                                      pip <= mastery ? 'bg-emerald-400' : 'bg-slate-800'
                                    }`}
                                  />
                                ))}
                              </div>
                              <span className="text-[10px] font-bold text-slate-400">
                                {mastery === 0
                                  ? 'Nueva'
                                  : mastery >= 4
                                    ? 'Dominada ★'
                                    : `Nivel ${mastery}/5`}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        )}
      </div>
    </main>
  );
};
