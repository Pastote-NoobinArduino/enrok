import { Course, Language, LineSRSState, UserProgress, UserSettings } from '../types/chess';

const PROGRESS_KEY = 'enrok_progress_v1';
const LEGACY_PROGRESS_KEY = 'gambitly_progress_v1';
const CUSTOM_COURSES_KEY = 'enrok_custom_courses_v1';
const LEGACY_CUSTOM_COURSES_KEY = 'gambitly_custom_courses_v1';

export const DEFAULT_SETTINGS: UserSettings = {
  language: 'es',
  notation: 'es',
  boardTheme: 'chessly',
  soundEnabled: true,
  unlockAllUnits: false,
  challengeHearts: true,
  engineDepth: 13,
  engineMultiPv: 2,
  botElo: 1400,
};

export function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getYesterdayKey(): string {
  const dt = new Date();
  dt.setDate(dt.getDate() - 1);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createInitialProgress(): UserProgress {
  return {
    xp: 0,
    dailyXp: 0,
    dailyGoal: 100,
    lastPracticeDate: '',
    streak: 0,
    lineProgress: {},
    lessonProgress: {},
    settings: { ...DEFAULT_SETTINGS },
  };
}

export function loadProgress(): UserProgress {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY) ?? localStorage.getItem(LEGACY_PROGRESS_KEY);
    if (!raw) return createInitialProgress();
    const parsed = JSON.parse(raw) as Partial<UserProgress>;
    const today = getTodayKey();
    const yesterday = getYesterdayKey();

    let streak = parsed.streak ?? 0;
    let dailyXp = parsed.dailyXp ?? 0;
    if (parsed.lastPracticeDate && parsed.lastPracticeDate !== today) {
      dailyXp = 0;
      if (parsed.lastPracticeDate !== yesterday) {
        streak = 0;
      }
    }

    return {
      xp: parsed.xp ?? 0,
      dailyXp,
      dailyGoal: parsed.dailyGoal ?? 100,
      lastPracticeDate: parsed.lastPracticeDate ?? '',
      streak,
      lineProgress: parsed.lineProgress ?? {},
      lessonProgress: parsed.lessonProgress ?? {},
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
    };
  } catch {
    return createInitialProgress();
  }
}

export function saveProgress(progress: UserProgress): void {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // ignore quota errors
  }
}

export function loadCustomCourses(): Course[] {
  try {
    const raw =
      localStorage.getItem(CUSTOM_COURSES_KEY) ?? localStorage.getItem(LEGACY_CUSTOM_COURSES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Course[]) : [];
  } catch {
    return [];
  }
}

export function saveCustomCourses(courses: Course[]): void {
  try {
    localStorage.setItem(CUSTOM_COURSES_KEY, JSON.stringify(courses));
  } catch {
    // ignore quota errors
  }
}

export function applyXpAndStreak(progress: UserProgress, xpDelta: number): UserProgress {
  const today = getTodayKey();
  const yesterday = getYesterdayKey();
  let streak = progress.streak;
  let dailyXp = progress.dailyXp;

  if (progress.lastPracticeDate !== today) {
    dailyXp = 0;
    if (progress.lastPracticeDate === yesterday) {
      streak = Math.max(1, streak + 1);
    } else {
      streak = 1;
    }
  } else if (streak === 0) {
    streak = 1;
  }

  return {
    ...progress,
    xp: progress.xp + xpDelta,
    dailyXp: dailyXp + xpDelta,
    lastPracticeDate: today,
    streak,
  };
}

/**
 * SM-2 inspired spaced repetition updater for a single opening line.
 */
export function updateLineSRS(
  progress: UserProgress,
  courseId: string,
  lessonId: string,
  lineId: string,
  mistakes: number
): UserProgress {
  const now = Date.now();
  const prev: LineSRSState = progress.lineProgress[lineId] ?? {
    lineId,
    courseId,
    lessonId,
    mastery: 0,
    attempts: 0,
    cleanRuns: 0,
    mistakes: 0,
    lastReviewed: 0,
    nextReview: now,
    ease: 2.5,
    intervalDays: 0,
  };

  let mastery = prev.mastery;
  let ease = prev.ease;
  let intervalDays = prev.intervalDays;
  let nextReview = now;

  if (mistakes === 0) {
    mastery = Math.min(5, prev.mastery + 1);
    ease = Math.min(3.0, prev.ease + 0.1);
    if (prev.intervalDays <= 0) {
      intervalDays = 1;
    } else if (prev.intervalDays < 3) {
      intervalDays = 3;
    } else {
      intervalDays = Math.min(45, Math.round(prev.intervalDays * ease));
    }
    nextReview = now + intervalDays * 24 * 60 * 60 * 1000;
  } else if (mistakes === 1) {
    mastery = Math.max(1, prev.mastery);
    ease = Math.max(1.5, prev.ease - 0.15);
    intervalDays = 0.5; // 12 hours
    nextReview = now + 12 * 60 * 60 * 1000;
  } else {
    mastery = Math.max(1, prev.mastery - 1);
    ease = Math.max(1.3, prev.ease - 0.3);
    intervalDays = 0.01; // due very soon (~15 minutes)
    nextReview = now + 15 * 60 * 1000;
  }

  return {
    ...progress,
    lineProgress: {
      ...progress.lineProgress,
      [lineId]: {
        ...prev,
        courseId,
        lessonId,
        mastery,
        attempts: prev.attempts + 1,
        cleanRuns: prev.cleanRuns + (mistakes === 0 ? 1 : 0),
        mistakes: prev.mistakes + mistakes,
        lastReviewed: now,
        nextReview,
        ease,
        intervalDays,
      },
    },
  };
}

export function recordLessonOutcome(
  progress: UserProgress,
  lessonId: string,
  mode: 'learn' | 'drill',
  accuracy: number
): UserProgress {
  const prev = progress.lessonProgress[lessonId] ?? {
    learned: false,
    drilled: false,
    bestAccuracy: 0,
    stars: 0,
  };

  let stars = prev.stars;
  if (mode === 'learn') {
    stars = Math.max(stars, 1);
  } else {
    const drillStars = accuracy >= 95 ? 3 : accuracy >= 80 ? 2 : 1;
    stars = Math.max(stars, drillStars);
  }

  return {
    ...progress,
    lessonProgress: {
      ...progress.lessonProgress,
      [lessonId]: {
        learned: prev.learned || mode === 'learn',
        drilled: prev.drilled || mode === 'drill',
        bestAccuracy: Math.max(prev.bestAccuracy, Math.round(accuracy)),
        stars,
      },
    },
  };
}

export interface RankInfo {
  title: string;
  level: number;
  currentMinXp: number;
  nextLevelXp: number;
  piece: string;
}

const RANKS: Array<{ titleEs: string; titleEn: string; minXp: number; piece: string }> = [
  { titleEs: 'Peón Aprendiz', titleEn: 'Apprentice Pawn', minXp: 0, piece: '♟' },
  { titleEs: 'Caballo Táctico', titleEn: 'Tactical Knight', minXp: 250, piece: '♞' },
  { titleEs: 'Alfil Estratégico', titleEn: 'Strategic Bishop', minXp: 700, piece: '♝' },
  { titleEs: 'Torre de Club', titleEn: 'Club Rook', minXp: 1500, piece: '♜' },
  { titleEs: 'Dama de Torneo', titleEn: 'Tournament Queen', minXp: 3000, piece: '♛' },
  { titleEs: 'Maestro FIDE', titleEn: 'FIDE Master', minXp: 5500, piece: '♚' },
  { titleEs: 'Gran Maestro', titleEn: 'Grandmaster', minXp: 9000, piece: '👑' },
];

export function getRankInfo(xp: number, language: Language = 'es'): RankInfo {
  let idx = 0;
  for (let i = 0; i < RANKS.length; i++) {
    if (xp >= RANKS[i].minXp) idx = i;
  }
  const current = RANKS[idx];
  const next = RANKS[Math.min(RANKS.length - 1, idx + 1)];
  return {
    title: language === 'en' ? current.titleEn : current.titleEs,
    level: idx + 1,
    currentMinXp: current.minXp,
    nextLevelXp: next === current ? current.minXp + 3000 : next.minXp,
    piece: current.piece,
  };
}

export function getDueReviewLines(progress: UserProgress, courses: Course[]): Array<{
  course: Course;
  lessonId: string;
  lineId: string;
  state: LineSRSState;
}> {
  const now = Date.now();
  const due: Array<{ course: Course; lessonId: string; lineId: string; state: LineSRSState }> = [];

  for (const course of courses) {
    for (const unit of course.units) {
      for (const lesson of unit.lessons) {
        for (const line of lesson.lines) {
          const st = progress.lineProgress[line.id];
          if (st && (st.nextReview <= now || st.mastery < 3)) {
            due.push({ course, lessonId: lesson.id, lineId: line.id, state: st });
          }
        }
      }
    }
  }

  // Prioritize overdue & lowest mastery lines first
  due.sort((a, b) => {
    const aOverdue = a.state.nextReview <= now ? 0 : 1;
    const bOverdue = b.state.nextReview <= now ? 0 : 1;
    if (aOverdue !== bOverdue) return aOverdue - bOverdue;
    if (a.state.mastery !== b.state.mastery) return a.state.mastery - b.state.mastery;
    return a.state.nextReview - b.state.nextReview;
  });

  return due;
}
