import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BUILTIN_COURSES } from './data/courses';
import {
  Course,
  Lesson,
  TrainingMode,
  UserProgress,
  UserSettings,
} from './types/chess';
import { localizeCourse } from './utils/courseLocalization';
import { getText } from './utils/i18n';
import { getAllCourseLines, shuffleDrillQueue } from './utils/moveTree';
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
import type { SessionQueueItem } from './components/TrainingSessionView';
import { UpdateModal, useGambitlyUpdater } from './components/UpdateModal';

const TrainingSessionView = lazy(() => import('./components/TrainingSessionView'));
const PgnModal = lazy(() =>
  import('./components/PgnModal').then((m) => ({ default: m.PgnModal }))
);

type ScreenState =
  | { view: 'dashboard' }
  | { view: 'course'; courseId: string }
  | {
      view: 'train';
      courseId: string;
      lessonId?: string;
      mode: TrainingMode;
      queueIds: Array<{ courseId: string; lessonId: string; lineId: string }>;
      sessionKind: 'lesson' | 'marathon' | 'explorer' | 'srs';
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

  const lang = progress.settings.language;
  const t = getText(lang);
  const updater = useGambitlyUpdater(lang);

  // Sync <html lang> and page title when language switches
  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = t.appTitle;
  }, [lang, t.appTitle]);

  useEffect(() => {
    const onOpenUpdates = () => {
      setUpdateModalOpen(true);
      updater.checkNow();
    };
    window.addEventListener('gambitly-open-updates', onOpenUpdates);
    return () => window.removeEventListener('gambitly-open-updates', onOpenUpdates);
  }, [updater.checkNow]);

  const allCourses = useMemo(
    () => [...BUILTIN_COURSES, ...customCourses].map((c) => localizeCourse(c, lang)),
    [customCourses, lang]
  );

  // Sync sound enabled immediately
  useEffect(() => {
    soundEngine.setEnabled(progress.settings.soundEnabled);
  }, [progress.settings.soundEnabled]);

  // Debounced localStorage writes (skips initial mount write, flushes on close so zero progress is lost)
  const progressRef = useRef(progress);
  const progressMountedRef = useRef(false);
  const progressDirtyRef = useRef(false);
  progressRef.current = progress;

  useEffect(() => {
    if (!progressMountedRef.current) {
      progressMountedRef.current = true;
      return;
    }
    progressDirtyRef.current = true;
    const timer = window.setTimeout(() => {
      saveProgress(progressRef.current);
      progressDirtyRef.current = false;
    }, 350);
    return () => window.clearTimeout(timer);
  }, [progress]);

  useEffect(() => {
    const flush = () => {
      if (progressDirtyRef.current) {
        saveProgress(progressRef.current);
        progressDirtyRef.current = false;
      }
    };
    window.addEventListener('beforeunload', flush);
    window.addEventListener('pagehide', flush);
    return () => {
      window.removeEventListener('beforeunload', flush);
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, []);

  const customMountedRef = useRef(false);
  useEffect(() => {
    if (!customMountedRef.current) {
      customMountedRef.current = true;
      return;
    }
    saveCustomCourses(customCourses);
  }, [customCourses]);

  const dueReviewEntries = useMemo(
    () => getDueReviewLines(progress, allCourses),
    [progress.lineProgress, allCourses]
  );

  const handleUpdateSettings = useCallback((patch: Partial<UserSettings>) => {
    setProgress((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  }, []);

  const handleResetProgress = useCallback(() => {
    setProgress(createInitialProgress());
  }, []);

  const handleImportCourse = useCallback((course: Course) => {
    setCustomCourses((prev) => [course, ...prev]);
    setScreen({ view: 'course', courseId: course.id });
  }, []);

  const handleDeleteCustomCourse = useCallback((courseId: string) => {
    setCustomCourses((prev) => prev.filter((c) => c.id !== courseId));
    setScreen((prev) => (prev.view === 'course' && prev.courseId === courseId ? { view: 'dashboard' } : prev));
  }, []);

  const startLesson = useCallback((course: Course, lesson: Lesson, mode: 'learn' | 'drill') => {
    const baseQueue = lesson.lines.map((line) => ({
      courseId: course.id,
      lessonId: lesson.id,
      lineId: line.id,
    }));
    const queueIds =
      mode === 'drill' ? shuffleDrillQueue(baseQueue, (q) => q.lineId) : baseQueue;
    setScreen({
      view: 'train',
      courseId: course.id,
      lessonId: lesson.id,
      mode,
      queueIds,
      sessionKind: 'lesson',
      sessionKey: Date.now(),
    });
  }, []);

  const startFullCourseDrill = useCallback((course: Course) => {
    const allLines = getAllCourseLines(course);
    const baseQueue = allLines.map(({ lessonId, line }) => ({
      courseId: course.id,
      lessonId,
      lineId: line.id,
    }));
    setScreen({
      view: 'train',
      courseId: course.id,
      mode: 'drill',
      queueIds: shuffleDrillQueue(baseQueue, (q) => q.lineId),
      sessionKind: 'marathon',
      sessionKey: Date.now(),
    });
  }, []);

  const openExplorer = useCallback((course: Course) => {
    const allLines = getAllCourseLines(course);
    setScreen({
      view: 'train',
      courseId: course.id,
      mode: 'explorer',
      queueIds: allLines.map(({ lessonId, line }) => ({
        courseId: course.id,
        lessonId,
        lineId: line.id,
      })),
      sessionKind: 'explorer',
      sessionKey: Date.now(),
    });
  }, []);

  const startSrsReview = useCallback(() => {
    if (dueReviewEntries.length === 0) return;
    const batch = dueReviewEntries.slice(0, 12);
    const baseQueue = batch.map((item) => ({
      courseId: item.course.id,
      lessonId: item.lessonId,
      lineId: item.lineId,
    }));

    if (baseQueue.length === 0) return;
    const queueIds = shuffleDrillQueue(baseQueue, (q) => q.lineId);
    setScreen({
      view: 'train',
      courseId: queueIds[0].courseId,
      mode: 'srs',
      queueIds,
      sessionKind: 'srs',
      sessionKey: Date.now(),
    });
  }, [dueReviewEntries]);

  const handleRecordLineComplete = useCallback(
    (courseId: string, lessonId: string, lineId: string, mistakes: number, xpDelta: number) => {
      setProgress((prev) => {
        const withSrs = updateLineSRS(prev, courseId, lessonId, lineId, mistakes);
        return applyXpAndStreak(withSrs, xpDelta);
      });
    },
    []
  );

  const handleRecordLessonComplete = useCallback(
    (lessonId: string, mode: 'learn' | 'drill', accuracy: number, bonusXp: number) => {
      setProgress((prev) => {
        const withLesson = recordLessonOutcome(prev, lessonId, mode, accuracy);
        return applyXpAndStreak(withLesson, bonusXp);
      });
    },
    []
  );

  const handleGoHome = useCallback(() => setScreen({ view: 'dashboard' }), []);
  const handleSelectCourse = useCallback(
    (courseId: string) => setScreen({ view: 'course', courseId }),
    []
  );
  const handleQuickDrillCourse = useCallback(
    (courseId: string) => {
      const c = allCourses.find((item) => item.id === courseId);
      if (c) {
        const firstLesson = c.units[0]?.lessons[0];
        if (firstLesson) startLesson(c, firstLesson, 'drill');
      }
    },
    [allCourses, startLesson]
  );
  const handleOpenPgnImport = useCallback(
    () => setPgnModal({ open: true, tab: 'import' }),
    []
  );
  const handleOpenPgnExport = useCallback(
    (courseId: string) => setPgnModal({ open: true, tab: 'export', exportCourseId: courseId }),
    []
  );
  const handleOpenUpdates = useCallback(() => {
    setUpdateModalOpen(true);
    updater.checkNow();
  }, [updater.checkNow]);
  const handleToggleUnlockAll = useCallback(() => {
    setProgress((prev) => ({
      ...prev,
      settings: { ...prev.settings, unlockAllUnits: !prev.settings.unlockAllUnits },
    }));
  }, []);

  const selectedCourse =
    screen.view === 'course'
      ? allCourses.find((c) => c.id === screen.courseId) ?? allCourses[0]
      : null;

  // Dynamically resolve localized training course, lesson, queue & title (so ES<->EN updates live!)
  const resolvedTraining = useMemo(() => {
    if (screen.view !== 'train') return null;
    const course = allCourses.find((c) => c.id === screen.courseId) ?? allCourses[0];
    if (!course) return null;

    let lesson: Lesson | undefined;
    if (screen.lessonId) {
      for (const u of course.units) {
        const found = u.lessons.find((l) => l.id === screen.lessonId);
        if (found) {
          lesson = found;
          break;
        }
      }
    }

    const queue: SessionQueueItem[] = [];
    for (const q of screen.queueIds) {
      const qCourse = allCourses.find((c) => c.id === q.courseId) ?? course;
      for (const u of qCourse.units) {
        for (const l of u.lessons) {
          const foundLine = l.lines.find((ln) => ln.id === q.lineId);
          if (foundLine) {
            queue.push({
              courseId: qCourse.id,
              lessonId: l.id,
              line: foundLine,
              color: qCourse.color,
            });
          }
        }
      }
    }

    let title = course.title;
    if (screen.sessionKind === 'lesson' && lesson) {
      title = `${course.title} · ${lesson.title}`;
    } else if (screen.sessionKind === 'marathon') {
      title = t.training.marathonSessionTitle(course.title);
    } else if (screen.sessionKind === 'explorer') {
      title = t.training.explorerSessionTitle(course.title);
    } else if (screen.sessionKind === 'srs') {
      title = t.training.srsSessionTitle(queue.length);
    }

    return { course, lesson, queue, title };
  }, [screen, allCourses, t.training]);

  const nextLessonHandler = useMemo(() => {
    if (!resolvedTraining?.lesson) return undefined;
    const flat = resolvedTraining.course.units.flatMap((u) => u.lessons);
    const idx = flat.findIndex((l) => l.id === resolvedTraining.lesson?.id);
    if (idx < 0 || idx + 1 >= flat.length) return undefined;
    const nextLesson = flat[idx + 1];
    return () => startLesson(resolvedTraining.course, nextLesson, 'learn');
  }, [resolvedTraining, startLesson]);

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
        onGoHome={handleGoHome}
        onStartSrsReview={startSrsReview}
        onOpenPgnModal={handleOpenPgnImport}
        onOpenUpdates={handleOpenUpdates}
        onUpdateSettings={handleUpdateSettings}
        onResetProgress={handleResetProgress}
      />

      <div className="flex-1">
        {screen.view === 'dashboard' && (
          <DashboardView
            courses={allCourses}
            progress={progress}
            dueReviewCount={dueReviewEntries.length}
            onSelectCourse={handleSelectCourse}
            onQuickDrillCourse={handleQuickDrillCourse}
            onStartSrsReview={startSrsReview}
            onOpenPgnModal={handleOpenPgnImport}
            onDeleteCustomCourse={handleDeleteCustomCourse}
          />
        )}

        {screen.view === 'course' && selectedCourse && (
          <CoursePathView
            course={selectedCourse}
            progress={progress}
            onBack={handleGoHome}
            onStartLesson={startLesson}
            onStartFullCourseDrill={startFullCourseDrill}
            onOpenExplorer={openExplorer}
            onOpenExportPgn={handleOpenPgnExport}
            onToggleUnlockAll={handleToggleUnlockAll}
          />
        )}

        {screen.view === 'train' && resolvedTraining && (
          <Suspense
            fallback={
              <div className="max-w-7xl mx-auto px-6 py-16 text-center text-sm text-slate-400">
                Loading…
              </div>
            }
          >
            <TrainingSessionView
              key={screen.sessionKey}
              course={resolvedTraining.course}
              lesson={resolvedTraining.lesson}
              initialMode={screen.mode}
              initialQueue={resolvedTraining.queue}
              sessionTitle={resolvedTraining.title}
              progress={progress}
              onExit={() =>
                setScreen(
                  screen.mode === 'srs'
                    ? { view: 'dashboard' }
                    : { view: 'course', courseId: resolvedTraining.course.id }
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
          </Suspense>
        )}
      </div>

      {pgnModal.open && (
        <Suspense fallback={null}>
          <PgnModal
            open={pgnModal.open}
            initialTab={pgnModal.tab}
            initialExportCourseId={pgnModal.exportCourseId}
            courses={allCourses}
            language={lang}
            onClose={() => setPgnModal((prev) => ({ ...prev, open: false }))}
            onImportCourse={handleImportCourse}
          />
        </Suspense>
      )}

      {updateModalOpen && (
        <UpdateModal
          open={updateModalOpen}
          onClose={() => setUpdateModalOpen(false)}
          language={lang}
          updateState={updater.updateState}
          appInfo={updater.appInfo}
          onCheckNow={updater.checkNow}
          onDownloadNow={updater.downloadNow}
          onInstallNow={updater.installNow}
          onOpenReleases={updater.openReleases}
        />
      )}
    </div>
  );
};

export default App;
