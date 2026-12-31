<div align="center">

# 👑 Gambitly — Chess Opening Trainer

**Chessly + Duolingo style opening drill trainer · 100% free, local, and offline**  
*Bilingual UI (English & Spanish) · Progressive Lesson Path · Spaced Repetition (SRS) · PGN Importer with Subvariations · Built-in Stockfish WASM · Windows Desktop App with Auto-Updates*

[![MIT License](https://img.shields.io/badge/license-MIT-emerald.svg)](LICENSE)
[![Languages](https://img.shields.io/badge/languages-EN%20%7C%20ES-indigo.svg)](#features)
[![Stockfish WASM](https://img.shields.io/badge/engine-Stockfish%20WASM-sky.svg)](#built-in-stockfish-engine)
[![Windows Desktop](https://img.shields.io/badge/desktop-Windows%20.exe-violet.svg)](#download--installation-windows)

</div>

---

## ✨ Features

- **🌐 Bilingual Interface (`EN | ES`):**
  - Switch between **English** and **Spanish** with one click right from the top bar or Preferences — translates the entire UI, all 10 opening courses, units, lessons, summaries, coaching notes, and algebraic notation (`Nf3` / `Cf3` / `♞f3`) live without losing progress.
- **🎯 Duolingo + Chessly Progressive Lesson Path:**
  - Starts with **short, intuitive core lessons (4–6 moves)** to build real understanding first, then progressively unlocks key responses, complete mainlines, subvariations, and tactical traps (with a **Free Mode** toggle to jump anywhere anytime).
  - Local **XP, daily streak, ranks (Apprentice Pawn → Grandmaster), star ratings, and daily goals**.
- **⚡ 5 Training Modes:**
  1. **Learn (Guided):** Step-by-step walkthrough with guide arrows and coaching explanations for every key move.
  2. **Intensive Drill:** Progress bar, hit combos, optional hearts (3 lives), 2-level progressive hints (piece highlight → move arrow), smart detection when you play another valid branch from the same course, and an **automatic mistake queue** that re-drills missed lines until nailed cleanly.
  3. **Smart SRS Review:** SM-2-inspired spaced repetition automatically schedules due and weak variations.
  4. **Tree & Explorer + Stockfish:** Browse the complete variation tree or play free sidelines on the board with real-time Stockfish analysis.
  5. **Sparring vs Stockfish Bot:** Continue from any opening position (or right after finishing a drill line) to practice converting the middlegame against Stockfish at **900 / 1300 / 1700 / 2100 Elo**.
- **♟️ Smooth Animated Board & Move Replay (`←` / `→`):**
  - Fluid 60fps piece glide animations, simultaneous castling, capture fade-outs, synthesized wooden sounds, click-to-move & drag-and-drop, and right-click tactical arrows.
  - Full replay toolbar (**`⏮ ◀ ▶ ⏭`** + **Replay** / `R` key + **`←` / `→`** keyboard shortcuts) in every mode so you can step backward/forward anytime to inspect or rewatch your opponent’s last move.
  - 4 board themes (`Chessly Slate`, `Tournament Green`, `Classic Wood`, `Steel Blue`).
- **📥 Advanced PGN Importer & Exporter:**
  - Paste any PGN or upload `.pgn` files from **Lichess Studies** or **Chess.com**.
  - Recursively parses **nested parenthesized subvariations `( ... )`**, `{ ... }` comments, and both **English (`N, B, R, Q, K`)** and **Spanish (`C, A, T, D, R`)** algebraic notation, converting them into a full Duolingo-style course automatically.
- **🔄 One-Click Auto-Updates (GitHub Releases):**
  - Built-in **Check for updates** button (`↻` in the top bar, Settings, and Help menu) powered by `electron-updater` — downloads new Windows releases with a live progress bar and updates automatically on restart while keeping all progress and custom PGN courses intact.

---

## 📚 Built-in Opening Catalog

### ⭐ Featured Intensive Courses (4 Progressive Units Each)
- **Vienna Opening (White · C25–C29):** Short core lessons (`2.Nc3` knight out + Vienna Gambit Accepted `3.f4 exf4 4.e5!`), `4...Qe7` queen trap, Copycat Defense (`3.Bc4` & deadly `4.Qg4!`), complete Declined lines (`5.Nf3` & Chessly’s `5.Qf3`), `2...Bc5`, Mieses (`3.g3`), Hamppe-Muzio, and the wild Frankenstein-Dracula (`4.Qh5!`).
- **Caro-Kann Defense (Black · B10–B19):** The 4 short core replies (Advance, Classical, Exchange, Hillbilly), complete Advance plans (Short, Tal Attack `4.h4 h5!`, Bayonet, Botvinnik-Carls `3...c5!`), Classical (`4...Bf5`, Tartakower `4...Nf6`, Karpov `4...Nd7` & avoiding `6.Nd6#`), Exchange, Panov Attack, Two Knights, Fantasy Variation, and refuting the Alien Gambit.

### ♔ Classic White Repertoire
- **Italian Game** *(Giuoco Piano, Pianissimo, Evans Gambit, Fried Liver Attack)*
- **London System** *(Classic Pyramid, vs `2...c5`, `h4` storm vs King’s Indian, Jobava London)*
- **Queen's Gambit** *(Declined, Carlsbad Exchange, Accepted, Slav Defense)*
- **Ruy Lopez / Spanish Game** *(Morphy Defense, Exchange Variation, Anti-Berlin)*

### ♚ Classic Black Repertoire
- **Sicilian Defense** *(Najdorf, Accelerated Dragon, Anti-Sicilians: Alapin & Closed)*
- **French Defense** *(Advance, Classical, Tarrasch, Exchange)*
- **King's Indian Defense** *(Mar del Plata Attack, vs Sämisch, vs London System)*
- **Scandinavian Defense** *(Mainline `3...Qa5` & Modern `3...Qd6`)*

---

## 💻 Download & Installation (Windows)

1. Open the **[Releases](https://github.com/Pastote-NoobinArduino/gambitly/releases)** page.
2. Download **`Gambitly-Setup-x.x.x.exe`** *(recommended: creates Desktop & Start Menu shortcuts and enables one-click **auto-updates** inside the app)*.
   - A no-install **`Gambitly-x.x.x-win-x64.zip`** archive is also available (extract once and run `Gambitly.exe`).
3. Run the installer and start training! Everything works **100% offline** (including Stockfish WASM).

> **Note about Windows SmartScreen / Antivirus:** Because this is an open-source community project without a commercial code-signing certificate, Windows may display a SmartScreen prompt on first launch (*"More info → Run anyway"*). You can audit every line of source code right here or build the `.exe` locally using the instructions below.

---

## 🛠️ Development & Building from Source

Requirements: **Node.js 20+** and **npm**.

```bash
# 1. Clone and install dependencies
git clone https://github.com/Pastote-NoobinArduino/gambitly.git
cd gambitly
npm install

# 2. Run in local web mode (http://localhost:5173)
npm run dev

# 3. Validate every single opening move with chess.js + PGN & localization tests
npm test

# 4. Launch the Electron desktop app locally
npm run electron:start

# 5. Build Windows installers in dist-electron/
npm run electron:build
```

---

## 🚀 Publishing Automated Releases

This repository includes a ready-to-use GitHub Actions workflow ([`.github/workflows/release.yml`](.github/workflows/release.yml)):

1. Bump `"version"` in `package.json` (e.g., `1.0.4`).
2. Commit, tag, and push:
   ```bash
   git add .
   git commit -m "Release v1.0.4"
   git tag v1.0.4
   git push origin main --tags
   ```
3. GitHub Actions automatically runs typecheck and chess theory tests, compiles `Gambitly-Setup-x.x.x.exe`, `Gambitly-Portable-x.x.x.exe`, and `latest.yml`, and publishes the GitHub Release. Installed desktop users immediately get the update via **Check for updates**.

---

## ⚙️ Built-in Stockfish Engine

Gambitly bundles **[Stockfish](https://stockfishchess.org/)** compiled to WebAssembly via [`stockfish.js`](https://github.com/nmrugg/stockfish.js) running inside a local Web Worker — delivering live MultiPV analysis (top 3 lines), an animated evaluation bar, and adjustable Elo sparring completely offline with zero external API calls.

## 📄 License

Distributed under the **MIT License**. See [LICENSE](LICENSE) for full details.
