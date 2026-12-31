import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Cpu,
  Eye,
  Flame,
  GitBranch,
  Heart,
  HelpCircle,
  History,
  Lightbulb,
  Play,
  RotateCcw,
  Shuffle,
  SkipForward,
  Sparkles,
  Star,
  Swords,
  Trophy,
  Undo2,
  Zap,
} from 'lucide-react';
import {
  BoardArrow,
  Course,
  EngineEvaluation,
  Lesson,
  MoveTreeNode,
  OpeningLine,
  PieceColor,
  TrainingMode,
  UserProgress,
  UserSettings,
} from '../types/chess';
import {
  buildCourseRepertoireMap,
  buildMoveTree,
  getAllCourseLines,
  normalizeFenKey,
  shuffleDrillQueue,
} from '../utils/moveTree';
import { buildMistakeAnalysis, MistakeAnalysisResult } from '../utils/mistakeAnalyzer';
import { getText } from '../utils/i18n';
import { formatSan, getMoveNumberLabel } from '../utils/notation';
import { soundEngine } from '../utils/sounds';
import { stockfishEngine } from '../utils/stockfishEngine';
import { ChessBoard, SquareBadge } from './ChessBoard';
import { EvalBar } from './EvalBar';
import { StockfishPanel } from './StockfishPanel';

export interface SessionQueueItem {
  courseId: string;
  lessonId: string;
  line: OpeningLine;
  color: PieceColor;
  isRetry?: boolean;
}

interface TrainingSessionViewProps {
  course: Course;
  lesson?: Lesson;
  initialMode: TrainingMode;
  initialQueue: SessionQueueItem[];
  sessionTitle: string;
  progress: UserProgress;
  onExit: () => void;
  onSwitchMode: (mode: TrainingMode) => void;
  onRecordLineComplete: (
    courseId: string,
    lessonId: string,
    lineId: string,
    mistakes: number,
    xpDelta: number
  ) => void;
  onRecordLessonComplete: (
    lessonId: string,
    mode: 'learn' | 'drill',
    accuracy: number,
    bonusXp: number
  ) => void;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  onNextLesson?: () => void;
}

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

const EMPTY_REPERTOIRE_MAP = new Map<string, Set<string>>();

const EMPTY_MOVE_TREE: MoveTreeNode = {
  id: 'root',
  ply: 0,
  san: 'Inicio',
  uci: '',
  fen: START_FEN,
  from: '',
  to: '',
  lineIds: [],
  children: [],
  isMainline: true,
};

function playMoveSound(move: { captured?: string; san: string }) {
  if (move.san.includes('+') || move.san.includes('#')) {
    soundEngine.playCheck();
  } else if (move.san.startsWith('O-O')) {
    soundEngine.playCastle();
  } else if (move.captured) {
    soundEngine.playCapture();
  } else {
    soundEngine.playMove();
  }
}

export const TrainingSessionView: React.FC<TrainingSessionViewProps> = ({
  course,
  lesson,
  initialMode,
  initialQueue,
  sessionTitle,
  progress,
  onExit,
  onSwitchMode,
  onRecordLineComplete,
  onRecordLessonComplete,
  onUpdateSettings,
  onNextLesson,
}) => {
  const { settings } = progress;
  const lang = settings.language;
  const t = getText(lang).training;
  const [mode, setMode] = useState<TrainingMode>(initialMode);

  // Drill / Learn / SRS Queue state
  const [queue, setQueue] = useState<SessionQueueItem[]>(initialQueue);
  const [queueIdx, setQueueIdx] = useState(0);
  const [ply, setPly] = useState(0);
  const [viewPly, setViewPly] = useState(0);
  const [lineMistakes, setLineMistakes] = useState(0);
  const [totalMistakes, setTotalMistakes] = useState(0);
  const [totalCorrect, setTotalCorrect] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [earnedXp, setEarnedXp] = useState(0);
  const [hearts, setHearts] = useState(3);
  const [unlimitedHeartsOverride, setUnlimitedHeartsOverride] = useState(false);
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2>(0);
  const [showLearnArrow, setShowLearnArrow] = useState(true);
  const [autoAdvance, setAutoAdvance] = useState(false);
  const [lineCompleted, setLineCompleted] = useState(false);
  const [sessionFinished, setSessionFinished] = useState(false);
  const [badge, setBadge] = useState<SquareBadge | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [coachBanner, setCoachBanner] = useState<{
    tone: 'neutral' | 'success' | 'error' | 'info';
    title: string;
    body: string;
  }>({
    tone: 'neutral',
    title: t.readyTitle,
    body: t.readyBody,
  });

  // Sync localized line metadata when language switches mid-session without losing progress
  useEffect(() => {
    const map = new Map(initialQueue.map((item) => [item.line.id, item.line]));
    setQueue((prev) =>
      prev.map((item) => {
        const updated = map.get(item.line.id);
        return updated ? { ...item, line: updated } : item;
      })
    );
  }, [initialQueue]);

  // Explorer & Sparring free board state (avoid calling new Chess() on every render!)
  const [explorerHistory, setExplorerHistory] = useState<Array<{ fen: string; san?: string; from?: string; to?: string; comment?: string }>>(() => [
    { fen: START_FEN },
  ]);
  const [explorerCursor, setExplorerCursor] = useState(0);

  const [sparringStartFen, setSparringStartFen] = useState<string>(START_FEN);
  const [sparringHistory, setSparringHistory] = useState<Array<{ fen: string; san?: string; from?: string; to?: string }>>(() => [
    { fen: START_FEN },
  ]);
  const [sparringCursor, setSparringCursor] = useState(0);
  const [botThinking, setBotThinking] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const replayTimerRef = useRef<number | null>(null);

  // Automatic Stockfish mistake refutation analysis & interactive board preview
  const [mistakeLoading, setMistakeLoading] = useState<string | null>(null);
  const [mistakeAnalysis, setMistakeAnalysis] = useState<MistakeAnalysisResult | null>(null);
  const [mistakePreviewIdx, setMistakePreviewIdx] = useState<number | null>(null);
  const mistakeReqRef = useRef(0);
  const mistakePreviewTimerRef = useRef<number | null>(null);

  const clearMistakeState = useCallback(() => {
    mistakeReqRef.current++;
    if (mistakePreviewTimerRef.current) {
      window.clearTimeout(mistakePreviewTimerRef.current);
      mistakePreviewTimerRef.current = null;
    }
    setMistakeLoading(null);
    setMistakeAnalysis(null);
    setMistakePreviewIdx(null);
  }, []);

  const isPreviewingMistake =
    mistakePreviewIdx !== null &&
    mistakeAnalysis !== null &&
    (mode === 'learn' || mode === 'drill' || mode === 'srs');

  // Stockfish state
  const [engineEnabled, setEngineEnabled] = useState(initialMode === 'explorer');
  const [showEngineArrow, setShowEngineArrow] = useState(true);
  const [evaluation, setEvaluation] = useState<EngineEvaluation | null>(null);

  const activeItem = queue[queueIdx] ?? queue[0];
  const activeColor: PieceColor = activeItem?.color ?? course.color;
  const orientation: PieceColor = flipped ? (activeColor === 'w' ? 'b' : 'w') : activeColor;

  // Lazy repertoire lookup: only built when actually in Drill / SRS mode (and cached per Course)
  const courseRepertoireMap = useMemo(
    () => (mode === 'drill' || mode === 'srs' ? buildCourseRepertoireMap(course) : EMPTY_REPERTOIRE_MAP),
    [course, mode]
  );

  // Lazy move tree: only built when Explorer mode is active
  const courseTree = useMemo(() => {
    if (mode !== 'explorer') return EMPTY_MOVE_TREE;
    const lines = lesson ? lesson.lines : getAllCourseLines(course).map((x) => x.line);
    return buildMoveTree(lines);
  }, [course, lesson, mode]);

  // Sync mode changes from props
  useEffect(() => {
    setMode(initialMode);
    setEngineEnabled(initialMode === 'explorer');
  }, [initialMode]);

  // Precompute the ENTIRE line timeline ONCE per line so stepping ← / → or advancing ply is O(1) with zero new Chess()!
  const lineTimeline = useMemo(() => {
    if (!activeItem) {
      return {
        fens: [START_FEN],
        turns: ['w' as PieceColor],
        lastMoves: [null as { from: string; to: string } | null],
        moveInfos: [
          null as {
            ply: number;
            san: string;
            byColor: PieceColor;
            comment?: string;
            arrows?: BoardArrow[];
          } | null,
        ],
        expectedAtPly: [
          null as {
            san: string;
            from: string;
            to: string;
            promotion?: string;
            comment?: string;
            arrows?: BoardArrow[];
          } | null,
        ],
        playedMovesAll: [] as Array<{ san: string; captured?: string; comment?: string }>,
      };
    }

    const chess = new Chess(activeItem.line.startFen);
    const fens: string[] = [chess.fen()];
    const turns: PieceColor[] = [chess.turn()];
    const lastMoves: Array<{ from: string; to: string } | null> = [null];
    const moveInfos: Array<{
      ply: number;
      san: string;
      byColor: PieceColor;
      comment?: string;
      arrows?: BoardArrow[];
    } | null> = [null];
    const expectedAtPly: Array<{
      san: string;
      from: string;
      to: string;
      promotion?: string;
      comment?: string;
      arrows?: BoardArrow[];
    } | null> = [];
    const playedMovesAll: Array<{ san: string; captured?: string; comment?: string }> = [];

    for (let i = 0; i < activeItem.line.moves.length; i++) {
      const m = activeItem.line.moves[i];
      const moverColor = chess.turn();
      const played = chess.move(m.san);
      if (!played) {
        expectedAtPly.push(null);
        break;
      }
      expectedAtPly.push({
        san: played.san,
        from: played.from,
        to: played.to,
        promotion: played.promotion,
        comment: m.comment,
        arrows: m.arrows,
      });
      fens.push(chess.fen());
      turns.push(chess.turn());
      lastMoves.push({ from: played.from, to: played.to });
      moveInfos.push({
        ply: i + 1,
        san: played.san,
        byColor: moverColor,
        comment: m.comment,
        arrows: m.arrows,
      });
      playedMovesAll.push({ san: played.san, captured: played.captured, comment: m.comment });
    }
    expectedAtPly.push(null);

    return { fens, turns, lastMoves, moveInfos, expectedAtPly, playedMovesAll };
  }, [activeItem]);

  // O(1) slice/lookup for live state (`ply`) and inspected state (`viewPly`)
  const lineBoardState = useMemo(() => {
    const maxPly = lineTimeline.fens.length - 1;
    const clampedPly = Math.min(ply, maxPly);
    const clampedViewPly = Math.min(viewPly, clampedPly);

    return {
      fen: lineTimeline.fens[clampedPly] ?? START_FEN,
      viewFen: lineTimeline.fens[clampedViewPly] ?? START_FEN,
      turn: lineTimeline.turns[clampedPly] ?? ('w' as PieceColor),
      lastMove: lineTimeline.lastMoves[clampedPly] ?? null,
      viewLastMove: lineTimeline.lastMoves[clampedViewPly] ?? null,
      viewMoveInfo: lineTimeline.moveInfos[clampedViewPly] ?? null,
      expectedMove: lineTimeline.expectedAtPly[clampedPly] ?? null,
      playedMoves: lineTimeline.playedMovesAll.slice(0, clampedPly),
    };
  }, [lineTimeline, ply, viewPly]);

  const isReviewingPast =
    mode === 'learn' || mode === 'drill' || mode === 'srs'
      ? viewPly < ply
      : mode === 'sparring'
        ? sparringCursor < sparringHistory.length - 1
        : false;

  // Active FEN across all modes (respects mistake refutation preview and ← / → replay cursor)
  const currentFen = useMemo(() => {
    if (isPreviewingMistake && mistakeAnalysis && mistakePreviewIdx !== null) {
      return mistakeAnalysis.refutationSteps[mistakePreviewIdx]?.fen ?? lineBoardState.viewFen;
    }
    if (mode === 'explorer') {
      return explorerHistory[explorerCursor]?.fen ?? START_FEN;
    }
    if (mode === 'sparring') {
      return (
        sparringHistory[sparringCursor]?.fen ??
        sparringHistory[sparringHistory.length - 1]?.fen ??
        sparringStartFen
      );
    }
    return lineBoardState.viewFen;
  }, [
    isPreviewingMistake,
    mistakeAnalysis,
    mistakePreviewIdx,
    mode,
    explorerHistory,
    explorerCursor,
    sparringHistory,
    sparringCursor,
    sparringStartFen,
    lineBoardState.viewFen,
  ]);

  const currentLastMove = useMemo(() => {
    if (isPreviewingMistake && mistakeAnalysis && mistakePreviewIdx !== null) {
      const st = mistakeAnalysis.refutationSteps[mistakePreviewIdx];
      return st?.from && st?.to ? { from: st.from, to: st.to } : null;
    }
    if (mode === 'explorer') {
      const h = explorerHistory[explorerCursor];
      return h?.from && h?.to ? { from: h.from, to: h.to } : null;
    }
    if (mode === 'sparring') {
      const h = sparringHistory[sparringCursor];
      return h?.from && h?.to ? { from: h.from, to: h.to } : null;
    }
    return lineBoardState.viewLastMove;
  }, [
    isPreviewingMistake,
    mistakeAnalysis,
    mistakePreviewIdx,
    mode,
    explorerHistory,
    explorerCursor,
    sparringHistory,
    sparringCursor,
    lineBoardState.viewLastMove,
  ]);

  // Run Stockfish live analysis ONLY when enabled (never clobbering bot sparring or mistake refutation!)
  const liveAnalysisActiveRef = useRef(false);
  useEffect(() => {
    const shouldAnalyze = engineEnabled && !(mode === 'sparring' && botThinking) && !mistakeLoading;
    if (!shouldAnalyze) {
      if (liveAnalysisActiveRef.current) {
        liveAnalysisActiveRef.current = false;
        if (!botThinking && !mistakeLoading) {
          stockfishEngine.stop();
        }
      }
      return;
    }

    let cancelled = false;
    liveAnalysisActiveRef.current = true;
    const debounceTimer = window.setTimeout(() => {
      if (cancelled) return;
      stockfishEngine
        .analyze(
          currentFen,
          { depth: settings.engineDepth, multiPv: settings.engineMultiPv },
          (ev) => {
            if (!cancelled) setEvaluation(ev);
          }
        )
        .catch(() => {});
    }, 150);

    return () => {
      cancelled = true;
      liveAnalysisActiveRef.current = false;
      window.clearTimeout(debounceTimer);
      stockfishEngine.stop();
    };
  }, [engineEnabled, currentFen, settings.engineDepth, settings.engineMultiPv, mode, botThinking, mistakeLoading]);

  // Immediately free Stockfish WASM worker RAM when leaving the training session
  useEffect(() => {
    return () => {
      stockfishEngine.terminate();
      if (replayTimerRef.current) window.clearTimeout(replayTimerRef.current);
      if (mistakePreviewTimerRef.current) window.clearTimeout(mistakePreviewTimerRef.current);
    };
  }, []);

  // Reset state cleanly when moving to next line in queue
  const loadQueueIndex = useCallback((nextIdx: number, list: SessionQueueItem[]) => {
    const item = list[nextIdx];
    if (replayTimerRef.current) window.clearTimeout(replayTimerRef.current);
    clearMistakeState();
    setQueueIdx(nextIdx);
    setPly(0);
    setViewPly(0);
    setLineMistakes(0);
    setHintLevel(0);
    setLineCompleted(false);
    setBadge(null);
    if (item) {
      setCoachBanner({
        tone: item.isRetry ? 'info' : 'neutral',
        title: item.isRetry ? `${t.retryPrefix} ${item.line.name}` : item.line.name,
        body: item.line.summary,
      });
    }
  }, [t.retryPrefix, clearMistakeState]);

  const startMistakePreview = useCallback(
    (analysis: MistakeAnalysisResult, targetStep?: number) => {
      if (mistakePreviewTimerRef.current) {
        window.clearTimeout(mistakePreviewTimerRef.current);
        mistakePreviewTimerRef.current = null;
      }
      if (typeof targetStep === 'number') {
        const clamped = Math.max(0, Math.min(analysis.refutationSteps.length - 1, targetStep));
        setMistakePreviewIdx(clamped);
        soundEngine.playMove();
        return;
      }
      // Show the wrong move first, then smoothly glide Stockfish's punishment reply!
      setMistakePreviewIdx(1);
      soundEngine.playMove();
      if (analysis.refutationSteps.length > 2) {
        mistakePreviewTimerRef.current = window.setTimeout(() => {
          setMistakePreviewIdx(2);
          soundEngine.playCapture();
        }, 480);
      }
    },
    []
  );

  const analyzeWrongMove = useCallback(
    (
      beforeFen: string,
      afterFen: string,
      wrongMove: { san: string; from: string; to: string; piece: string },
      expectedSan: string,
      playerColor: PieceColor
    ) => {
      const reqId = ++mistakeReqRef.current;
      if (mistakePreviewTimerRef.current) {
        window.clearTimeout(mistakePreviewTimerRef.current);
        mistakePreviewTimerRef.current = null;
      }
      setMistakePreviewIdx(null);
      setMistakeAnalysis(null);
      setMistakeLoading(formatSan(wrongMove.san, settings.notation));

      (async () => {
        try {
          const afterEval = await stockfishEngine.evaluateOnce(afterFen, { depth: 11 });
          if (reqId !== mistakeReqRef.current || !afterEval) {
            if (reqId === mistakeReqRef.current) setMistakeLoading(null);
            return;
          }
          const cachedBefore =
            evaluation && evaluation.fen === beforeFen && evaluation.lines.length > 0
              ? evaluation
              : await stockfishEngine.evaluateOnce(beforeFen, { depth: 10 });
          if (reqId !== mistakeReqRef.current) return;

          const result = buildMistakeAnalysis({
            beforeFen,
            afterFen,
            wrongMove,
            expectedSan,
            playerColor,
            beforeEval: cachedBefore,
            afterEval,
            language: lang,
            notation: settings.notation,
          });
          setMistakeAnalysis(result);
          setMistakeLoading(null);
        } catch {
          if (reqId === mistakeReqRef.current) setMistakeLoading(null);
        }
      })();
    },
    [evaluation, lang, settings.notation]
  );

  // Initialize coach banner on first load or language change at ply 0
  useEffect(() => {
    if (activeItem && ply === 0 && !lineCompleted) {
      setCoachBanner({
        tone: activeItem.isRetry ? 'info' : 'neutral',
        title: activeItem.isRetry
          ? `${t.retryPrefix} ${activeItem.line.name}`
          : activeItem.line.name,
        body: activeItem.line.summary,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeItem?.line.id, activeItem?.line.name, queueIdx, lang]);

  // Opponent auto-move effect for Learn / Drill / SRS (pauses while user is inspecting past moves with ←)
  useEffect(() => {
    if (mode !== 'learn' && mode !== 'drill' && mode !== 'srs') return;
    if (sessionFinished || lineCompleted || !activeItem || isReviewingPast) return;
    if (ply >= activeItem.line.moves.length) return;
    if (lineBoardState.turn === activeColor) return;

    const timer = window.setTimeout(() => {
      const expected = lineBoardState.expectedMove;
      if (!expected) return;

      const probe = new Chess(lineBoardState.fen);
      const played = probe.move(expected.san);
      if (!played) return;

      playMoveSound(played);
      setBadge(null);
      setHintLevel(0);

      const nextPly = ply + 1;
      setPly(nextPly);
      setViewPly(nextPly);

      setCoachBanner({
        tone: 'neutral',
        title: t.rivalPlayed(formatSan(played.san, settings.notation)),
        body: expected.comment ?? t.rivalDefaultBody,
      });

      if (nextPly >= activeItem.line.moves.length) {
        finishCurrentLine(lineMistakes);
      }
    }, 560);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, sessionFinished, lineCompleted, isReviewingPast, activeItem, ply, lineBoardState.turn, activeColor]);

  const finishCurrentLine = useCallback(
    (mistakesOnThisLine: number) => {
      if (!activeItem) return;
      setLineCompleted(true);
      soundEngine.playCorrect();

      const xpForLine = mode === 'learn' ? 15 : mistakesOnThisLine === 0 ? 25 : 10;
      setEarnedXp((prev) => prev + xpForLine);

      onRecordLineComplete(
        activeItem.courseId,
        activeItem.lessonId,
        activeItem.line.id,
        mistakesOnThisLine,
        xpForLine
      );

      // Duolingo mistake re-queue in drill/srs mode!
      if ((mode === 'drill' || mode === 'srs') && mistakesOnThisLine > 0) {
        setQueue((prev) => [...prev, { ...activeItem, isRetry: true }]);
        setCoachBanner({
          tone: 'info',
          title: t.lineCompletedMistakesTitle(xpForLine),
          body: t.lineCompletedMistakesBody(mistakesOnThisLine),
        });
      } else {
        setCoachBanner({
          tone: 'success',
          title: t.lineMasteredTitle(xpForLine),
          body: t.lineMasteredBody,
        });
      }
    },
    [activeItem, mode, onRecordLineComplete, t]
  );

  const advanceToNextLine = useCallback(() => {
    if (queueIdx + 1 < queue.length) {
      loadQueueIndex(queueIdx + 1, queue);
    } else {
      setSessionFinished(true);
      soundEngine.playLessonComplete();
      const totalAttempts = totalCorrect + totalMistakes;
      const accuracy = totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : 100;
      if (lesson && (mode === 'learn' || mode === 'drill')) {
        const bonus = lesson.xpReward;
        setEarnedXp((prev) => prev + bonus);
        onRecordLessonComplete(lesson.id, mode, accuracy, bonus);
      }
    }
  }, [queueIdx, queue, loadQueueIndex, totalCorrect, totalMistakes, lesson, mode, onRecordLessonComplete]);

  // Optional auto-advance after finishing a line
  useEffect(() => {
    if (!lineCompleted || !autoAdvance || sessionFinished) return;
    const t = window.setTimeout(() => advanceToNextLine(), 1100);
    return () => window.clearTimeout(t);
  }, [lineCompleted, autoAdvance, sessionFinished, advanceToNextLine]);

  // Handle player move on the board in Learn / Drill / SRS / Explorer / Sparring
  const handleTrainingMove = useCallback((from: string, to: string, promotion?: string) => {
    if (mode === 'explorer') {
      const chess = new Chess(currentFen);
      const played = chess.move({ from, to, promotion: promotion ?? 'q' });
      if (!played) return false;
      playMoveSound(played);
      const sliced = explorerHistory.slice(0, explorerCursor + 1);
      setExplorerHistory([
        ...sliced,
        { fen: chess.fen(), san: played.san, from: played.from, to: played.to },
      ]);
      setExplorerCursor(sliced.length);
      return true;
    }

    if (mode === 'sparring') {
      if (botThinking || isReviewingPast) return false;
      const chess = new Chess(currentFen);
      if (chess.turn() !== activeColor) return false;
      const played = chess.move({ from, to, promotion: promotion ?? 'q' });
      if (!played) return false;
      playMoveSound(played);
      setSparringHistory((prev) => {
        const next = [
          ...prev,
          { fen: chess.fen(), san: played.san, from: played.from, to: played.to },
        ];
        setSparringCursor(next.length - 1);
        return next;
      });
      return true;
    }

    // Learn / Drill / SRS move validation
    if (!activeItem || lineCompleted || sessionFinished || isReviewingPast) return false;
    if (lineBoardState.turn !== activeColor) return false;

    const expected = lineBoardState.expectedMove;
    if (!expected) return false;

    const probe = new Chess(lineBoardState.fen);
    const played = probe.move({ from, to, promotion: promotion ?? 'q' });
    if (!played) return false;

    if (played.san === expected.san) {
      clearMistakeState();
      playMoveSound(played);
      setBadge({ square: played.to, kind: 'correct' });
      setHintLevel(0);
      setTotalCorrect((c) => c + 1);
      setCombo((c) => {
        const next = c + 1;
        setMaxCombo((m) => Math.max(m, next));
        return next;
      });

      const nextPly = ply + 1;
      setPly(nextPly);
      setViewPly(nextPly);

      setCoachBanner({
        tone: 'success',
        title: t.exactMoveTitle(formatSan(played.san, settings.notation)),
        body: expected.comment ?? t.exactMoveFallback,
      });

      if (nextPly >= activeItem.line.moves.length) {
        finishCurrentLine(lineMistakes);
      }
      return true;
    }

    // Check if it belongs to ANOTHER valid variation in the same course!
    const fenKey = normalizeFenKey(lineBoardState.fen);
    const altMoves = courseRepertoireMap.get(fenKey);
    if (altMoves && altMoves.has(played.san)) {
      clearMistakeState();
      soundEngine.playMove();
      setBadge({ square: played.to, kind: 'hint' });
      setCoachBanner({
        tone: 'info',
        title: t.altMoveTitle(formatSan(played.san, settings.notation)),
        body: t.altMoveBody,
      });
      return false;
    }

    // Wrong move! Trigger automatic Stockfish refutation analysis
    soundEngine.playWrong();
    setBadge({ square: to, kind: 'wrong' });
    setShakeKey((k) => k + 1);
    setCombo(0);

    if (mode !== 'learn') {
      setTotalMistakes((m) => m + 1);
      setLineMistakes((m) => m + 1);
      if (settings.challengeHearts && !unlimitedHeartsOverride) {
        setHearts((h) => Math.max(0, h - 1));
      }
    }

    setCoachBanner({
      tone: 'error',
      title: t.wrongMoveTitle(formatSan(played.san, settings.notation)),
      body:
        mode === 'learn'
          ? t.wrongMoveLearnBody(formatSan(expected.san, settings.notation))
          : t.wrongMoveDrillBody,
    });

    analyzeWrongMove(
      lineBoardState.fen,
      probe.fen(),
      { san: played.san, from: played.from, to: played.to, piece: played.piece },
      expected.san,
      activeColor
    );
    return false;
  }, [
    mode,
    currentFen,
    explorerHistory,
    explorerCursor,
    botThinking,
    isReviewingPast,
    activeColor,
    activeItem,
    lineCompleted,
    sessionFinished,
    lineBoardState,
    ply,
    settings.notation,
    settings.challengeHearts,
    unlimitedHeartsOverride,
    finishCurrentLine,
    lineMistakes,
    courseRepertoireMap,
    clearMistakeState,
    analyzeWrongMove,
    t,
  ]);

  // Unified move navigation controls (← / → / Home / End / Replay last move) across ALL modes!
  const stepBack = useCallback(() => {
    if (replayTimerRef.current) window.clearTimeout(replayTimerRef.current);
    if (isPreviewingMistake && mistakeAnalysis && mistakePreviewIdx !== null) {
      if (mistakePreviewIdx > 0) {
        setMistakePreviewIdx(mistakePreviewIdx - 1);
        soundEngine.playMove();
      }
      return;
    }
    if (mode === 'explorer') {
      if (explorerCursor > 0) {
        setExplorerCursor((c) => Math.max(0, c - 1));
        soundEngine.playMove();
      }
      return;
    }
    if (mode === 'sparring') {
      if (sparringCursor > 0) {
        setSparringCursor((c) => Math.max(0, c - 1));
        soundEngine.playMove();
      }
      return;
    }
    if (viewPly > 0) {
      setBadge(null);
      setViewPly((v) => Math.max(0, v - 1));
      soundEngine.playMove();
    }
  }, [isPreviewingMistake, mistakeAnalysis, mistakePreviewIdx, mode, explorerCursor, sparringCursor, viewPly]);

  const stepForward = useCallback(() => {
    if (replayTimerRef.current) window.clearTimeout(replayTimerRef.current);
    if (isPreviewingMistake && mistakeAnalysis && mistakePreviewIdx !== null) {
      if (mistakePreviewIdx < mistakeAnalysis.refutationSteps.length - 1) {
        setMistakePreviewIdx(mistakePreviewIdx + 1);
        soundEngine.playMove();
      }
      return;
    }
    if (mode === 'explorer') {
      if (explorerCursor < explorerHistory.length - 1) {
        setExplorerCursor((c) => Math.min(explorerHistory.length - 1, c + 1));
        soundEngine.playMove();
      }
      return;
    }
    if (mode === 'sparring') {
      if (sparringCursor < sparringHistory.length - 1) {
        setSparringCursor((c) => Math.min(sparringHistory.length - 1, c + 1));
        soundEngine.playMove();
      }
      return;
    }

    if (viewPly < ply) {
      const nextV = viewPly + 1;
      setViewPly(nextV);
      const mv = lineBoardState.playedMoves[nextV - 1];
      if (mv) playMoveSound(mv);
      else soundEngine.playMove();
      return;
    }

    // In Learn mode at the live ply, pressing → smoothly plays the next teaching move!
    if (mode === 'learn' && !lineCompleted && lineBoardState.expectedMove && lineBoardState.turn === activeColor) {
      handleTrainingMove(
        lineBoardState.expectedMove.from,
        lineBoardState.expectedMove.to,
        lineBoardState.expectedMove.promotion
      );
    }
  }, [
    isPreviewingMistake,
    mistakeAnalysis,
    mistakePreviewIdx,
    mode,
    explorerCursor,
    explorerHistory.length,
    sparringCursor,
    sparringHistory.length,
    viewPly,
    ply,
    lineBoardState,
    lineCompleted,
    activeColor,
    handleTrainingMove,
  ]);

  const jumpStart = useCallback(() => {
    if (replayTimerRef.current) window.clearTimeout(replayTimerRef.current);
    if (isPreviewingMistake) {
      setMistakePreviewIdx(0);
      soundEngine.playMove();
      return;
    }
    if (mode === 'explorer') setExplorerCursor(0);
    else if (mode === 'sparring') setSparringCursor(0);
    else {
      setBadge(null);
      setViewPly(0);
    }
    soundEngine.playMove();
  }, [isPreviewingMistake, mode]);

  const jumpLatest = useCallback(() => {
    if (replayTimerRef.current) window.clearTimeout(replayTimerRef.current);
    if (isPreviewingMistake) {
      setMistakePreviewIdx(null);
      soundEngine.playMove();
      return;
    }
    if (mode === 'explorer') setExplorerCursor(explorerHistory.length - 1);
    else if (mode === 'sparring') setSparringCursor(sparringHistory.length - 1);
    else setViewPly(ply);
    soundEngine.playMove();
  }, [isPreviewingMistake, mode, explorerHistory.length, sparringHistory.length, ply]);

  // Replays the most recent move smoothly (steps back 1 ply, then glides forward!)
  const replayLastMove = useCallback(() => {
    if (replayTimerRef.current) window.clearTimeout(replayTimerRef.current);
    if (mode === 'explorer') {
      if (explorerCursor <= 0) return;
      const target = explorerCursor;
      setExplorerCursor(target - 1);
      replayTimerRef.current = window.setTimeout(() => {
        setExplorerCursor(target);
        soundEngine.playMove();
      }, 340);
      return;
    }
    if (mode === 'sparring') {
      const target = sparringHistory.length - 1;
      if (target <= 0) return;
      setSparringCursor(target - 1);
      replayTimerRef.current = window.setTimeout(() => {
        setSparringCursor(target);
        soundEngine.playMove();
      }, 340);
      return;
    }
    if (ply <= 0) return;
    setBadge(null);
    setViewPly(ply - 1);
    replayTimerRef.current = window.setTimeout(() => {
      setViewPly(ply);
      const mv = lineBoardState.playedMoves[ply - 1];
      if (mv) playMoveSound(mv);
      else soundEngine.playMove();
    }, 340);
  }, [mode, explorerCursor, sparringHistory.length, ply, lineBoardState.playedMoves]);

  // Keyboard shortcuts across ALL modes: ← / → / Home / End / R (replay) / H (hint) / Space-Enter (next line)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (sessionFinished) return;

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepBack();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepForward();
      } else if (e.key === 'Home') {
        e.preventDefault();
        jumpStart();
      } else if (e.key === 'End') {
        e.preventDefault();
        jumpLatest();
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        replayLastMove();
      } else if (e.key === 'Escape' && isPreviewingMistake) {
        e.preventDefault();
        setMistakePreviewIdx(null);
      } else if ((e.key === 'Enter' || e.key === ' ') && lineCompleted) {
        e.preventDefault();
        advanceToNextLine();
      } else if ((e.key === 'h' || e.key === 'H') && (mode === 'drill' || mode === 'srs') && !lineCompleted) {
        setHintLevel((prev) => (prev < 2 ? ((prev + 1) as 1 | 2) : 2));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    sessionFinished,
    lineCompleted,
    isPreviewingMistake,
    mode,
    stepBack,
    stepForward,
    jumpStart,
    jumpLatest,
    replayLastMove,
    advanceToNextLine,
  ]);

  // Bot move trigger for Sparring mode (always cleans up botThinking so it never gets stuck!)
  const sparringLatestFen = sparringHistory[sparringHistory.length - 1]?.fen ?? sparringStartFen;
  useEffect(() => {
    if (mode !== 'sparring') {
      setBotThinking(false);
      return;
    }
    const chess = new Chess(sparringLatestFen);
    if (chess.isGameOver() || chess.turn() === activeColor) {
      setBotThinking(false);
      return;
    }

    let cancelled = false;
    setBotThinking(true);

    const timer = window.setTimeout(async () => {
      try {
        const uci = await stockfishEngine.getBotMove(sparringLatestFen, {
          elo: settings.botElo,
        });
        if (cancelled) return;
        if (!uci || uci.length < 4) return;

        const nextChess = new Chess(sparringLatestFen);
        const played = nextChess.move({
          from: uci.slice(0, 2),
          to: uci.slice(2, 4),
          promotion: uci.length >= 5 ? uci[4] : undefined,
        });
        if (!played) return;
        playMoveSound(played);
        setSparringHistory((prev) => {
          const next = [
            ...prev,
            { fen: nextChess.fen(), san: played.san, from: played.from, to: played.to },
          ];
          setSparringCursor(next.length - 1);
          return next;
        });
      } finally {
        if (!cancelled) setBotThinking(false);
      }
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      setBotThinking(false);
    };
  }, [mode, sparringLatestFen, activeColor, settings.botElo]);

  // Launch Explorer preserving the current drill/learn position!
  const enterExplorerFromCurrentPosition = () => {
    clearMistakeState();
    setBotThinking(false);
    if ((mode === 'learn' || mode === 'drill' || mode === 'srs') && activeItem && ply > 0) {
      const chess = new Chess(activeItem.line.startFen);
      const hist: Array<{ fen: string; san?: string; from?: string; to?: string; comment?: string }> = [
        { fen: chess.fen() },
      ];
      for (let i = 0; i < Math.min(ply, activeItem.line.moves.length); i++) {
        const m = activeItem.line.moves[i];
        const played = chess.move(m.san);
        if (!played) break;
        hist.push({
          fen: chess.fen(),
          san: played.san,
          from: played.from,
          to: played.to,
          comment: m.comment,
        });
      }
      setExplorerHistory(hist);
      setExplorerCursor(hist.length - 1);
    }
    setMode('explorer');
    onSwitchMode('explorer');
    setEngineEnabled(true);
  };

  // Launch sparring directly from current board position!
  const enterSparringFromCurrentPosition = () => {
    const startFen = isPreviewingMistake ? lineBoardState.viewFen : currentFen;
    clearMistakeState();
    setBotThinking(false);
    setSparringStartFen(startFen);
    setSparringHistory([{ fen: startFen }]);
    setSparringCursor(0);
    setEngineEnabled(false);
    setMode('sparring');
    onSwitchMode('sparring');
  };

  // Jump to any node in Explorer move tree
  const jumpToTreePath = (pathNodes: MoveTreeNode[]) => {
    const hist: Array<{ fen: string; san?: string; from?: string; to?: string; comment?: string }> = [
      { fen: courseTree.fen },
    ];
    for (const node of pathNodes) {
      hist.push({
        fen: node.fen,
        san: node.san,
        from: node.from,
        to: node.to,
        comment: node.comment,
      });
    }
    setExplorerHistory(hist);
    setExplorerCursor(hist.length - 1);
    soundEngine.playMove();
  };

  // Primitive best-move string so ChessBoard doesn't re-render on Stockfish depth/score/nps ticks!
  const engineBestMoveUci =
    engineEnabled && showEngineArrow && evaluation?.bestMoveUci && evaluation.bestMoveUci.length >= 4
      ? evaluation.bestMoveUci
      : null;

  // Compute arrows to render on board (respecting mistake preview and ←/→ replay inspection)
  const boardArrows = useMemo<BoardArrow[]>(() => {
    if (isPreviewingMistake && mistakeAnalysis && mistakePreviewIdx !== null) {
      const nextStep = mistakeAnalysis.refutationSteps[mistakePreviewIdx + 1];
      if (nextStep?.from && nextStep?.to) {
        return [{ from: nextStep.from, to: nextStep.to, color: 'red' }];
      }
      return [];
    }

    const list: BoardArrow[] = [];

    if (!isReviewingPast) {
      if (mode === 'learn' && showLearnArrow && lineBoardState.expectedMove && lineBoardState.turn === activeColor) {
        list.push({
          from: lineBoardState.expectedMove.from,
          to: lineBoardState.expectedMove.to,
          color: 'green',
        });
      }

      if ((mode === 'drill' || mode === 'srs') && hintLevel === 2 && lineBoardState.expectedMove && lineBoardState.turn === activeColor) {
        list.push({
          from: lineBoardState.expectedMove.from,
          to: lineBoardState.expectedMove.to,
          color: 'green',
        });
      }
    }

    // Show pedagogical arrows attached to the currently viewed move
    if ((mode === 'learn' || mode === 'drill' || mode === 'srs') && lineBoardState.viewMoveInfo?.arrows) {
      list.push(...lineBoardState.viewMoveInfo.arrows);
    }

    // Engine best move arrow
    if (engineBestMoveUci) {
      const from = engineBestMoveUci.slice(0, 2);
      const to = engineBestMoveUci.slice(2, 4);
      list.push({ from, to, color: 'blue' });
    }

    return list;
  }, [
    isPreviewingMistake,
    mistakeAnalysis,
    mistakePreviewIdx,
    mode,
    isReviewingPast,
    showLearnArrow,
    hintLevel,
    lineBoardState,
    activeColor,
    engineBestMoveUci,
  ]);

  const hintSquare =
    (mode === 'drill' || mode === 'srs') &&
    hintLevel === 1 &&
    lineBoardState.expectedMove &&
    lineBoardState.turn === activeColor
      ? lineBoardState.expectedMove.from
      : null;

  const isOutOfHearts =
    (mode === 'drill' || mode === 'srs') &&
    settings.challengeHearts &&
    !unlimitedHeartsOverride &&
    hearts <= 0;

  const progressPct =
    queue.length > 0
      ? Math.min(100, Math.round(((queueIdx + (lineCompleted ? 1 : 0)) / queue.length) * 100))
      : 0;

  const sparringStatus = useMemo(() => {
    if (mode !== 'sparring') return null;
    const chess = new Chess(sparringLatestFen);
    if (chess.isCheckmate()) {
      return t.checkmateMsg(chess.turn() !== 'w');
    }
    if (chess.isDraw()) return t.drawMsg;
    return null;
  }, [mode, sparringLatestFen, t]);

  // Recursive Explorer tree renderer
  const renderMoveTree = (node: MoveTreeNode, pathSoFar: MoveTreeNode[], depth = 0): React.ReactNode => {
    if (node.children.length === 0) return null;

    return (
      <div className={depth > 0 ? 'ml-3 pl-2.5 border-l border-white/10 space-y-1.5 mt-1' : 'space-y-1.5'}>
        {node.children.map((child, idx) => {
          const nextPath = [...pathSoFar, child];
          const isCurrentNode = currentFen === child.fen;
          const isBranch = idx > 0;
          return (
            <div key={child.id}>
              <div className="flex items-start gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => jumpToTreePath(nextPath)}
                  className={`px-2 py-0.5 rounded-lg text-xs font-mono-chess font-bold transition cursor-pointer ${
                    isCurrentNode
                      ? 'bg-indigo-600 text-white shadow'
                      : isBranch
                        ? 'bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25 border border-emerald-500/20'
                        : 'bg-slate-800/80 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  <span className="text-slate-400 mr-1 font-normal">
                    {getMoveNumberLabel(child.ply - 1)}
                  </span>
                  {formatSan(child.san, settings.notation)}
                </button>
                {isBranch && (
                  <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-300">
                    {t.subvariationBadge}
                  </span>
                )}
                {child.comment && isCurrentNode && (
                  <span className="text-[11px] text-indigo-200 bg-indigo-500/15 border border-indigo-400/25 rounded-lg px-2 py-1 mt-0.5 block w-full">
                    {child.comment}
                  </span>
                )}
              </div>
              {renderMoveTree(child, nextPath, child.children.length > 1 || isBranch ? depth + 1 : depth)}
            </div>
          );
        })}
      </div>
    );
  };

  // Victory / Session Complete Screen!
  if (sessionFinished) {
    const totalAttempts = totalCorrect + totalMistakes;
    const accuracy = totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : 100;
    const earnedStars = mode === 'learn' ? 1 : accuracy >= 95 ? 3 : accuracy >= 80 ? 2 : 1;

    return (
      <main className="max-w-2xl mx-auto px-4 py-10">
        <div className="rounded-3xl bg-gradient-to-b from-[#17203A] to-[#111728] border border-indigo-400/30 p-7 sm:p-9 text-center shadow-2xl space-y-6">
          <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-amber-400 to-amber-500 text-slate-950 mx-auto flex items-center justify-center shadow-xl shadow-amber-500/25 animate-badge-pop">
            <Trophy className="w-10 h-10" />
          </div>

          <div className="space-y-2">
            <div className="flex justify-center gap-1.5">
              {[1, 2, 3].map((s) => (
                <Star
                  key={s}
                  className={`w-7 h-7 ${
                    s <= earnedStars ? 'text-amber-400 fill-amber-400' : 'text-slate-700'
                  }`}
                />
              ))}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
              {mode === 'learn' ? t.victoryLearnTitle : t.victoryDrillTitle}
            </h1>
            <p className="text-sm text-slate-300">{sessionTitle}</p>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-2xl bg-slate-900/80 border border-white/8 p-4">
              <div className="text-2xl font-extrabold text-emerald-400">{accuracy}%</div>
              <div className="text-[11px] font-bold text-slate-400 mt-1">{t.accuracyLabel}</div>
            </div>
            <div className="rounded-2xl bg-slate-900/80 border border-white/8 p-4">
              <div className="text-2xl font-extrabold text-amber-400">+{earnedXp}</div>
              <div className="text-[11px] font-bold text-slate-400 mt-1">{t.xpEarnedLabel}</div>
            </div>
            <div className="rounded-2xl bg-slate-900/80 border border-white/8 p-4">
              <div className="text-2xl font-extrabold text-indigo-400">x{maxCombo}</div>
              <div className="text-[11px] font-bold text-slate-400 mt-1">{t.bestStreakLabel}</div>
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-3 pt-2">
            {mode === 'learn' && lesson && (
              <button
                type="button"
                onClick={() => {
                  const shuffled = shuffleDrillQueue(
                    initialQueue,
                    (q) => q.line.id,
                    initialQueue[0]?.line.id
                  );
                  setSessionFinished(false);
                  setMode('drill');
                  onSwitchMode('drill');
                  setQueue(shuffled);
                  setTotalCorrect(0);
                  setTotalMistakes(0);
                  setCombo(0);
                  setMaxCombo(0);
                  setHearts(3);
                  loadQueueIndex(0, shuffled);
                }}
                className="btn-3d px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-extrabold shadow-[0_4px_0_0_#047857] flex items-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                {t.doDrillNowBtn}
              </button>
            )}
            {onNextLesson && mode !== 'learn' && (
              <button
                type="button"
                onClick={onNextLesson}
                className="btn-3d px-6 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-extrabold shadow-[0_4px_0_0_#3730a3] flex items-center gap-2 cursor-pointer"
              >
                {t.nextLessonBtn}
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                const nextList =
                  mode === 'drill' || mode === 'srs'
                    ? shuffleDrillQueue(initialQueue, (q) => q.line.id, queue[0]?.line.id)
                    : initialQueue;
                setSessionFinished(false);
                setQueue(nextList);
                setTotalCorrect(0);
                setTotalMistakes(0);
                setCombo(0);
                setMaxCombo(0);
                setEarnedXp(0);
                setHearts(3);
                loadQueueIndex(0, nextList);
              }}
              className="px-5 py-3 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-bold border border-white/10 flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              {t.repeatSessionBtn}
            </button>
            <button
              type="button"
              onClick={onExit}
              className="px-5 py-3 rounded-2xl bg-slate-900 hover:bg-slate-800 text-slate-300 text-sm font-bold border border-white/10 cursor-pointer"
            >
              {t.backToPathBtn}
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-5 space-y-4">
      {/* Top Session Bar (Duolingo Progress Bar + Mode Pills) */}
      <div className="rounded-2xl bg-[#13192B] border border-white/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-lg">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onExit}
            className="p-2 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-300 hover:text-white transition cursor-pointer shrink-0"
            title={t.exitTooltip}
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-indigo-300">
                {t.modes[mode]}
              </span>
              <span className="text-[11px] text-slate-500">·</span>
              <span className="text-xs font-bold text-slate-200 truncate">{sessionTitle}</span>
            </div>
            {(mode === 'learn' || mode === 'drill' || mode === 'srs') && (
              <div className="flex items-center gap-2.5 mt-1.5">
                <div className="w-40 sm:w-64 h-2.5 rounded-full bg-slate-900 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-indigo-400 transition-all duration-300"
                    style={{ width: `${Math.max(5, progressPct)}%` }}
                  />
                </div>
                <span className="text-[11px] font-mono-chess font-bold text-slate-300">
                  {Math.min(queueIdx + 1, queue.length)}/{queue.length}
                </span>
                {(mode === 'drill' || mode === 'srs') && queue.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      const reshuffled = shuffleDrillQueue(
                        initialQueue,
                        (q) => q.line.id,
                        activeItem?.line.id
                      );
                      setQueue(reshuffled);
                      loadQueueIndex(0, reshuffled);
                    }}
                    title={t.shuffleOrderBtn}
                    className="px-2 py-0.5 rounded-lg bg-emerald-500/12 hover:bg-emerald-500/22 border border-emerald-400/25 text-emerald-300 text-[10px] font-bold flex items-center gap-1 transition cursor-pointer"
                  >
                    <Shuffle className="w-3 h-3" />
                    <span className="hidden sm:inline">{t.shuffleBadge}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right HUD: Combo, Hearts, Mode switcher */}
        <div className="flex items-center gap-2 flex-wrap">
          {(mode === 'drill' || mode === 'srs') && (
            <>
              {combo >= 2 && (
                <div className="px-2.5 py-1 rounded-xl bg-amber-500/15 border border-amber-400/30 text-amber-300 text-xs font-extrabold flex items-center gap-1 animate-badge-pop">
                  <Flame className="w-3.5 h-3.5 fill-amber-400" />
                  {t.combo(combo)}
                </div>
              )}

              {settings.challengeHearts && !unlimitedHeartsOverride && (
                <div className="flex items-center gap-0.5 px-2.5 py-1 rounded-xl bg-rose-500/10 border border-rose-500/20">
                  {[1, 2, 3].map((h) => (
                    <Heart
                      key={h}
                      className={`w-4 h-4 transition ${
                        h <= hearts
                          ? 'text-rose-500 fill-rose-500'
                          : 'text-slate-700'
                      }`}
                    />
                  ))}
                </div>
              )}

              <div className="px-2.5 py-1 rounded-xl bg-indigo-500/15 border border-indigo-400/25 text-indigo-200 text-xs font-extrabold flex items-center gap-1">
                <Zap className="w-3.5 h-3.5 fill-indigo-400 text-indigo-400" />+{earnedXp} XP
              </div>
            </>
          )}

          {/* Quick mode switcher tabs */}
          <div className="flex bg-slate-900/90 p-1 rounded-xl border border-white/8">
            <button
              type="button"
              onClick={() => {
                clearMistakeState();
                setBotThinking(false);
                setMode('learn');
                onSwitchMode('learn');
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                mode === 'learn' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {t.tabs.learn}
            </button>
            <button
              type="button"
              onClick={() => {
                clearMistakeState();
                setBotThinking(false);
                setEngineEnabled(false);
                if (mode !== 'drill' && mode !== 'srs') {
                  const shuffled = shuffleDrillQueue(
                    initialQueue,
                    (q) => q.line.id,
                    activeItem?.line.id ?? initialQueue[0]?.line.id
                  );
                  setQueue(shuffled);
                  loadQueueIndex(0, shuffled);
                }
                setMode('drill');
                onSwitchMode('drill');
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                mode === 'drill' || mode === 'srs'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {t.tabs.drill}
            </button>
            <button
              type="button"
              onClick={enterExplorerFromCurrentPosition}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                mode === 'explorer' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {t.tabs.explorer}
            </button>
            <button
              type="button"
              onClick={enterSparringFromCurrentPosition}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                mode === 'sparring' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              {t.tabs.sparring}
            </button>
          </div>
        </div>
      </div>

      {/* Main Workspace Grid: Board + EvalBar (Left) | Coach + Controls + Stockfish (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Eval Bar + Interactive Chessboard */}
        <div className="lg:col-span-7 flex justify-center">
          <div className="w-full max-w-[610px] flex gap-2.5 items-stretch">
            {/* Eval Bar shown whenever Stockfish is ON */}
            {engineEnabled && (
              <EvalBar
                evaluation={evaluation}
                orientation={orientation}
                active={engineEnabled}
                language={lang}
              />
            )}

            <div className="flex-1 space-y-2.5">
              {/* Opponent Bar */}
              <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-[#13192B] border border-white/8 text-xs">
                <div className="flex items-center gap-2 font-bold text-slate-200">
                  <span
                    className={`w-3 h-3 rounded-full border ${
                      orientation === 'w'
                        ? 'bg-slate-800 border-slate-400'
                        : 'bg-slate-100 border-slate-400'
                    }`}
                  />
                  {mode === 'sparring'
                    ? `Stockfish Bot (~${settings.botElo} Elo)`
                    : t.opponentLabel(orientation !== 'w')}
                  {mode === 'sparring' && botThinking && (
                    <span className="text-[11px] text-amber-300 animate-pulse">{t.thinking}</span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setFlipped((f) => !f)}
                  className="text-[11px] font-semibold text-slate-400 hover:text-white transition cursor-pointer"
                >
                  {t.flipBoard}
                </button>
              </div>

              {/* Board wrapper with out-of-hearts overlay */}
              <div className="relative">
                <ChessBoard
                  fen={currentFen}
                  orientation={orientation}
                  theme={settings.boardTheme}
                  language={lang}
                  interactive={
                    !isOutOfHearts &&
                    !lineCompleted &&
                    !sparringStatus &&
                    !isReviewingPast &&
                    !isPreviewingMistake
                  }
                  allowedColor={mode === 'explorer' ? 'both' : activeColor}
                  lastMove={currentLastMove}
                  arrows={boardArrows}
                  hintSquare={isReviewingPast || isPreviewingMistake ? null : hintSquare}
                  badge={
                    isPreviewingMistake && mistakeAnalysis && mistakePreviewIdx === 1
                      ? { square: mistakeAnalysis.wrongTo, kind: 'wrong' }
                      : (mode === 'learn' || mode === 'drill' || mode === 'srs') &&
                          !isReviewingPast &&
                          !isPreviewingMistake
                        ? badge
                        : null
                  }
                  shakeKey={shakeKey}
                  onMove={handleTrainingMove}
                />

                {isOutOfHearts && (
                  <div className="absolute inset-0 z-40 rounded-2xl bg-slate-950/90 flex items-center justify-center p-6">
                    <div className="max-w-sm rounded-3xl bg-[#151D33] border border-rose-400/30 p-6 text-center space-y-4 shadow-2xl">
                      <Heart className="w-10 h-10 text-rose-500 mx-auto" />
                      <h3 className="text-lg font-extrabold text-white">{t.outOfHeartsTitle}</h3>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        {t.outOfHeartsBody}
                      </p>
                      <div className="flex flex-col gap-2">
                        <button
                          type="button"
                          onClick={() => setUnlimitedHeartsOverride(true)}
                          className="btn-3d w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold shadow-[0_3px_0_0_#047857] cursor-pointer"
                        >
                          {t.continueUnlimitedBtn}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setHearts(3);
                            loadQueueIndex(queueIdx, queue);
                          }}
                          className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
                        >
                          {t.retryVariationBtn}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Player Bar + Move Replay Controls (⏮ ◀ ▶ ⏭ + Repetir) */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#13192B] border border-white/8 text-xs">
                <div className="flex items-center gap-2 font-bold text-white">
                  <span
                    className={`w-3 h-3 rounded-full border ${
                      orientation === 'w'
                        ? 'bg-slate-100 border-slate-400'
                        : 'bg-slate-800 border-slate-400'
                    }`}
                  />
                  {t.youLabel(orientation === 'w')}
                </div>

                {/* Tactile ← / → playback toolbar */}
                {(() => {
                  const canBack = isPreviewingMistake
                    ? (mistakePreviewIdx ?? 0) > 0
                    : mode === 'explorer'
                      ? explorerCursor > 0
                      : mode === 'sparring'
                        ? sparringCursor > 0
                        : viewPly > 0;
                  const canForward = isPreviewingMistake && mistakeAnalysis
                    ? (mistakePreviewIdx ?? 0) < mistakeAnalysis.refutationSteps.length - 1
                    : mode === 'explorer'
                      ? explorerCursor < explorerHistory.length - 1
                      : mode === 'sparring'
                        ? sparringCursor < sparringHistory.length - 1
                        : viewPly < ply || (mode === 'learn' && !lineCompleted && lineBoardState.turn === activeColor);
                  const canReplay = isPreviewingMistake
                    ? false
                    : mode === 'explorer'
                      ? explorerCursor > 0
                      : mode === 'sparring'
                        ? sparringHistory.length > 1
                        : ply > 0;

                  return (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={!canBack}
                        onClick={jumpStart}
                        title={t.replayStartTitle}
                        className="p-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 disabled:opacity-35 text-slate-200 transition cursor-pointer"
                      >
                        <ChevronsLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={!canBack}
                        onClick={stepBack}
                        title={t.replayPrevTitle}
                        className="px-2 py-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 disabled:opacity-35 text-slate-100 font-bold flex items-center gap-0.5 transition cursor-pointer"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={!canForward}
                        onClick={stepForward}
                        title={t.replayNextTitle}
                        className="px-2 py-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 disabled:opacity-35 text-slate-100 font-bold flex items-center gap-0.5 transition cursor-pointer"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={!isReviewingPast && mode !== 'explorer'}
                        onClick={jumpLatest}
                        title={t.replayLatestTitle}
                        className="p-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 disabled:opacity-35 text-slate-200 transition cursor-pointer"
                      >
                        <ChevronsRight className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={!canReplay}
                        onClick={replayLastMove}
                        title={t.replayLastTitle}
                        className="ml-1 px-2.5 py-1.5 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 disabled:opacity-35 text-indigo-200 border border-indigo-400/25 text-[11px] font-bold flex items-center gap-1 transition cursor-pointer"
                      >
                        <History className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">{t.replayBtn}</span>
                      </button>
                    </div>
                  );
                })()}
              </div>

              {/* Mistake refutation preview alert banner */}
              {isPreviewingMistake && mistakeAnalysis && mistakePreviewIdx !== null && (
                <div className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-rose-500/18 border border-rose-400/40 text-xs text-rose-100">
                  <span className="font-semibold">
                    {t.mistakePreviewBanner(
                      formatSan(mistakeAnalysis.wrongSan, settings.notation),
                      mistakePreviewIdx,
                      mistakeAnalysis.refutationSteps.length - 1
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => setMistakePreviewIdx(null)}
                    className="px-2.5 py-1 rounded-lg bg-rose-500 hover:bg-rose-400 text-white font-extrabold text-[11px] shrink-0 transition cursor-pointer"
                  >
                    {t.mistakeExitPreviewBtn}
                  </button>
                </div>
              )}

              {/* Past move review alert banner when user stepped back with ← */}
              {!isPreviewingMistake && isReviewingPast && (
                <div className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-sky-500/15 border border-sky-400/35 text-xs text-sky-100">
                  <span className="font-semibold">
                    {mode === 'sparring'
                      ? t.reviewingSparring(sparringCursor, sparringHistory.length - 1)
                      : t.reviewingLine(viewPly, ply)}
                  </span>
                  <button
                    type="button"
                    onClick={jumpLatest}
                    className="px-2.5 py-1 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-extrabold text-[11px] shrink-0 transition cursor-pointer"
                  >
                    {t.backToTurnBtn}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right: Mode-Specific Panel + Stockfish Engine */}
        <div className="lg:col-span-5 space-y-4">
          {/* LEARN / DRILL / SRS PANEL */}
          {(mode === 'learn' || mode === 'drill' || mode === 'srs') && activeItem && (
            <>
              {/* Coach Feedback Card (automatically displays inspected move explanation when stepping back with ←) */}
              {(() => {
                const displayTone = isReviewingPast ? 'info' : coachBanner.tone;
                const displayTitle = isReviewingPast
                  ? lineBoardState.viewMoveInfo
                    ? t.reviewMoveHeader(
                        lineBoardState.viewMoveInfo.ply,
                        lineBoardState.viewMoveInfo.byColor === activeColor,
                        formatSan(lineBoardState.viewMoveInfo.san, settings.notation)
                      )
                    : t.reviewStartPos
                  : coachBanner.title;
                const displayBody = isReviewingPast
                  ? lineBoardState.viewMoveInfo?.comment ?? t.reviewDefaultBody
                  : coachBanner.body;

                return (
              <div
                className={`rounded-2xl border p-4 shadow-lg space-y-2.5 transition-colors ${
                  displayTone === 'success'
                    ? 'bg-emerald-500/12 border-emerald-400/35'
                    : displayTone === 'error'
                      ? 'bg-rose-500/12 border-rose-400/35'
                      : displayTone === 'info'
                        ? 'bg-sky-500/12 border-sky-400/35'
                        : 'bg-[#13192B] border-white/10'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {displayTone === 'success' ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                    ) : displayTone === 'error' ? (
                      <HelpCircle className="w-5 h-5 text-rose-400 shrink-0" />
                    ) : (
                      <BookOpen className="w-5 h-5 text-indigo-400 shrink-0" />
                    )}
                    <h2 className="text-sm font-extrabold text-white leading-snug">
                      {displayTitle}
                    </h2>
                  </div>
                  <span className="text-[10px] font-mono-chess px-2 py-0.5 rounded-md bg-slate-900/80 text-slate-300 shrink-0">
                    {viewPly}/{activeItem.line.moves.length}
                  </span>
                </div>

                <p className="text-xs text-slate-200 leading-relaxed">{displayBody}</p>

                {/* Automatic Stockfish Mistake Analysis & Refutation Box */}
                {!isReviewingPast && (mistakeLoading || mistakeAnalysis) && (
                  <div
                    data-mistake-analysis="true"
                    className="rounded-xl bg-slate-950/75 border border-rose-400/30 p-3 space-y-2.5"
                  >
                    {mistakeLoading && !mistakeAnalysis ? (
                      <div className="flex items-center gap-2 text-[11px] text-rose-200">
                        <Cpu className="w-3.5 h-3.5 text-rose-400 animate-pulse shrink-0" />
                        <span>{t.mistakeAnalyzing(mistakeLoading)}</span>
                      </div>
                    ) : (
                      mistakeAnalysis && (
                        <>
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-rose-300">
                              <Cpu className="w-3.5 h-3.5 shrink-0" />
                              <span>{t.mistakeHeader}</span>
                            </div>
                            <span
                              className={`text-[11px] font-mono-chess font-extrabold px-2 py-0.5 rounded-md ${
                                mistakeAnalysis.severity === 'blunder'
                                  ? 'bg-rose-500/25 text-rose-200 border border-rose-400/35'
                                  : mistakeAnalysis.severity === 'mistake'
                                    ? 'bg-amber-500/20 text-amber-200 border border-amber-400/30'
                                    : 'bg-slate-800 text-slate-200 border border-white/10'
                              }`}
                            >
                              {mistakeAnalysis.evalLabel}
                            </span>
                          </div>

                          <p className="text-xs text-slate-100 leading-relaxed">
                            {mistakeAnalysis.reason}
                          </p>

                          {mistakeAnalysis.refutationSteps.length > 2 && (
                            <div className="space-y-1.5">
                              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                {t.mistakeContinuationLabel}
                              </div>
                              <div className="flex flex-wrap gap-1">
                                {mistakeAnalysis.refutationSteps.slice(1).map((step, i) => {
                                  const stepIdx = i + 1;
                                  const isSelectedStep = mistakePreviewIdx === stepIdx;
                                  const isWrong = Boolean(step.isMistake);
                                  return (
                                    <button
                                      key={stepIdx}
                                      type="button"
                                      onClick={() => startMistakePreview(mistakeAnalysis, stepIdx)}
                                      className={`px-2 py-0.5 rounded-md text-[11px] font-mono-chess font-bold transition cursor-pointer ${
                                        isSelectedStep
                                          ? 'bg-rose-500 text-white ring-1 ring-rose-300'
                                          : isWrong
                                            ? 'bg-rose-500/20 text-rose-300 border border-rose-400/30 hover:bg-rose-500/30'
                                            : stepIdx === 2
                                              ? 'bg-amber-500/20 text-amber-200 border border-amber-400/30 hover:bg-amber-500/30'
                                              : 'bg-slate-800/90 text-slate-200 hover:bg-slate-700'
                                      }`}
                                    >
                                      {isWrong ? '✕ ' : ''}
                                      {step.san ? formatSan(step.san, settings.notation) : ''}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          <div className="flex flex-wrap items-center gap-2 pt-0.5">
                            {!isPreviewingMistake ? (
                              <button
                                type="button"
                                onClick={() => startMistakePreview(mistakeAnalysis)}
                                className="px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border border-rose-400/35 text-[11px] font-extrabold flex items-center gap-1.5 transition cursor-pointer"
                              >
                                <Play className="w-3 h-3 fill-current" />
                                {t.mistakePreviewBtn}
                              </button>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  disabled={(mistakePreviewIdx ?? 0) <= 0}
                                  onClick={stepBack}
                                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 cursor-pointer"
                                >
                                  <ChevronLeft className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={
                                    (mistakePreviewIdx ?? 0) >=
                                    mistakeAnalysis.refutationSteps.length - 1
                                  }
                                  onClick={stepForward}
                                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 cursor-pointer"
                                >
                                  <ChevronRight className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setMistakePreviewIdx(null)}
                                  className="ml-auto px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-extrabold transition cursor-pointer"
                                >
                                  {t.mistakeExitPreviewBtn}
                                </button>
                              </>
                            )}
                          </div>
                        </>
                      )
                    )}
                  </div>
                )}

                {/* Line completed CTA */}
                {lineCompleted && !isReviewingPast && (
                  <div className="pt-2 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={advanceToNextLine}
                      className="btn-3d flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold shadow-[0_3px_0_0_#047857] flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {queueIdx + 1 < queue.length ? t.nextVariationBtn : t.finishSessionBtn}
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={enterSparringFromCurrentPosition}
                      className="py-2.5 px-3.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-400/25 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Swords className="w-3.5 h-3.5" />
                      {t.continueVsStockfish}
                    </button>
                  </div>
                )}

                {/* Active Turn Controls */}
                {!lineCompleted && (
                  <div className="pt-2 flex flex-wrap items-center gap-2">
                    {isReviewingPast ? (
                      <>
                        <button
                          type="button"
                          disabled={viewPly === 0}
                          onClick={stepBack}
                          className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-100 text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <ChevronLeft className="w-4 h-4" />
                          {t.prevBtn}
                        </button>
                        <button
                          type="button"
                          onClick={stepForward}
                          className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          {t.nextBtn}
                          <ChevronRight className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={jumpLatest}
                          className="btn-3d ml-auto px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-extrabold cursor-pointer"
                        >
                          {t.backToPlayBtn}
                        </button>
                      </>
                    ) : mode === 'learn' ? (
                      <>
                        <button
                          type="button"
                          disabled={viewPly === 0}
                          onClick={stepBack}
                          className="p-2 rounded-xl bg-slate-800/90 hover:bg-slate-700 disabled:opacity-40 text-slate-200 cursor-pointer"
                          title={t.replayPrevTitle}
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={stepForward}
                          className="btn-3d flex-1 py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-extrabold shadow-[0_3px_0_0_#3730a3] flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          {t.playExpectedBtn(
                            lineBoardState.expectedMove
                              ? formatSan(lineBoardState.expectedMove.san, settings.notation)
                              : ''
                          )}
                          <ChevronRight className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowLearnArrow((s) => !s)}
                          className={`px-3 py-2 rounded-xl text-xs font-bold border flex items-center gap-1 cursor-pointer ${
                            showLearnArrow
                              ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300'
                              : 'bg-slate-800/80 border-white/10 text-slate-400'
                          }`}
                        >
                          <Eye className="w-3.5 h-3.5" />
                          {t.arrowBtn}
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => setHintLevel((prev) => (prev < 2 ? ((prev + 1) as 1 | 2) : 2))}
                          className="px-3.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-400/25 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                        >
                          <Lightbulb className="w-3.5 h-3.5" />
                          {hintLevel === 0
                            ? t.hint1
                            : hintLevel === 1
                              ? t.hint2
                              : t.hintAnswer(
                                  lineBoardState.expectedMove
                                    ? formatSan(lineBoardState.expectedMove.san, settings.notation)
                                    : ''
                                )}
                        </button>
                        <button
                          type="button"
                          onClick={() => loadQueueIndex(queueIdx, queue)}
                          className="px-3 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 text-xs font-bold flex items-center gap-1 cursor-pointer"
                          title={t.restartLineTooltip}
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                        {coachBanner.tone === 'error' && !engineEnabled && (
                          <button
                            type="button"
                            onClick={() => setEngineEnabled(true)}
                            className="px-3 py-2 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border border-sky-400/25 text-xs font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <Cpu className="w-3.5 h-3.5" />
                            {t.checkStockfishBtn}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={advanceToNextLine}
                          className="ml-auto px-3 py-2 rounded-xl bg-slate-800/60 hover:bg-slate-700 text-slate-400 hover:text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          {t.skipBtn}
                          <SkipForward className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
                );
              })()}

              {/* Clickable Move List Strip */}
              <div className="rounded-2xl bg-[#13192B] border border-white/10 p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                    {t.sequenceHeader}
                  </h3>
                  <label className="flex items-center gap-1.5 text-[11px] text-slate-400 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoAdvance}
                      onChange={(e) => setAutoAdvance(e.target.checked)}
                      className="accent-emerald-500 cursor-pointer"
                    />
                    {t.autoAdvanceLabel}
                  </label>
                </div>

                <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto pr-1">
                  {lineBoardState.playedMoves.length === 0 ? (
                    <span className="text-xs text-slate-500 italic">
                      {activeColor === 'w' ? t.yourTurnFirst : t.waitingWhiteFirst}
                    </span>
                  ) : (
                    lineBoardState.playedMoves.map((m, idx) => {
                      const movePly = idx + 1;
                      const isActiveViewed = movePly === viewPly;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            if (replayTimerRef.current) window.clearTimeout(replayTimerRef.current);
                            setBadge(null);
                            setViewPly(movePly);
                            soundEngine.playMove();
                          }}
                          className={`px-2 py-0.5 rounded-md text-xs font-mono-chess transition cursor-pointer ${
                            isActiveViewed
                              ? 'bg-indigo-600 text-white border border-indigo-400 font-bold shadow'
                              : 'bg-slate-900/70 hover:bg-slate-800 text-slate-300'
                          }`}
                        >
                          {idx % 2 === 0 && (
                            <span className={`mr-1 ${isActiveViewed ? 'text-indigo-200' : 'text-slate-500'}`}>
                              {Math.floor(idx / 2) + 1}.
                            </span>
                          )}
                          {formatSan(m.san, settings.notation)}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            </>
          )}

          {/* EXPLORER / MOVE TREE PANEL */}
          {mode === 'explorer' && (
            <div className="rounded-2xl bg-[#13192B] border border-white/10 p-4 space-y-3 shadow-lg">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <GitBranch className="w-4 h-4 text-sky-400" />
                  <h2 className="text-sm font-extrabold text-white">
                    {t.variationTreeTitle(course.title)}
                  </h2>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={explorerCursor === 0}
                    onClick={() => setExplorerCursor((c) => Math.max(0, c - 1))}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={explorerCursor >= explorerHistory.length - 1}
                    onClick={() =>
                      setExplorerCursor((c) => Math.min(explorerHistory.length - 1, c + 1))
                    }
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExplorerHistory([{ fen: courseTree.fen }]);
                      setExplorerCursor(0);
                    }}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                    title={t.resetToStartTooltip}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <p className="text-[11px] text-slate-400">{t.explorerHint}</p>

              <div className="max-h-72 overflow-y-auto rounded-xl bg-slate-950/70 border border-white/6 p-3">
                {renderMoveTree(courseTree, [])}
              </div>
            </div>
          )}

          {/* SPARRING VS STOCKFISH PANEL */}
          {mode === 'sparring' && (
            <div className="rounded-2xl bg-[#13192B] border border-amber-400/25 p-4 space-y-4 shadow-lg">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center">
                    <Swords className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-extrabold text-white">{t.sparringTitle}</h2>
                    <p className="text-[11px] text-slate-400">{t.sparringSubtitle}</p>
                  </div>
                </div>
              </div>

              {/* Bot ELO selector */}
              <div>
                <label className="block text-[11px] font-bold text-slate-400 mb-1.5">
                  {t.botStrengthLabel}
                </label>
                <div className="grid grid-cols-4 gap-1.5">
                  {[
                    { elo: 900, label: '900' },
                    { elo: 1300, label: '1300' },
                    { elo: 1700, label: '1700' },
                    { elo: 2100, label: '2100' },
                  ].map((lvl) => (
                    <button
                      key={lvl.elo}
                      type="button"
                      onClick={() => onUpdateSettings({ botElo: lvl.elo })}
                      className={`py-1.5 rounded-lg text-xs font-extrabold border transition cursor-pointer ${
                        settings.botElo === lvl.elo
                          ? 'bg-amber-500 text-slate-950 border-amber-400'
                          : 'bg-slate-900 text-slate-300 border-white/8 hover:text-white'
                      }`}
                    >
                      {lvl.label}
                    </button>
                  ))}
                </div>
              </div>

              {sparringStatus && (
                <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/30 p-3 text-xs font-bold text-emerald-200 flex items-center gap-2">
                  <Award className="w-4 h-4 shrink-0" />
                  {sparringStatus}
                </div>
              )}

              {/* Sparring move history (clickable to inspect any ply) */}
              <div className="rounded-xl bg-slate-950/70 border border-white/6 p-3 max-h-36 overflow-y-auto flex flex-wrap gap-1.5">
                {sparringHistory.length <= 1 ? (
                  <span className="text-xs text-slate-500 italic">{t.sparringEmpty}</span>
                ) : (
                  sparringHistory.slice(1).map((m, idx) => {
                    const cursorIdx = idx + 1;
                    const active = cursorIdx === sparringCursor;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          setSparringCursor(cursorIdx);
                          soundEngine.playMove();
                        }}
                        className={`px-2 py-0.5 rounded text-xs font-mono-chess transition cursor-pointer ${
                          active
                            ? 'bg-amber-500 text-slate-950 font-bold'
                            : 'bg-slate-800/80 hover:bg-slate-700 text-slate-200'
                        }`}
                      >
                        {m.san ? formatSan(m.san, settings.notation) : ''}
                      </button>
                    );
                  })
                )}
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={sparringHistory.length <= 2 || botThinking}
                  onClick={() => {
                    setSparringHistory((prev) => {
                      const next = prev.slice(0, Math.max(1, prev.length - 2));
                      setSparringCursor(next.length - 1);
                      return next;
                    });
                  }}
                  className="flex-1 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  {t.undoBtn}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSparringHistory([{ fen: sparringStartFen }]);
                    setSparringCursor(0);
                  }}
                  className="flex-1 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  {t.restartMatchBtn}
                </button>
              </div>
            </div>
          )}

          {/* STOCKFISH ENGINE PANEL (Available in ALL modes!) */}
          <StockfishPanel
            enabled={engineEnabled}
            onToggle={() => setEngineEnabled((e) => !e)}
            showArrow={showEngineArrow}
            onToggleArrow={() => setShowEngineArrow((s) => !s)}
            evaluation={evaluation}
            notation={settings.notation}
            language={lang}
            depth={settings.engineDepth}
            onChangeDepth={(d) => onUpdateSettings({ engineDepth: d })}
            onPlayFromHere={mode !== 'sparring' ? enterSparringFromCurrentPosition : undefined}
            compact={mode === 'drill' || mode === 'srs'}
          />
        </div>
      </div>
    </main>
  );
};

export default TrainingSessionView;
