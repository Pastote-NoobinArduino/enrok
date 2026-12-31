import React, { useEffect, useMemo, useState } from 'react';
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
    setScreen({
      view: 'train',
      courseId: course.id,
      lessonId: lesson.id,
      mode,
      queueIds: lesson.lines.map((line) => ({
        courseId: course.id,
        lessonId: lesson.id,
        lineId: line.id,
      })),
      sessionKind: 'lesson',
      sessionKey: Date.now(),
    });
  };

  const startFullCourseDrill = (course: Course) => {
    const allLines = getAllCourseLines(course);
    setScreen({
      view: 'train',
      courseId: course.id,
      mode: 'drill',
      queueIds: allLines.map(({ lessonId, line }) => ({
        courseId: course.id,
        lessonId,
        lineId: line.id,
      })),
      sessionKind: 'marathon',
      sessionKey: Date.now(),
    });
  };

  const openExplorer = (course: Course) => {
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
  };

  const startSrsReview = () => {
    if (dueReviewEntries.length === 0) return;
    const batch = dueReviewEntries.slice(0, 12);
    const queueIds = batch.map((item) => ({
      courseId: item.course.id,
      lessonId: item.lessonId,
      lineId: item.lineId,
    }));

    if (queueIds.length === 0) return;
    setScreen({
      view: 'train',
      courseId: batch[0].course.id,
      mode: 'srs',
      queueIds,
      sessionKind: 'srs',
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
  }, [resolvedTraining]);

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

        {screen.view === 'train' && resolvedTraining && (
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
        )}
      </div>

      <PgnModal
        open={pgnModal.open}
        initialTab={pgnModal.tab}
        initialExportCourseId={pgnModal.exportCourseId}
        courses={allCourses}
        language={lang}
        onClose={() => setPgnModal((prev) => ({ ...prev, open: false }))}
        onImportCourse={handleImportCourse}
      />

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
    </div>
  );
};

export default App;
