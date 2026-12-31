import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Cpu,
  Flame,
  GitBranch,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Star,
  Trash2,
  Trophy,
  Upload,
} from 'lucide-react';
import { Course, UserProgress } from '../types/chess';
import { getAllCourseLines } from '../utils/moveTree';
import { MiniBoard } from './MiniBoard';

interface DashboardViewProps {
  courses: Course[];
  progress: UserProgress;
  dueReviewCount: number;
  onSelectCourse: (courseId: string) => void;
  onQuickDrillCourse: (courseId: string) => void;
  onStartSrsReview: () => void;
  onOpenPgnModal: () => void;
  onDeleteCustomCourse: (courseId: string) => void;
}

type FilterTab = 'all' | 'w' | 'b' | 'custom';

const ACCENT_RING: Record<string, string> = {
  indigo: 'from-indigo-500/25 via-violet-500/10 to-transparent border-indigo-500/30',
  emerald: 'from-emerald-500/25 via-teal-500/10 to-transparent border-emerald-500/30',
  amber: 'from-amber-500/20 via-orange-500/10 to-transparent border-amber-500/25',
  rose: 'from-rose-500/20 via-pink-500/10 to-transparent border-rose-500/25',
  sky: 'from-sky-500/20 via-cyan-500/10 to-transparent border-sky-500/25',
  violet: 'from-violet-500/20 via-purple-500/10 to-transparent border-violet-500/25',
};

export const DashboardView: React.FC<DashboardViewProps> = ({
  courses,
  progress,
  dueReviewCount,
  onSelectCourse,
  onQuickDrillCourse,
  onStartSrsReview,
  onOpenPgnModal,
  onDeleteCustomCourse,
}) => {
  const [filter, setFilter] = useState<FilterTab>('all');
  const [query, setQuery] = useState('');

  const featuredCourses = useMemo(() => courses.filter((c) => c.featured), [courses]);

  const filteredCourses = useMemo(() => {
    return courses.filter((c) => {
      if (filter === 'w' && c.color !== 'w') return false;
      if (filter === 'b' && c.color !== 'b') return false;
      if (filter === 'custom' && !c.isCustom) return false;
      if (query.trim()) {
        const q = query.toLowerCase();
        return (
          c.title.toLowerCase().includes(q) ||
          c.subtitle.toLowerCase().includes(q) ||
          c.eco.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [courses, filter, query]);

  const getCourseStats = (course: Course) => {
    const lines = getAllCourseLines(course);
    let mastered = 0;
    let practiced = 0;
    for (const { line } of lines) {
      const st = progress.lineProgress[line.id];
      if (st) {
        practiced++;
        if (st.mastery >= 3) mastered++;
      }
    }
    const pct = lines.length > 0 ? Math.round((mastered / lines.length) * 100) : 0;
    return { totalLines: lines.length, mastered, practiced, pct };
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-7 space-y-8">
      {/* Hero Section */}
      <section className="relative rounded-3xl bg-gradient-to-br from-[#161E35] via-[#12182B] to-[#0E1322] border border-white/10 p-6 sm:p-8 overflow-hidden shadow-2xl">
        <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-indigo-600/20 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-16 w-72 h-72 rounded-full bg-emerald-500/15 blur-3xl pointer-events-none" />

        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/15 border border-indigo-400/30 text-indigo-300 text-xs font-bold">
              <Sparkles className="w-3.5 h-3.5" />
              Entrenamiento intensivo estilo Chessly + Duolingo · Stockfish WASM integrado
            </div>
            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
              Domina tus aperturas jugada a jugada hasta volverlas reflejo puro.
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              Empieza con las <strong className="text-white">variantes principales</strong>, avanza por el camino de lecciones hacia las{' '}
              <strong className="text-white">subvariantes y celadas</strong>, importa tus propios estudios{' '}
              <strong className="text-white">PGN</strong> y pon a prueba cualquier posición contra{' '}
              <strong className="text-white">Stockfish</strong>.
            </p>
            <div className="flex flex-wrap gap-2.5 pt-2">
              {dueReviewCount > 0 && (
                <button
                  type="button"
                  onClick={onStartSrsReview}
                  className="btn-3d px-5 py-2.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm flex items-center gap-2 shadow-[0_4px_0_0_#b45309] cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  Repasar {dueReviewCount} pendientes (SRS)
                </button>
              )}
              <button
                type="button"
                onClick={() => onSelectCourse('vienna-white')}
                className="btn-3d px-5 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-sm flex items-center gap-2 shadow-[0_4px_0_0_#3730a3] cursor-pointer"
              >
                <Play className="w-4 h-4 fill-white" />
                Entrenar Apertura Vienesa
              </button>
              <button
                type="button"
                onClick={() => onSelectCourse('caro-kann-black')}
                className="btn-3d px-5 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-sm flex items-center gap-2 shadow-[0_4px_0_0_#047857] cursor-pointer"
              >
                <Play className="w-4 h-4 fill-white" />
                Entrenar Caro-Kann
              </button>
              <button
                type="button"
                onClick={onOpenPgnModal}
                className="px-4 py-2.5 rounded-2xl bg-white/8 hover:bg-white/14 text-slate-100 font-bold text-sm border border-white/12 flex items-center gap-2 transition cursor-pointer"
              >
                <Upload className="w-4 h-4 text-indigo-300" />
                Importar PGN
              </button>
            </div>
          </div>

          {/* Quick Stats Widget */}
          <div className="grid grid-cols-3 lg:grid-cols-1 gap-2.5 shrink-0 lg:w-64">
            <div className="rounded-2xl bg-slate-900/70 border border-white/8 px-4 py-3 flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
                <Flame className="w-5 h-5 fill-amber-400" />
              </div>
              <div>
                <div className="text-lg font-extrabold text-white leading-none">{progress.streak} días</div>
                <div className="text-[11px] text-slate-400 mt-0.5">Racha activa</div>
              </div>
            </div>
            <div className="rounded-2xl bg-slate-900/70 border border-white/8 px-4 py-3 flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
                <Trophy className="w-5 h-5" />
              </div>
              <div>
                <div className="text-lg font-extrabold text-white leading-none">
                  {Object.values(progress.lineProgress).filter((l) => l.mastery >= 3).length}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">Variantes dominadas</div>
              </div>
            </div>
            <div className="rounded-2xl bg-slate-900/70 border border-white/8 px-4 py-3 flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-sky-500/15 text-sky-400 flex items-center justify-center shrink-0">
                <Cpu className="w-5 h-5" />
              </div>
              <div>
                <div className="text-lg font-extrabold text-white leading-none">Stockfish</div>
                <div className="text-[11px] text-slate-400 mt-0.5">Análisis + Sparring</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Intensive Courses (Vienna & Caro-Kann) */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg sm:text-xl font-extrabold text-white flex items-center gap-2">
              <Star className="w-5 h-5 text-amber-400 fill-amber-400" />
              Tus Cursos Intensivos Destacados
            </h2>
            <p className="text-xs text-slate-400">
              4 unidades progresivas cada uno: Variantes Principales → Respuestas Clave → Subvariantes → Celadas
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {featuredCourses.map((course) => {
            const stats = getCourseStats(course);
            const ringStyle = ACCENT_RING[course.accent] ?? ACCENT_RING.indigo;
            return (
              <div
                key={course.id}
                className={`group rounded-3xl bg-gradient-to-br ${ringStyle} bg-[#13192B] border p-5 flex flex-col sm:flex-row gap-5 hover:border-white/25 transition shadow-xl`}
              >
                <div className="w-36 sm:w-40 shrink-0 mx-auto sm:mx-0">
                  <MiniBoard moves={course.previewMoves} orientation={course.color} />
                </div>

                <div className="flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider ${
                          course.color === 'w'
                            ? 'bg-slate-100 text-slate-900'
                            : 'bg-slate-800 text-slate-100 border border-white/15'
                        }`}
                      >
                        {course.color === 'w' ? '♔ Blancas' : '♚ Negras'}
                      </span>
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-400/25">
                        ★ Curso Intensivo
                      </span>
                      <span className="text-[11px] font-mono-chess text-slate-400">{course.eco}</span>
                    </div>

                    <h3 className="text-xl font-extrabold text-white group-hover:text-indigo-200 transition">
                      {course.title}
                    </h3>
                    <p className="text-xs text-slate-300 leading-relaxed line-clamp-2">
                      {course.description}
                    </p>
                  </div>

                  {/* Progress + CTAs */}
                  <div className="space-y-3">
                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px] font-bold">
                        <span className="text-slate-300">
                          {stats.mastered} / {stats.totalLines} variantes dominadas
                        </span>
                        <span className="text-emerald-300">{stats.pct}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-900/90 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-400 transition-all duration-500"
                          style={{ width: `${Math.max(stats.pct, stats.practiced > 0 ? 6 : 0)}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectCourse(course.id)}
                        className="btn-3d flex-1 py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-[0_3px_0_0_#3730a3] cursor-pointer"
                      >
                        Abrir Camino de Lecciones
                        <ArrowRight className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onQuickDrillCourse(course.id)}
                        className="py-2.5 px-3.5 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-100 text-xs font-bold border border-white/10 transition cursor-pointer"
                      >
                        Drill Rápido
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Full Repertoire Catalog */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg sm:text-xl font-extrabold text-white">
              Catálogo Completo de Aperturas y Repertorios
            </h2>
            <p className="text-xs text-slate-400">
              Las aperturas más conocidas con Blancas y Negras, más tus propios cursos PGN
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Search */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar apertura..."
                className="pl-8 pr-3 py-1.5 rounded-xl bg-[#13192B] border border-white/10 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 w-44"
              />
            </div>

            {/* Filter pills */}
            <div className="flex bg-[#13192B] p-1 rounded-xl border border-white/8">
              {(
                [
                  { id: 'all', label: 'Todas' },
                  { id: 'w', label: '♔ Blancas' },
                  { id: 'b', label: '♚ Negras' },
                  { id: 'custom', label: 'Mis PGNs' },
                ] as Array<{ id: FilterTab; label: string }>
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                    filter === tab.id
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredCourses.length === 0 ? (
          <div className="rounded-3xl bg-[#13192B] border border-dashed border-white/15 p-10 text-center space-y-3">
            <GitBranch className="w-10 h-10 text-indigo-400 mx-auto" />
            <h3 className="text-base font-bold text-white">
              {filter === 'custom'
                ? 'Aún no has importado ningún estudio PGN'
                : 'No encontramos aperturas con ese filtro'}
            </h3>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              Pega cualquier PGN con subvariantes de Lichess o Chess.com y lo convertiremos automáticamente en lecciones y drills estilo Duolingo.
            </p>
            <button
              type="button"
              onClick={onOpenPgnModal}
              className="btn-3d px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-extrabold shadow-[0_3px_0_0_#3730a3] cursor-pointer"
            >
              Importar mi primer PGN
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredCourses.map((course) => {
              const stats = getCourseStats(course);
              return (
                <div
                  key={course.id}
                  className="group rounded-2xl bg-[#13192B] border border-white/8 hover:border-indigo-400/40 p-4 flex flex-col justify-between gap-4 transition shadow-lg"
                >
                  <div className="flex gap-3.5">
                    <div className="w-24 shrink-0">
                      <MiniBoard moves={course.previewMoves} orientation={course.color} />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase ${
                            course.color === 'w'
                              ? 'bg-slate-100 text-slate-900'
                              : 'bg-slate-800 text-slate-100 border border-white/15'
                          }`}
                        >
                          {course.color === 'w' ? 'Blancas' : 'Negras'}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-mono-chess text-slate-400">
                            {course.eco}
                          </span>
                          {course.isCustom && (
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm(`¿Eliminar el curso importado "${course.title}"?`)) {
                                  onDeleteCustomCourse(course.id);
                                }
                              }}
                              title="Eliminar curso importado"
                              className="p-1 rounded-md text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                      <h3 className="text-base font-extrabold text-white truncate group-hover:text-indigo-200 transition">
                        {course.title}
                      </h3>
                      <p className="text-[11px] text-slate-400 line-clamp-2 leading-relaxed">
                        {course.subtitle}
                      </p>
                      <div className="text-[10px] font-semibold text-indigo-300/90 pt-0.5">
                        {course.units.length} {course.units.length === 1 ? 'unidad' : 'unidades'} ·{' '}
                        {stats.totalLines} {stats.totalLines === 1 ? 'variante' : 'variantes'}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <div className="h-1.5 rounded-full bg-slate-900 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-400 transition-all duration-500"
                        style={{ width: `${stats.pct}%` }}
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectCourse(course.id)}
                        className="flex-1 py-2 rounded-xl bg-indigo-600/20 hover:bg-indigo-600 text-indigo-200 hover:text-white border border-indigo-500/30 text-xs font-extrabold transition cursor-pointer"
                      >
                        Entrenar Camino
                      </button>
                      <button
                        type="button"
                        onClick={() => onQuickDrillCourse(course.id)}
                        className="px-3 py-2 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-white/8 transition cursor-pointer"
                      >
                        Drill
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
};
