import { Chess } from 'chess.js';
import { EngineEvaluation, EngineLine } from '../types/chess';

type EvalListener = (evaluation: EngineEvaluation) => void;

interface RawEngineLine {
  multipv: number;
  depth: number;
  scoreCp?: number;
  mate?: number;
  pvUci: string[];
  pvKey: string;
  pvSan?: string[];
}

function supportsWasm(): boolean {
  try {
    return (
      typeof WebAssembly === 'object' &&
      typeof WebAssembly.validate === 'function' &&
      WebAssembly.validate(Uint8Array.of(0x0, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00))
    );
  } catch {
    return false;
  }
}

function uciPvToSan(fen: string, pvUci: string[]): string[] {
  const sanList: string[] = [];
  try {
    const chess = new Chess(fen);
    for (const uci of pvUci.slice(0, 8)) {
      if (uci.length < 4) break;
      const from = uci.slice(0, 2);
      const to = uci.slice(2, 4);
      const promotion = uci.length >= 5 ? uci[4] : undefined;
      const move = chess.move({ from, to, promotion });
      if (!move) break;
      sanList.push(move.san);
    }
  } catch {
    // fallback silently
  }
  return sanList;
}

function eloToSkillLevel(elo: number): number {
  const clamped = Math.max(800, Math.min(2400, elo));
  return Math.round(((clamped - 800) / 1600) * 20);
}

function makeCacheKey(fen: string, depth: number, multiPv: number): string {
  const normalized = fen.split(' ').slice(0, 4).join(' ');
  return `${normalized}|${depth}|${multiPv}`;
}

class StockfishController {
  private static readonly IDLE_TERMINATE_MS = 25_000;
  private static readonly EMIT_THROTTLE_MS = 140;
  private static readonly CACHE_LIMIT = 120;

  private worker: Worker | null = null;
  private isUciReady = false;
  private readyResolvers: Array<() => void> = [];
  private initPromise: Promise<void> | null = null;

  private activeFen = '';
  private activeCacheKey = '';
  private activeTurn: 'w' | 'b' = 'w';
  private isAnalyzing = false;
  private rawLines: Map<number, RawEngineLine> = new Map();
  private currentDepth = 0;
  private currentNps = 0;
  private evalListener: EvalListener | null = null;
  private pendingBotResolve: ((uciMove: string | null) => void) | null = null;
  private searchToken = 0;

  private lastSkillLevel: number | null = null;
  private lastMultiPv: number | null = null;

  private emitTimer: ReturnType<typeof setTimeout> | null = null;
  private idleTimer: ReturnType<typeof setTimeout> | null = null;
  private evalCache: Map<string, EngineEvaluation> = new Map();

  constructor() {
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          this.stop();
        }
      });
    }
  }

  private clearEmitTimer(): void {
    if (this.emitTimer !== null) {
      clearTimeout(this.emitTimer);
      this.emitTimer = null;
    }
  }

  private clearIdleTimer(): void {
    if (this.idleTimer !== null) {
      clearTimeout(this.idleTimer);
      this.idleTimer = null;
    }
  }

  private scheduleIdleTerminate(): void {
    this.clearIdleTimer();
    if (!this.worker) return;
    this.idleTimer = setTimeout(() => {
      if (!this.isAnalyzing && !this.pendingBotResolve) {
        this.terminate();
      }
    }, StockfishController.IDLE_TERMINATE_MS);
  }

  private cacheGet(key: string): EngineEvaluation | null {
    const hit = this.evalCache.get(key);
    if (!hit) return null;
    // Refresh LRU order
    this.evalCache.delete(key);
    this.evalCache.set(key, hit);
    return hit;
  }

  private cacheSet(key: string, value: EngineEvaluation): void {
    if (!key) return;
    if (this.evalCache.has(key)) {
      this.evalCache.delete(key);
    } else if (this.evalCache.size >= StockfishController.CACHE_LIMIT) {
      const oldestKey = this.evalCache.keys().next().value;
      if (oldestKey !== undefined) {
        this.evalCache.delete(oldestKey);
      }
    }
    this.evalCache.set(key, value);
  }

  private ensureWorker(): Promise<void> {
    this.clearIdleTimer();
    if (this.initPromise) return this.initPromise;

    this.initPromise = new Promise<void>((resolve, reject) => {
      if (typeof Worker === 'undefined') {
        reject(new Error('Web Workers no soportados en este navegador.'));
        return;
      }

      const startWorker = (url: string, allowFallback: boolean) => {
        try {
          const worker = new Worker(url);
          this.worker = worker;
          this.lastSkillLevel = null;
          this.lastMultiPv = null;

          worker.onerror = () => {
            if (!this.isUciReady && allowFallback) {
              worker.terminate();
              startWorker('/stockfish/stockfish.js', false);
            }
          };

          worker.onmessage = (event: MessageEvent<string>) => {
            const line = typeof event.data === 'string' ? event.data.trim() : '';
            if (!line) return;
            this.handleMessage(line, resolve);
          };

          worker.postMessage('uci');
        } catch (err) {
          if (allowFallback) {
            startWorker('/stockfish/stockfish.js', false);
          } else {
            this.initPromise = null;
            reject(err);
          }
        }
      };

      const initialUrl = supportsWasm() ? '/stockfish/stockfish.wasm.js' : '/stockfish/stockfish.js';
      startWorker(initialUrl, initialUrl.includes('wasm'));
    });

    return this.initPromise;
  }

  private waitReady(): Promise<void> {
    return new Promise((resolve) => {
      if (!this.worker) {
        resolve();
        return;
      }
      this.readyResolvers.push(resolve);
      this.worker.postMessage('isready');
    });
  }

  private setEngineOptions(skillLevel: number, multiPv: number): void {
    if (!this.worker) return;
    if (this.lastSkillLevel !== skillLevel) {
      this.worker.postMessage(`setoption name Skill Level value ${skillLevel}`);
      this.lastSkillLevel = skillLevel;
    }
    if (this.lastMultiPv !== multiPv) {
      this.worker.postMessage(`setoption name MultiPV value ${multiPv}`);
      this.lastMultiPv = multiPv;
    }
  }

  private handleMessage(line: string, onUciOk: () => void) {
    if (line === 'uciok') {
      this.isUciReady = true;
      // Keep WASM memory & thread footprint minimal
      this.worker?.postMessage('setoption name Hash value 8');
      this.worker?.postMessage('setoption name Threads value 1');
      onUciOk();
      return;
    }

    if (line === 'readyok') {
      const resolvers = this.readyResolvers.splice(0, this.readyResolvers.length);
      resolvers.forEach((r) => r());
      return;
    }

    if (line.startsWith('bestmove')) {
      const parts = line.split(/\s+/);
      const bestUci = parts[1] && parts[1] !== '(none)' ? parts[1] : null;

      if (this.pendingBotResolve) {
        const cb = this.pendingBotResolve;
        this.pendingBotResolve = null;
        cb(bestUci);
        this.scheduleIdleTerminate();
        return;
      }

      if (this.isAnalyzing) {
        this.isAnalyzing = false;
        this.clearEmitTimer();
        const finalEval = this.buildEvaluation(bestUci ?? undefined);
        if (finalEval.lines.length > 0 && this.activeCacheKey) {
          this.cacheSet(this.activeCacheKey, finalEval);
        }
        this.evalListener?.(finalEval);
        this.scheduleIdleTerminate();
      }
      return;
    }

    if (line.startsWith('info') && this.isAnalyzing && line.includes(' pv ')) {
      const depthMatch = line.match(/\bdepth\s+(\d+)/);
      const multiPvMatch = line.match(/\bmultipv\s+(\d+)/);
      const npsMatch = line.match(/\bnps\s+(\d+)/);
      const cpMatch = line.match(/\bscore\s+cp\s+(-?\d+)/);
      const mateMatch = line.match(/\bscore\s+mate\s+(-?\d+)/);
      const pvMatch = line.match(/\bpv\s+(.+)$/);

      if (!pvMatch) return;

      const depth = depthMatch ? parseInt(depthMatch[1], 10) : this.currentDepth;
      const multipv = multiPvMatch ? parseInt(multiPvMatch[1], 10) : 1;
      const nps = npsMatch ? parseInt(npsMatch[1], 10) : this.currentNps;
      const pvUci = pvMatch[1].trim().split(/\s+/);
      const pvKey = pvUci.slice(0, 8).join(' ');

      const sign = this.activeTurn === 'b' ? -1 : 1;
      const scoreCp = cpMatch ? parseInt(cpMatch[1], 10) * sign : undefined;
      const mate = mateMatch ? parseInt(mateMatch[1], 10) * sign : undefined;

      this.currentDepth = Math.max(this.currentDepth, depth);
      this.currentNps = nps;

      // Reuse already-converted SAN if the PV prefix did not change
      const prev = this.rawLines.get(multipv);
      const reusedSan = prev && prev.pvKey === pvKey ? prev.pvSan : undefined;

      this.rawLines.set(multipv, {
        multipv,
        depth,
        scoreCp,
        mate,
        pvUci,
        pvKey,
        pvSan: reusedSan,
      });

      this.scheduleEmit();
    }
  }

  private scheduleEmit(): void {
    if (this.emitTimer !== null) return;
    this.emitTimer = setTimeout(() => {
      this.emitTimer = null;
      if (!this.isAnalyzing || !this.evalListener) return;
      this.evalListener(this.buildEvaluation());
    }, StockfishController.EMIT_THROTTLE_MS);
  }

  private buildEvaluation(finalBestMove?: string): EngineEvaluation {
    const rawSorted = Array.from(this.rawLines.values()).sort((a, b) => a.multipv - b.multipv);
    const lines: EngineLine[] = rawSorted.map((raw) => {
      if (!raw.pvSan) {
        raw.pvSan = uciPvToSan(this.activeFen, raw.pvUci);
      }
      return {
        multipv: raw.multipv,
        depth: raw.depth,
        scoreCp: raw.scoreCp,
        mate: raw.mate,
        pvUci: raw.pvUci,
        pvSan: raw.pvSan,
      };
    });
    const bestMoveUci = finalBestMove ?? lines[0]?.pvUci[0];

    return {
      fen: this.activeFen,
      depth: this.currentDepth,
      nps: this.currentNps,
      lines,
      bestMoveUci,
      isThinking: this.isAnalyzing,
    };
  }

  public async analyze(
    fen: string,
    options: { depth?: number; multiPv?: number },
    onUpdate: EvalListener
  ): Promise<void> {
    const depth = Math.max(8, Math.min(20, options.depth ?? 13));
    const multiPv = Math.max(1, Math.min(3, options.multiPv ?? 2));
    const cacheKey = makeCacheKey(fen, depth, multiPv);

    // Zero-CPU instant return for already-analyzed positions (e.g. stepping ← / →)
    const cached = this.cacheGet(cacheKey);
    if (cached) {
      this.stop();
      onUpdate({ ...cached, fen, isThinking: false });
      return;
    }

    // Check terminal positions BEFORE allocating or waking Stockfish WASM
    const checkChess = new Chess(fen);
    if (checkChess.isGameOver()) {
      this.stop();
      const terminalEval: EngineEvaluation = {
        fen,
        depth: 0,
        nps: 0,
        lines: checkChess.isCheckmate()
          ? [
              {
                multipv: 1,
                depth: 0,
                mate: checkChess.turn() === 'w' ? -1 : 1,
                pvUci: [],
                pvSan: ['#'],
              },
            ]
          : [
              {
                multipv: 1,
                depth: 0,
                scoreCp: 0,
                pvUci: [],
                pvSan: ['½-½'],
              },
            ],
        isThinking: false,
      };
      this.cacheSet(cacheKey, terminalEval);
      onUpdate(terminalEval);
      return;
    }

    if (typeof document !== 'undefined' && document.hidden) {
      return;
    }

    const token = ++this.searchToken;
    await this.ensureWorker();
    if (!this.worker || token !== this.searchToken) return;

    if (this.pendingBotResolve) {
      const cb = this.pendingBotResolve;
      this.pendingBotResolve = null;
      cb(null);
    }

    this.isAnalyzing = false;
    this.clearEmitTimer();
    this.worker.postMessage('stop');
    await this.waitReady();
    if (!this.worker || token !== this.searchToken) return;

    this.activeFen = fen;
    this.activeCacheKey = cacheKey;
    this.activeTurn = checkChess.turn();
    this.rawLines.clear();
    this.currentDepth = 0;
    this.currentNps = 0;
    this.evalListener = onUpdate;
    this.isAnalyzing = true;

    this.setEngineOptions(20, multiPv);
    this.worker.postMessage(`position fen ${fen}`);

    onUpdate({
      fen,
      depth: 0,
      nps: 0,
      lines: [],
      isThinking: true,
    });
    this.worker.postMessage(`go depth ${depth}`);
  }

  public async getBotMove(
    fen: string,
    options: { elo?: number; movetimeMs?: number } = {}
  ): Promise<string | null> {
    const chess = new Chess(fen);
    if (chess.isGameOver()) return null;

    const token = ++this.searchToken;
    await this.ensureWorker();
    if (!this.worker || token !== this.searchToken) return null;

    this.isAnalyzing = false;
    this.clearEmitTimer();
    this.worker.postMessage('stop');
    await this.waitReady();
    if (!this.worker || token !== this.searchToken) return null;

    const elo = options.elo ?? 1400;
    const skill = eloToSkillLevel(elo);
    const movetime = options.movetimeMs ?? (elo < 1200 ? 220 : elo < 1700 ? 380 : 620);

    return new Promise<string | null>((resolve) => {
      if (!this.worker || token !== this.searchToken) {
        resolve(null);
        return;
      }
      this.pendingBotResolve = resolve;
      this.setEngineOptions(skill, 1);
      this.worker.postMessage(`position fen ${fen}`);
      this.worker.postMessage(`go movetime ${movetime}`);
    });
  }

  public stop(): void {
    this.searchToken++;
    this.isAnalyzing = false;
    this.clearEmitTimer();
    if (this.pendingBotResolve) {
      const cb = this.pendingBotResolve;
      this.pendingBotResolve = null;
      cb(null);
    }
    if (this.worker) {
      this.worker.postMessage('stop');
      this.scheduleIdleTerminate();
    }
  }

  /** Immediately terminates the Stockfish Web Worker to free all WASM memory. */
  public terminate(): void {
    this.searchToken++;
    this.isAnalyzing = false;
    this.clearEmitTimer();
    this.clearIdleTimer();
    if (this.pendingBotResolve) {
      const cb = this.pendingBotResolve;
      this.pendingBotResolve = null;
      cb(null);
    }
    const resolvers = this.readyResolvers.splice(0, this.readyResolvers.length);
    resolvers.forEach((r) => r());
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    this.initPromise = null;
    this.isUciReady = false;
    this.lastSkillLevel = null;
    this.lastMultiPv = null;
  }
}

export const stockfishEngine = new StockfishController();
