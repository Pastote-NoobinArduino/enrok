import React, { useEffect, useMemo, useState } from 'react';
import { BUILTIN_COURSES } from './data/courses';
import {
  Course,
  Lesson,
  TrainingMode,
  UserProgress,
  UserSettings,
} from './types/chess';
import { getAllCourseLines } from './utils/moveTree';
import { soundEngine } from './utils/sounds';
import {
  applyXpAndStreak,
  createInitialProgress,
  getDueReviewLines,
  loadCustomCourses,
  loadProgress,
  recordLessonOutcome,
  saveCustomCourses,
  saveProgress,
  updateLineSRS,
} from './utils/storage';
import { TopBar } from './components/TopBar';
import { DashboardView } from './components/DashboardView';
import { CoursePathView } from './components/CoursePathView';
import {
  SessionQueueItem,
  TrainingSessionView,
} from './components/TrainingSessionView';
import { PgnModal } from './components/PgnModal';
import { UpdateModal, useGambitlyUpdater } from './components/UpdateModal';

type ScreenState =
  | { view: 'dashboard' }
  | { view: 'course'; courseId: string }
  | {
      view: 'train';
      course: Course;
      lesson?: Lesson;
      mode: TrainingMode;
      queue: SessionQueueItem[];
      title: string;
      sessionKey: number;
    };

export const App: React.FC = () => {
  const [progress, setProgress] = useState<UserProgress>(() => loadProgress());
  const [customCourses, setCustomCourses] = useState<Course[]>(() => loadCustomCourses());
  const [screen, setScreen] = useState<ScreenState>({ view: 'dashboard' });
  const [pgnModal, setPgnModal] = useState<{
    open: boolean;
    tab: 'import' | 'export';
    exportCourseId?: string;
  }>({ open: false, tab: 'import' });
  const [updateModalOpen, setUpdateModalOpen] = useState(false);
  const updater = useGambitlyUpdater();

  useEffect(() => {
    const onOpenUpdates = () => {
      setUpdateModalOpen(true);
      updater.checkNow();
    };
    window.addEventListener('gambitly-open-updates', onOpenUpdates);
    return () => window.removeEventListener('gambitly-open-updates', onOpenUpdates);
  }, [updater.checkNow]);

  const allCourses = useMemo(
    () => [...BUILTIN_COURSES, ...customCourses],
    [customCourses]
  );

  // Persist progress & sync sound setting
  useEffect(() => {
    saveProgress(progress);
    soundEngine.setEnabled(progress.settings.soundEnabled);
  }, [progress]);

  useEffect(() => {
    saveCustomCourses(customCourses);
  }, [customCourses]);

  const dueReviewEntries = useMemo(
    () => getDueReviewLines(progress, allCourses),
    [progress, allCourses]
  );

  const handleUpdateSettings = (patch: Partial<UserSettings>) => {
    setProgress((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  };

  const handleResetProgress = () => {
    setProgress(createInitialProgress());
  };

  const handleImportCourse = (course: Course) => {
    setCustomCourses((prev) => [course, ...prev]);
    setScreen({ view: 'course', courseId: course.id });
  };

  const handleDeleteCustomCourse = (courseId: string) => {
    setCustomCourses((prev) => prev.filter((c) => c.id !== courseId));
    if (screen.view === 'course' && screen.courseId === courseId) {
      setScreen({ view: 'dashboard' });
    }
  };

  const startLesson = (course: Course, lesson: Lesson, mode: 'learn' | 'drill') => {
    const queue: SessionQueueItem[] = lesson.lines.map((line) => ({
      courseId: course.id,
      lessonId: lesson.id,
      line,
      color: course.color,
    }));
    setScreen({
      view: 'train',
      course,
      lesson,
      mode,
      queue,
      title: `${course.title} · ${lesson.title}`,
      sessionKey: Date.now(),
    });
  };

  const startFullCourseDrill = (course: Course) => {
    const allLines = getAllCourseLines(course);
    const queue: SessionQueueItem[] = allLines.map(({ lessonId, line }) => ({
      courseId: course.id,
      lessonId,
      line,
      color: course.color,
    }));
    setScreen({
      view: 'train',
      course,
      mode: 'drill',
      queue,
      title: `${course.title} — Maratón de Todas las Variantes`,
      sessionKey: Date.now(),
    });
  };

  const openExplorer = (course: Course) => {
    const allLines = getAllCourseLines(course);
    const queue: SessionQueueItem[] = allLines.map(({ lessonId, line }) => ({
      courseId: course.id,
      lessonId,
      line,
      color: course.color,
    }));
    setScreen({
      view: 'train',
      course,
      mode: 'explorer',
      queue,
      title: `${course.title} — Explorador y Stockfish`,
      sessionKey: Date.now(),
    });
  };

  const startSrsReview = () => {
    if (dueReviewEntries.length === 0) return;
    const batch = dueReviewEntries.slice(0, 12);
    const queue: SessionQueueItem[] = [];

    for (const item of batch) {
      for (const unit of item.course.units) {
        for (const lesson of unit.lessons) {
          const found = lesson.lines.find((l) => l.id === item.lineId);
          if (found) {
            queue.push({
              courseId: item.course.id,
              lessonId: lesson.id,
              line: found,
              color: item.course.color,
            });
          }
        }
      }
    }

    if (queue.length === 0) return;
    setScreen({
      view: 'train',
      course: batch[0].course,
      mode: 'srs',
      queue,
      title: `Repaso Inteligente SRS (${queue.length} variantes)`,
      sessionKey: Date.now(),
    });
  };

  const handleRecordLineComplete = (
    courseId: string,
    lessonId: string,
    lineId: string,
    mistakes: number,
    xpDelta: number
  ) => {
    setProgress((prev) => {
      const withSrs = updateLineSRS(prev, courseId, lessonId, lineId, mistakes);
      return applyXpAndStreak(withSrs, xpDelta);
    });
  };

  const handleRecordLessonComplete = (
    lessonId: string,
    mode: 'learn' | 'drill',
    accuracy: number,
    bonusXp: number
  ) => {
    setProgress((prev) => {
      const withLesson = recordLessonOutcome(prev, lessonId, mode, accuracy);
      return applyXpAndStreak(withLesson, bonusXp);
    });
  };

  const selectedCourse =
    screen.view === 'course'
      ? allCourses.find((c) => c.id === screen.courseId) ?? allCourses[0]
      : null;

  // Next lesson resolver for victory CTA
  const nextLessonHandler = useMemo(() => {
    if (screen.view !== 'train' || !screen.lesson) return undefined;
    const flat = screen.course.units.flatMap((u) => u.lessons);
    const idx = flat.findIndex((l) => l.id === screen.lesson?.id);
    if (idx < 0 || idx + 1 >= flat.length) return undefined;
    const nextLesson = flat[idx + 1];
    return () => startLesson(screen.course, nextLesson, 'learn');
  }, [screen]);

  return (
    <div className="min-h-screen bg-[#0B0F19] text-slate-100 flex flex-col">
      <TopBar
        activeScreen={screen.view}
        progress={progress}
        dueReviewCount={dueReviewEntries.length}
        appVersion={updater.updateState.currentVersion}
        hasUpdateReady={
          updater.updateState.status === 'available' || updater.updateState.status === 'downloaded'
        }
        onGoHome={() => setScreen({ view: 'dashboard' })}
        onStartSrsReview={startSrsReview}
        onOpenPgnModal={() => setPgnModal({ open: true, tab: 'import' })}
        onOpenUpdates={() => {
          setUpdateModalOpen(true);
          updater.checkNow();
        }}
        onUpdateSettings={handleUpdateSettings}
        onResetProgress={handleResetProgress}
      />

      <div className="flex-1">
        {screen.view === 'dashboard' && (
          <DashboardView
            courses={allCourses}
            progress={progress}
            dueReviewCount={dueReviewEntries.length}
            onSelectCourse={(courseId) => setScreen({ view: 'course', courseId })}
            onQuickDrillCourse={(courseId) => {
              const c = allCourses.find((item) => item.id === courseId);
              if (c) {
                const firstLesson = c.units[0]?.lessons[0];
                if (firstLesson) startLesson(c, firstLesson, 'drill');
              }
            }}
            onStartSrsReview={startSrsReview}
            onOpenPgnModal={() => setPgnModal({ open: true, tab: 'import' })}
            onDeleteCustomCourse={handleDeleteCustomCourse}
          />
        )}

        {screen.view === 'course' && selectedCourse && (
          <CoursePathView
            course={selectedCourse}
            progress={progress}
            onBack={() => setScreen({ view: 'dashboard' })}
            onStartLesson={startLesson}
            onStartFullCourseDrill={startFullCourseDrill}
            onOpenExplorer={openExplorer}
            onOpenExportPgn={(courseId) =>
              setPgnModal({ open: true, tab: 'export', exportCourseId: courseId })
            }
            onToggleUnlockAll={() =>
              handleUpdateSettings({ unlockAllUnits: !progress.settings.unlockAllUnits })
            }
          />
        )}

        {screen.view === 'train' && (
          <TrainingSessionView
            key={screen.sessionKey}
            course={screen.course}
            lesson={screen.lesson}
            initialMode={screen.mode}
            initialQueue={screen.queue}
            sessionTitle={screen.title}
            progress={progress}
            onExit={() =>
              setScreen(
                screen.mode === 'srs'
                  ? { view: 'dashboard' }
                  : { view: 'course', courseId: screen.course.id }
              )
            }
            onSwitchMode={(newMode) =>
              setScreen((prev) => (prev.view === 'train' ? { ...prev, mode: newMode } : prev))
            }
            onRecordLineComplete={handleRecordLineComplete}
            onRecordLessonComplete={handleRecordLessonComplete}
            onUpdateSettings={handleUpdateSettings}
            onNextLesson={nextLessonHandler}
          />
        )}
      </div>

      <PgnModal
        open={pgnModal.open}
        initialTab={pgnModal.tab}
        initialExportCourseId={pgnModal.exportCourseId}
        courses={allCourses}
        onClose={() => setPgnModal((prev) => ({ ...prev, open: false }))}
        onImportCourse={handleImportCourse}
      />

      <UpdateModal
        open={updateModalOpen}
        onClose={() => setUpdateModalOpen(false)}
        updateState={updater.updateState}
        appInfo={updater.appInfo}
        onCheckNow={updater.checkNow}
        onDownloadNow={updater.downloadNow}
        onInstallNow={updater.installNow}
        onOpenReleases={updater.openReleases}
      />
    </div>
  );
};

export default App;
