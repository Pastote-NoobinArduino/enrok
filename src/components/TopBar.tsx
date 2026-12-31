import React, { useState } from 'react';
import {
  BookOpen,
  Crown,
  Flame,
  GitBranch,
  RefreshCw,
  RotateCcw,
  Settings,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { BoardThemeId, NotationStyle, UserProgress, UserSettings } from '../types/chess';
import { getRankInfo } from '../utils/storage';

interface TopBarProps {
  activeScreen: 'dashboard' | 'course' | 'train';
  progress: UserProgress;
  dueReviewCount: number;
  appVersion: string;
  hasUpdateReady: boolean;
  onGoHome: () => void;
  onStartSrsReview: () => void;
  onOpenPgnModal: () => void;
  onOpenUpdates: () => void;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  onResetProgress: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeScreen,
  progress,
  dueReviewCount,
  appVersion,
  hasUpdateReady,
  onGoHome,
  onStartSrsReview,
  onOpenPgnModal,
  onOpenUpdates,
  onUpdateSettings,
  onResetProgress,
}) => {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const rank = getRankInfo(progress.xp);
  const dailyPct = Math.min(100, Math.round((progress.dailyXp / progress.dailyGoal) * 100));

  return (
    <header className="sticky top-0 z-40 bg-[#0B0F19]/92 backdrop-blur-md border-b border-white/8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        {/* Brand */}
        <button
          type="button"
          onClick={onGoHome}
          className="flex items-center gap-2.5 group cursor-pointer text-left"
        >
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-500 flex items-center justify-center shadow-lg shadow-indigo-500/25 group-hover:scale-105 transition">
            <Crown className="w-5 h-5 text-white" />
          </div>
          <div className="leading-tight">
            <span className="text-base sm:text-lg font-extrabold tracking-tight text-white block">
              Gambitly
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-widest text-indigo-300/80 hidden sm:block">
              Chess Opening Drills
            </span>
          </div>
        </button>

        {/* Center nav */}
        <nav className="hidden md:flex items-center gap-1 bg-[#13192B] p-1 rounded-2xl border border-white/8">
          <button
            type="button"
            onClick={onGoHome}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
              activeScreen === 'dashboard'
                ? 'bg-indigo-600 text-white shadow'
                : 'text-slate-300 hover:text-white hover:bg-white/5'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            Cursos
          </button>
          <button
            type="button"
            onClick={onStartSrsReview}
            disabled={dueReviewCount === 0}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
              dueReviewCount > 0
                ? 'text-amber-200 hover:bg-amber-500/15'
                : 'text-slate-500 cursor-not-allowed'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Repaso SRS
            {dueReviewCount > 0 && (
              <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-amber-500 text-slate-950 text-[10px] font-extrabold leading-none">
                {dueReviewCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={onOpenPgnModal}
            className="px-3.5 py-1.5 rounded-xl text-xs font-bold text-slate-300 hover:text-white hover:bg-white/5 flex items-center gap-1.5 transition cursor-pointer"
          >
            <GitBranch className="w-3.5 h-3.5" />
            PGN
          </button>
        </nav>

        {/* Right Gamification + Settings */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Streak */}
          <div
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-amber-500/12 border border-amber-400/20 text-amber-300"
            title="Racha diaria de entrenamiento"
          >
            <Flame className="w-4 h-4 fill-amber-400 text-amber-400" />
            <span className="text-xs font-extrabold">{progress.streak}</span>
          </div>

          {/* Daily XP Goal */}
          <div
            className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#13192B] border border-white/8"
            title={`Meta diaria: ${progress.dailyXp} / ${progress.dailyGoal} XP`}
          >
            <Zap className="w-4 h-4 text-indigo-400 fill-indigo-400" />
            <div className="flex flex-col">
              <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-white leading-none">
                <span>{progress.xp} XP</span>
                <span className="text-slate-400 font-semibold">· {rank.title}</span>
              </div>
              <div className="w-28 h-1.5 rounded-full bg-slate-800 mt-1 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-400 transition-all duration-500"
                  style={{ width: `${dailyPct}%` }}
                />
              </div>
            </div>
          </div>

          {/* Check for updates button */}
          <button
            type="button"
            onClick={onOpenUpdates}
            title={`Buscar actualizaciones (v${appVersion})`}
            className="relative p-2 rounded-xl bg-[#13192B] border border-white/8 text-slate-300 hover:text-white hover:border-indigo-400/40 transition cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            {hasUpdateReady && (
              <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-[#0B0F19] animate-pulse" />
            )}
          </button>

          {/* Sound quick toggle */}
          <button
            type="button"
            onClick={() => onUpdateSettings({ soundEnabled: !progress.settings.soundEnabled })}
            title={progress.settings.soundEnabled ? 'Silenciar sonidos' : 'Activar sonidos'}
            className="p-2 rounded-xl bg-[#13192B] border border-white/8 text-slate-300 hover:text-white transition cursor-pointer"
          >
            {progress.settings.soundEnabled ? (
              <Volume2 className="w-4 h-4" />
            ) : (
              <VolumeX className="w-4 h-4 text-slate-500" />
            )}
          </button>

          {/* Settings popover */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setSettingsOpen((prev) => !prev)}
              className={`p-2 rounded-xl border transition cursor-pointer ${
                settingsOpen
                  ? 'bg-indigo-600 border-indigo-400 text-white'
                  : 'bg-[#13192B] border-white/8 text-slate-300 hover:text-white'
              }`}
              title="Ajustes del tablero y notación"
            >
              <Settings className="w-4 h-4" />
            </button>

            {settingsOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setSettingsOpen(false)}
                />
                <div className="absolute right-0 mt-2 w-72 rounded-2xl bg-[#13192B] border border-white/12 shadow-2xl p-4 z-50 space-y-4">
                  <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-300">
                    <SlidersHorizontal className="w-3.5 h-3.5 text-indigo-400" />
                    Preferencias
                  </div>

                  {/* Notation style */}
                  <div>
                    <label className="block text-[11px] font-bold text-slate-400 mb-1.5">
                      Notación algebraica
                    </label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: 'es', label: 'ES (Cf3)' },
                          { id: 'en', label: 'EN (Nf3)' },
                          { id: 'figurine', label: '♞ f3' },
                        ] as Array<{ id: NotationStyle; label: string }>
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onUpdateSettings({ notation: opt.id })}
                          className={`py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                            progress.settings.notation === opt.id
                              ? 'bg-indigo-600 border-indigo-400 text-white'
                              : 'bg-slate-900 border-white/8 text-slate-400 hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Board Theme */}
                  <div>
                    <label className="block text-[11px] font-bold text-slate-400 mb-1.5">
                      Tema del tablero
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(
                        [
                          { id: 'chessly', label: 'Chessly Slate', swatch: ['#E2E7F4', '#6D7BA3'] },
                          { id: 'emerald', label: 'Torneo Verde', swatch: ['#EEEED2', '#769656'] },
                          { id: 'wood', label: 'Madera', swatch: ['#F0D9B5', '#B58863'] },
                          { id: 'classic', label: 'Acero Azul', swatch: ['#DEE3E6', '#8CA2AD'] },
                        ] as Array<{ id: BoardThemeId; label: string; swatch: [string, string] }>
                      ).map((theme) => (
                        <button
                          key={theme.id}
                          type="button"
                          onClick={() => onUpdateSettings({ boardTheme: theme.id })}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-2 transition cursor-pointer ${
                            progress.settings.boardTheme === theme.id
                              ? 'bg-indigo-600/25 border-indigo-400 text-white'
                              : 'bg-slate-900 border-white/8 text-slate-300 hover:text-white'
                          }`}
                        >
                          <span className="flex w-4 h-4 rounded overflow-hidden shrink-0">
                            <span className="w-1/2 h-full" style={{ background: theme.swatch[0] }} />
                            <span className="w-1/2 h-full" style={{ background: theme.swatch[1] }} />
                          </span>
                          <span className="truncate">{theme.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Toggles */}
                  <div className="space-y-2 pt-1 border-t border-white/8">
                    <label className="flex items-center justify-between text-xs text-slate-200 cursor-pointer">
                      <span>Vidas (3 corazones) en Drills</span>
                      <input
                        type="checkbox"
                        checked={progress.settings.challengeHearts}
                        onChange={(e) => onUpdateSettings({ challengeHearts: e.target.checked })}
                        className="accent-indigo-500 w-4 h-4 cursor-pointer"
                      />
                    </label>
                    <label className="flex items-center justify-between text-xs text-slate-200 cursor-pointer">
                      <span>Desbloquear todas las unidades</span>
                      <input
                        type="checkbox"
                        checked={progress.settings.unlockAllUnits}
                        onChange={(e) => onUpdateSettings({ unlockAllUnits: e.target.checked })}
                        className="accent-indigo-500 w-4 h-4 cursor-pointer"
                      />
                    </label>
                  </div>

                  {/* Updates + Reset */}
                  <div className="pt-2 border-t border-white/8 space-y-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSettingsOpen(false);
                        onOpenUpdates();
                      }}
                      className="w-full py-1.5 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-200 text-xs font-bold border border-indigo-400/25 flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Buscar actualizaciones (v{appVersion})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm('¿Seguro que quieres reiniciar tu XP, racha y progreso de variantes?')) {
                          onResetProgress();
                          setSettingsOpen(false);
                        }
                      }}
                      className="w-full py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 text-xs font-bold border border-rose-500/20 transition cursor-pointer"
                    >
                      Reiniciar progreso guardado
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
