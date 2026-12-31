import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  FileUp,
  GitBranch,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { Course, CourseAccent, PieceColor } from '../types/chess';
import { exportCourseToPgn, importPgnToCourse } from '../utils/pgnParser';

interface PgnModalProps {
  open: boolean;
  onClose: () => void;
  onImportCourse: (course: Course) => void;
  courses: Course[];
  initialTab?: 'import' | 'export';
  initialExportCourseId?: string;
}

const SAMPLE_PGN = `[Event "Repertorio Gambito de Rey / Vienesa"]
[White "Yo"]
[Black "Rival"]

1. e4 e5 2. Cc3 Cf6 {Respuesta principal contra la Vienesa} 3. f4 d5 (3... exf4 {Gambito aceptado: error del negro} 4. e5 Cg8 5. Cf3 d6 6. d4) 4. fxe5 Cxe4 5. Cf3 (5. Df3 {Variante agresiva estilo Chessly} Cxc3 6. bxc3 Ae7 7. d4 O-O 8. Ad3) 5... Ae7 (5... Ag4 6. De2 Cxc3 7. dxc3 Ae7 8. Af4 O-O 9. O-O-O) 6. d4 O-O 7. Ad3 *`;

export const PgnModal: React.FC<PgnModalProps> = ({
  open,
  onClose,
  onImportCourse,
  courses,
  initialTab = 'import',
  initialExportCourseId,
}) => {
  const [tab, setTab] = useState<'import' | 'export'>(initialTab);
  const [title, setTitle] = useState('Mi Repertorio Personalizado');
  const [subtitle, setSubtitle] = useState('');
  const [color, setColor] = useState<PieceColor>('w');
  const [accent, setAccent] = useState<CourseAccent>('indigo');
  const [rawPgn, setRawPgn] = useState('');
  const [exportCourseId, setExportCourseId] = useState(
    initialExportCourseId ?? courses[0]?.id ?? ''
  );
  const [copied, setCopied] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      if (initialExportCourseId) {
        setExportCourseId(initialExportCourseId);
      }
    }
  }, [open, initialTab, initialExportCourseId]);

  const parsedResult = useMemo(() => {
    if (!rawPgn.trim()) return { preview: null, error: null };
    try {
      const preview = importPgnToCourse({ rawPgn, title, subtitle, color, accent });
      return { preview, error: null };
    } catch (err) {
      return {
        preview: null,
        error: err instanceof Error ? err.message : 'Error al procesar el PGN.',
      };
    }
  }, [rawPgn, title, subtitle, color, accent]);

  const exportedPgn = useMemo(() => {
    const c = courses.find((item) => item.id === exportCourseId) ?? courses[0];
    return c ? exportCourseToPgn(c) : '';
  }, [courses, exportCourseId]);

  if (!open) return null;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      setRawPgn(text);
      if (title === 'Mi Repertorio Personalizado') {
        setTitle(file.name.replace(/\.pgn$/i, ''));
      }
    };
    reader.readAsText(file);
  };

  const handleDownloadPgn = () => {
    const c = courses.find((item) => item.id === exportCourseId) ?? courses[0];
    const blob = new Blob([exportedPgn], { type: 'application/x-chess-pgn;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(c?.id ?? 'repertorio').replace(/\s+/g, '-')}.pgn`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(exportedPgn);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-3xl rounded-3xl bg-[#111728] border border-white/12 shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center text-indigo-300">
              <GitBranch className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-white">Estudio PGN — Importar y Exportar</h2>
              <p className="text-xs text-slate-400">
                Soporta estudios de Lichess/Chess.com, subvariantes anidadas ( ) y notación en español o inglés
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800/80 text-slate-400 hover:text-white transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-6 pt-4 flex gap-2">
          <button
            type="button"
            onClick={() => setTab('import')}
            className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 transition cursor-pointer ${
              tab === 'import'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                : 'bg-slate-800/70 text-slate-400 hover:text-white'
            }`}
          >
            <Upload className="w-4 h-4" />
            Importar PGN a Curso Drill
          </button>
          <button
            type="button"
            onClick={() => setTab('export')}
            className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 transition cursor-pointer ${
              tab === 'export'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                : 'bg-slate-800/70 text-slate-400 hover:text-white'
            }`}
          >
            <Download className="w-4 h-4" />
            Exportar Curso a PGN
          </button>
        </div>

        {tab === 'import' ? (
          <div className="p-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  Nombre del curso / apertura
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ej: Mi Repertorio de Siciliana Sveshnikov"
                  className="w-full rounded-xl bg-slate-900 border border-white/10 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  Entrenar con piezas
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setColor('w');
                      setAccent('indigo');
                    }}
                    className={`py-2.5 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                      color === 'w'
                        ? 'bg-slate-100 text-slate-900 border-white'
                        : 'bg-slate-900 text-slate-400 border-white/10 hover:text-white'
                    }`}
                  >
                    ♔ Blancas
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setColor('b');
                      setAccent('emerald');
                    }}
                    className={`py-2.5 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                      color === 'b'
                        ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                        : 'bg-slate-900 text-slate-400 border-white/10 hover:text-white'
                    }`}
                  >
                    ♚ Negras
                  </button>
                </div>
              </div>
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <label className="text-xs font-bold text-slate-300">
                  Pega tu PGN (con subvariantes entre paréntesis y comentarios &#123;...&#125;)
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setRawPgn(SAMPLE_PGN)}
                    className="text-xs font-semibold text-indigo-300 hover:text-indigo-200 flex items-center gap-1 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Cargar PGN de ejemplo
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1.5 border border-white/10 cursor-pointer"
                  >
                    <FileUp className="w-3.5 h-3.5" />
                    Subir .pgn
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pgn,.txt"
                    className="hidden"
                    onChange={handleFileUpload}
                  />
                </div>
              </div>

              <textarea
                rows={7}
                value={rawPgn}
                onChange={(e) => setRawPgn(e.target.value)}
                placeholder="1. e4 e5 2. Cc3 Cf6 3. f4 d5 (3... exf4 4. e5 Cg8) 4. fxe5 Cxe4 5. Cf3 *"
                className="w-full rounded-2xl bg-slate-950/90 border border-white/10 p-3.5 text-xs font-mono-chess text-slate-200 placeholder-slate-600 focus:outline-none focus:border-indigo-500 resize-y"
              />
            </div>

            {/* Live parse feedback */}
            {parsedResult.error && (
              <div className="rounded-xl bg-rose-500/15 border border-rose-500/30 px-4 py-3 text-xs text-rose-200 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
                {parsedResult.error}
              </div>
            )}

            {parsedResult.preview && (
              <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/25 p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-emerald-300 font-bold text-sm">
                    <CheckCircle2 className="w-4 h-4" />
                    PGN listo para entrenar estilo Duolingo
                  </div>
                  <div className="flex gap-2 text-xs font-bold">
                    <span className="px-2.5 py-0.5 rounded-full bg-indigo-500/20 text-indigo-200">
                      {parsedResult.preview.mainlineCount} principal(es)
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-200">
                      {parsedResult.preview.subvariationCount} subvariante(s)
                    </span>
                  </div>
                </div>
                <div className="max-h-28 overflow-y-auto space-y-1 pr-1">
                  {parsedResult.preview.course.units.flatMap((u) =>
                    u.lessons.flatMap((l) =>
                      l.lines.map((line) => (
                        <div
                          key={line.id}
                          className="text-xs text-slate-300 flex items-center justify-between bg-slate-900/60 px-2.5 py-1.5 rounded-lg"
                        >
                          <span className="truncate font-medium">{line.name}</span>
                          <span className="text-[11px] font-mono-chess text-slate-400 shrink-0 ml-2">
                            {line.moves.length} jugadas
                          </span>
                        </div>
                      ))
                    )
                  )}
                </div>
                {parsedResult.preview.warnings.length > 0 && (
                  <p className="text-[11px] text-amber-300">
                    Aviso: {parsedResult.preview.warnings.slice(0, 2).join(' · ')}
                  </p>
                )}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-sm font-bold text-slate-300 transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={!parsedResult.preview}
                onClick={() => {
                  if (!parsedResult.preview) return;
                  onImportCourse(parsedResult.preview.course);
                  setRawPgn('');
                  onClose();
                }}
                className="btn-3d px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-sm font-extrabold text-white shadow-[0_4px_0_0_#3730a3] cursor-pointer"
              >
                Crear Curso y Entrenar
              </button>
            </div>
          </div>
        ) : (
          <div className="p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex-1 min-w-[220px]">
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  Elige el curso a exportar
                </label>
                <select
                  value={exportCourseId}
                  onChange={(e) => setExportCourseId(e.target.value)}
                  className="w-full rounded-xl bg-slate-900 border border-white/10 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-500"
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title} ({c.color === 'w' ? 'Blancas' : 'Negras'})
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex gap-2 pt-5">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white flex items-center gap-1.5 border border-white/10 cursor-pointer"
                >
                  <Copy className="w-4 h-4" />
                  {copied ? '¡Copiado!' : 'Copiar PGN'}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadPgn}
                  className="btn-3d px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-extrabold text-white flex items-center gap-1.5 shadow-[0_3px_0_0_#047857] cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  Descargar .pgn
                </button>
              </div>
            </div>

            <textarea
              readOnly
              rows={11}
              value={exportedPgn}
              className="w-full rounded-2xl bg-slate-950/90 border border-white/10 p-3.5 text-xs font-mono-chess text-slate-300 focus:outline-none"
            />
          </div>
        )}
      </div>
    </div>
  );
};
