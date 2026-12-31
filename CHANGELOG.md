# Changelog

All notable changes to **Enrok** are documented in this file.

## [1.0.6] - 2026-12-31

### Changed
- **Rebranded to Enrok:** Renamed the app, desktop installer (`Enrok-Setup-x.x.x.exe`), portable archive (`Enrok-x.x.x-win-x64.zip`), and GitHub repository to **Enrok** (short, original chess identity inspired by *enroque* + *rook*), with automatic migration of previously saved local progress and custom PGN courses.

### Fixed
- **Sparring vs Stockfish freeze:** Removed the incompatible `setoption name Threads value 1` UCI command that deadlocked `stockfish.js` v10 WASM on startup, added safety timeouts to `waitReady`/`getBotMove`, and prevented live-analysis cleanup from cancelling bot moves.
- **Persistent `"thinking..."` label:** Scoped the opponent thinking indicator strictly to Sparring mode and ensured `botThinking` always resets when switching modes or finishing/cancelling a bot search.

### Added
- **Randomized Drill order:** Drill lessons, full-course marathons, and SRS reviews now shuffle variations via Fisher-Yates and guarantee the first lesson variation is never shown first in a Drill (preventing fixed-order pattern memorization), plus a quick **Shuffle order** button in the Drill header.
- **Automatic Stockfish Mistake Refutation:** Playing a wrong move now triggers a fast Stockfish analysis explaining **why** the move fails (hung piece, tactic/check, forced mate, or evaluation drop) alongside Stockfish's punishing continuation and an interactive **Show refutation on board** preview (`←` / `→` / `Esc`).

---

## [1.0.5] - 2026-12-31

### Performance
- **Stockfish WASM CPU & RAM reduction:** Throttled UCI engine updates (~140ms) with lazy SAN conversion, added a 120-position LRU evaluation cache (instant zero-CPU `←`/`→` stepping), capped Hash to 8 MB, lowered default analysis to depth 13 / MultiPV 2, paused analysis when the window is hidden, and auto-terminated the Stockfish worker after 25s idle or when exiting training sessions to reclaim WASM RAM.
- **Zero-rerender piece dragging & lighter GPU rendering:** Moved dragged piece coordinates to direct GPU `translate3d` DOM transforms, removed continuous `box-shadow` idle pulse animations, huge `blur-3xl` passes, sticky `backdrop-blur`, permanent `will-change-transform` layers, and non-composited drop-shadow animation keyframes; avoided remounting the board DOM on mistake shake.
- **Smarter React & bundle performance:** Precomputed O(1) line move timelines, lazily built & cached move trees and repertoire maps, decoupled `ChessBoard` from Stockfish evaluation ticks, auto-suspended `AudioContext` after 4s of silence, debounced `localStorage` writes, lazy-loaded Training & PGN Studio chunks, and removed external Google Fonts requests for instant offline startup.
- **Lighter Electron desktop runtime:** Made the `app://` protocol handler async with immutable asset caching, cached `package.json` config reads, disabled spellcheck/WebSQL/speech APIs, capped Chromium disk cache to 16 MB, and enforced background throttling.

### Improved
- **In-app release notes:** Cleaned up HTML/multi-version release notes formatting inside the desktop auto-updater dialog so every update shows a clear, readable list of changes.

### Changed
- **Windows packaging reliability:** Replaced the self-extracting NSIS `Portable` `.exe` (which could hit `ENOENT` temp-folder deletion conflicts with antivirus scanners like Avast) with a clean no-install `.zip` archive (`Gambitly-1.0.5-win-x64.zip`) alongside the recommended `Gambitly-Setup-1.0.5.exe` installer.

---

## [1.0.4] - 2026-12-31

### Fixed
- **Move feedback badges (`✓` / `✕` / `!`):** Moved feedback badges into a dedicated top overlay layer (`z-[35]`) neatly inset inside each square corner so they are never clipped by neighboring squares or board edges (including outer files like `h`).

### Improved
- **More translucent tactical & hint arrows:** Switched board arrows to a uniform `56%` translucent SVG group (`opacity="0.56"`), eliminating dark overlap seams between arrow shafts and arrowheads while keeping pieces and squares crisp underneath.

---

## [1.0.3] - 2026-12-31

### Added
- **Full Bilingual Support (`EN | ES`):** Added a 1-click **`ES | EN`** language switcher in the top bar and Preferences, translating the entire interface, all 10 built-in opening courses, units, lessons, variation summaries, coaching notes, Stockfish panel, PGN Studio, and Updates dialog live without losing training progress.
- **English Documentation:** Rewrote `README.md` in English for international users and contributors.

### Improved
- **Auto-aligning notation:** Switching language automatically aligns algebraic notation (`Nf3` ↔ `Cf3`) unless Figurine notation (`♞f3`) is selected.
- **Release pipeline reliability:** Pre-create GitHub Releases in GitHub Actions prior to `electron-builder` upload to avoid duplicate release races.

---

## [1.0.2] - 2026-12-31

### Added
- **In-App Auto-Updater:** Added **Check for updates (`↻`)** button in the top bar, Settings, and Help menu powered by `electron-updater` and GitHub Releases (`Gambitly-Setup-x.x.x.exe` + `latest.yml`).
- **Move Replay Navigation (`←` / `→`):** Added full backward/forward step controls (`⏮ ◀ ▶ ⏭`, `Home`/`End`, keyboard arrows, clickable move chips, and **Replay (`R`)** button) across Learn, Drill, SRS, Explorer, and Sparring modes so you can inspect or rewatch your opponent's move anytime without auto-advance hijacking the board.
- **Smooth Piece Animations:** Implemented 60fps FLIP piece glide animations with subtle elevation shadow, simultaneous castling movement, and smooth capture fade-outs.

### Improved
- **Beginner-First Progressive Curriculum:** Restructured **Vienna Opening** (starting with short 4–6 move fundamentals: `2.Nc3` knight out and punishing the Vienna Gambit Accepted `3.f4 exf4 4.e5!`) and **Caro-Kann Defense** (starting with 4 short core replies before deep mainlines).
- **Duolingo Path Launch UX:** Clicking the active circular Play (`▶`) node or floating start pill now launches the lesson immediately, with inline Learn/Drill quick buttons beneath the selected node.
