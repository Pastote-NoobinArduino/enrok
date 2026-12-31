import { Chess } from 'chess.js';
import { EngineEvaluation, EngineLine } from '../types/chess';

type EvalListener = (evaluation: EngineEvaluation) => void;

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
    for (const uci of pvUci.slice(0, 10)) {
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
  // Map ~800..2400 Elo to Stockfish Skill Level 0..20
  const clamped = Math.max(800, Math.min(2400, elo));
  return Math.round(((clamped - 800) / 1600) * 20);
}

class StockfishController {
  private worker: Worker | null = null;
  private isUciReady = false;
  private readyResolvers: Array<() => void> = [];
  private initPromise: Promise<void> | null = null;

  private activeFen = '';
  private activeTurn: 'w' | 'b' = 'w';
  private isAnalyzing = false;
  private currentLines: Map<number, EngineLine> = new Map();
  private currentDepth = 0;
  private currentNps = 0;
  private evalListener: EvalListener | null = null;
  private pendingBotResolve: ((uciMove: string | null) => void) | null = null;
  private searchToken = 0;

  private ensureWorker(): Promise<void> {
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

  private handleMessage(line: string, onUciOk: () => void) {
    if (line === 'uciok') {
      this.isUciReady = true;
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
        return;
      }

      if (this.isAnalyzing) {
        this.isAnalyzing = false;
        this.emitUpdate(bestUci ?? undefined);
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

      // Flip sign when Black is to move so scores are ALWAYS from White's perspective
      const sign = this.activeTurn === 'b' ? -1 : 1;
      const scoreCp = cpMatch ? parseInt(cpMatch[1], 10) * sign : undefined;
      const mate = mateMatch ? parseInt(mateMatch[1], 10) * sign : undefined;

      this.currentDepth = Math.max(this.currentDepth, depth);
      this.currentNps = nps;

      const parsedLine: EngineLine = {
        multipv,
        depth,
        scoreCp,
        mate,
        pvUci,
        pvSan: uciPvToSan(this.activeFen, pvUci),
      };

      this.currentLines.set(multipv, parsedLine);
      this.emitUpdate();
    }
  }

  private emitUpdate(finalBestMove?: string) {
    if (!this.evalListener) return;
    const sortedLines = Array.from(this.currentLines.values()).sort(
      (a, b) => a.multipv - b.multipv
    );
    const bestMoveUci = finalBestMove ?? sortedLines[0]?.pvUci[0];

    this.evalListener({
      fen: this.activeFen,
      depth: this.currentDepth,
      nps: this.currentNps,
      lines: sortedLines,
      bestMoveUci,
      isThinking: this.isAnalyzing,
    });
  }

  public async analyze(
    fen: string,
    options: { depth?: number; multiPv?: number },
    onUpdate: EvalListener
  ): Promise<void> {
    const token = ++this.searchToken;
    await this.ensureWorker();
    if (!this.worker || token !== this.searchToken) return;

    // Cancel any ongoing bot request or previous analysis
    if (this.pendingBotResolve) {
      const cb = this.pendingBotResolve;
      this.pendingBotResolve = null;
      cb(null);
    }

    this.isAnalyzing = false;
    this.worker.postMessage('stop');
    await this.waitReady();
    if (!this.worker || token !== this.searchToken) return;

    // Check if position is already checkmate or stalemate
    const checkChess = new Chess(fen);
    if (checkChess.isGameOver()) {
      const mateVal = checkChess.isCheckmate() ? (checkChess.turn() === 'w' ? -0 : 0) : undefined;
      onUpdate({
        fen,
        depth: 0,
        nps: 0,
        lines:
          checkChess.isCheckmate()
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
                  scoreCp: mateVal ?? 0,
                  pvUci: [],
                  pvSan: ['½-½'],
                },
              ],
        isThinking: false,
      });
      return;
    }

    const depth = Math.max(8, Math.min(22, options.depth ?? 16));
    const multiPv = Math.max(1, Math.min(4, options.multiPv ?? 3));

    this.activeFen = fen;
    this.activeTurn = checkChess.turn();
    this.currentLines.clear();
    this.currentDepth = 0;
    this.currentNps = 0;
    this.evalListener = onUpdate;
    this.isAnalyzing = true;

    this.worker.postMessage('setoption name Skill Level value 20');
    this.worker.postMessage(`setoption name MultiPV value ${multiPv}`);
    this.worker.postMessage(`position fen ${fen}`);

    this.emitUpdate();
    this.worker.postMessage(`go depth ${depth}`);
  }

  public async getBotMove(
    fen: string,
    options: { elo?: number; movetimeMs?: number } = {}
  ): Promise<string | null> {
    const token = ++this.searchToken;
    await this.ensureWorker();
    if (!this.worker || token !== this.searchToken) return null;

    this.isAnalyzing = false;
    this.worker.postMessage('stop');
    await this.waitReady();
    if (!this.worker || token !== this.searchToken) return null;

    const chess = new Chess(fen);
    if (chess.isGameOver()) return null;

    const elo = options.elo ?? 1400;
    const skill = eloToSkillLevel(elo);
    const movetime = options.movetimeMs ?? (elo < 1200 ? 250 : elo < 1700 ? 450 : 750);

    return new Promise<string | null>((resolve) => {
      if (!this.worker || token !== this.searchToken) {
        resolve(null);
        return;
      }
      this.pendingBotResolve = resolve;
      this.worker.postMessage(`setoption name Skill Level value ${skill}`);
      this.worker.postMessage('setoption name MultiPV value 1');
      this.worker.postMessage(`position fen ${fen}`);
      this.worker.postMessage(`go movetime ${movetime}`);
    });
  }

  public stop(): void {
    this.searchToken++;
    this.isAnalyzing = false;
    if (this.pendingBotResolve) {
      const cb = this.pendingBotResolve;
      this.pendingBotResolve = null;
      cb(null);
    }
    if (this.worker) {
      this.worker.postMessage('stop');
    }
  }
}

export const stockfishEngine = new StockfishController();
