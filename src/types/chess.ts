export type PieceColor = 'w' | 'b';

export type ArrowColor = 'green' | 'amber' | 'red' | 'blue' | 'purple';

export interface BoardArrow {
  from: string;
  to: string;
  color?: ArrowColor;
}

export interface AnnotatedMove {
  /** Standard Algebraic Notation (English/chess.js format, e.g. Nf3, Bc4, O-O) */
  san: string;
  /** Pedagogical explanation in Spanish */
  comment?: string;
  /** Optional arrows to visually illustrate plans or threats */
  arrows?: BoardArrow[];
}

export interface OpeningLine {
  id: string;
  name: string;
  summary: string;
  startFen?: string;
  moves: AnnotatedMove[];
}

export type LessonKind = 'mainline' | 'subvariation' | 'trap' | 'boss';

export interface Lesson {
  id: string;
  title: string;
  subtitle: string;
  kind: LessonKind;
  xpReward: number;
  lines: OpeningLine[];
}

export type UnitKind = 'mainline' | 'responses' | 'subvariations' | 'traps';

export interface CourseUnit {
  id: string;
  title: string;
  subtitle: string;
  kind: UnitKind;
  lessons: Lesson[];
}

export type CourseAccent = 'indigo' | 'emerald' | 'amber' | 'rose' | 'sky' | 'violet';

export interface Course {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  color: PieceColor;
  eco: string;
  difficulty: 'Principiante' | 'Intermedio' | 'Avanzado' | 'Todos los niveles';
  featured?: boolean;
  isCustom?: boolean;
  accent: CourseAccent;
  iconPiece: 'N' | 'B' | 'R' | 'Q' | 'K' | 'P';
  previewMoves: string[];
  units: CourseUnit[];
}

export interface LineSRSState {
  lineId: string;
  courseId: string;
  lessonId: string;
  /** 0 = new, 1-2 = learning, 3-4 = practicing, 5 = mastered */
  mastery: number;
  attempts: number;
  cleanRuns: number;
  mistakes: number;
  lastReviewed: number;
  nextReview: number;
  ease: number;
  intervalDays: number;
}

export interface LessonProgress {
  learned: boolean;
  drilled: boolean;
  bestAccuracy: number;
  /** 0..3 crowns/stars */
  stars: number;
}

export type Language = 'es' | 'en';
export type NotationStyle = 'es' | 'en' | 'figurine';
export type BoardThemeId = 'chessly' | 'wood' | 'emerald' | 'classic';

export interface UserSettings {
  language: Language;
  notation: NotationStyle;
  boardTheme: BoardThemeId;
  soundEnabled: boolean;
  unlockAllUnits: boolean;
  challengeHearts: boolean;
  engineDepth: number;
  engineMultiPv: number;
  botElo: number;
}

export interface UserProgress {
  xp: number;
  dailyXp: number;
  dailyGoal: number;
  lastPracticeDate: string;
  streak: number;
  lineProgress: Record<string, LineSRSState>;
  lessonProgress: Record<string, LessonProgress>;
  settings: UserSettings;
}

export interface EngineLine {
  multipv: number;
  depth: number;
  scoreCp?: number; // from white's perspective
  mate?: number; // positive = white mates in N, negative = black mates in N
  pvUci: string[];
  pvSan: string[];
}

export interface EngineEvaluation {
  fen: string;
  depth: number;
  nps: number;
  lines: EngineLine[];
  bestMoveUci?: string;
  isThinking: boolean;
}

export type TrainingMode = 'learn' | 'drill' | 'srs' | 'explorer' | 'sparring';

export interface MoveTreeNode {
  id: string;
  ply: number;
  san: string;
  uci: string;
  fen: string;
  from: string;
  to: string;
  comment?: string;
  lineIds: string[];
  children: MoveTreeNode[];
  isMainline: boolean;
}
