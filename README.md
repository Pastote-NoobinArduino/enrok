<div align="center">

# 👑 Gambitly — Entrenador de Aperturas de Ajedrez

**Entrenamiento intensivo de aperturas estilo Chessly + Duolingo · 100% gratuito, local y offline**  
*Camino progresivo de lecciones · Drills con repetición espaciada (SRS) · Importador PGN con subvariantes · Stockfish WASM integrado · App de escritorio Windows con autoactualización*

[![Licencia MIT](https://img.shields.io/badge/license-MIT-emerald.svg)](LICENSE)
[![Stockfish WASM](https://img.shields.io/badge/engine-Stockfish%20WASM-sky.svg)](#motor-stockfish-integrado)
[![Electron Desktop](https://img.shields.io/badge/desktop-Windows%20.exe-indigo.svg)](#descarga-e-instalaci%C3%B3n)

</div>

---

## ✨ Características principales

- **🎯 Camino de Lecciones Progresivo (estilo Duolingo + Chessly):**
  - Empieza con **fundamentos cortos (4–6 jugadas)** para fijar primero las ideas esenciales, y desbloquea progresivamente las respuestas frecuentes, líneas completas, subvariantes y celadas (con interruptor **Modo Libre** para saltar a cualquier unidad).
  - Sistema de **XP, racha diaria, rangos (Peón → Gran Maestro), estrellas y metas diarias** guardado localmente.
- **⚡ 5 Modos de Entrenamiento:**
  1. **Aprender (Guiado):** recorre cada variante paso a paso con flechas guía y explicaciones claras de cada jugada.
  2. **Drill Intensivo:** barra de progreso, combos, vidas opcionales (3 corazones), pistas progresivas en 2 niveles (pieza → flecha), detección inteligente de otras variantes válidas del mismo curso y **cola automática de errores**.
  3. **Repaso Inteligente (SRS):** algoritmo tipo SM-2 que prioriza automáticamente las variantes que te toca repasar.
  4. **Árbol y Explorador + Stockfish:** navega todo el árbol de variantes y subvariantes o juega desviaciones libres con análisis en tiempo real.
  5. **Sparring vs Stockfish Bot:** desde cualquier posición (o al acabar una variante) practica el medio juego contra Stockfish a **900 / 1300 / 1700 / 2100 Elo**.
- **♟️ Tablero fluido con navegación completa (`←` / `→`):**
  - Animaciones suaves de movimiento, enroque simultáneo y capturas, sonidos de madera sintetizados, clic o arrastrar/soltar y flechas tácticas con clic derecho.
  - Barra de reproducción **`⏮ ◀ ▶ ⏭`** + botón **Repetir** (`R`) + atajos de teclado **`←` / `→`** en todos los modos para revisar jugadas anteriores o repetir lo último que jugó el rival.
  - Notación configurable en **Español (`Cf3`, `Ab5`)**, **Inglés (`Nf3`, `Bb5`)** o **Figuritas (`♞f3`)** y 4 temas de tablero.
- **📥 Importador y Exportador PGN avanzado:**
  - Pega cualquier PGN o sube archivos `.pgn` de estudios de **Lichess** o **Chess.com**.
  - Parsea **subvariantes anidadas `( ... )`**, comentarios `{ ... }` y notación tanto en **español (`C, A, T, D, R`)** como en **inglés (`N, B, R, Q, K`)**, convirtiéndolos automáticamente en lecciones y drills.
- **🔄 Autoactualización desde GitHub Releases:**
  - Botón **«Buscar actualizaciones»** en la barra superior y en *Ajustes* que comprueba nuevas versiones en GitHub Releases, descarga el instalador con barra de progreso y actualiza la app automáticamente al reiniciar.

---

## 📚 Catálogo de aperturas incluido

### ⭐ Cursos Intensivos (4 Unidades progresivas cada uno)
- **Apertura Vienesa (Blancas · C25–C29):** Fundamentos cortos (`2.Cc3` + Gambito Vienés Aceptado `3.f4 exf4 4.e5!`), celada `4...De7`, Defensa Copycat (`3.Ac4` y `4.Dg4!`), Gambito Declinado completo (`5.Cf3` y `5.Df3`), contra `2...Ac5`, Sistema Mieses (`3.g3`), Hamppe-Muzio y Variante Frankenstein-Drácula (`4.Dh5!`).
- **Defensa Caro-Kann (Negras · B10–B19):** Las 4 bases cortas (Avance, Clásica, Cambio, Hillbilly), Variante del Avance completa (Short, Ataque Tal `4.h4 h5!`, Bayoneta, Botvinnik-Carls `3...c5!`), Variante Clásica (`4...Af5`, Tartakower `4...Cf6`, Karpov `4...Cd7` y defensa contra el mate ahogado), Cambio, Ataque Panov, Dos Caballos, Variante Fantasía y refutación del Gambito Alien.

### ♔ Aperturas Clásicas con Blancas
- **Apertura Italiana** *(Giuoco Piano, Pianissimo, Gambito Evans, Ataque Fegatello / Fried Liver)*
- **Sistema Londres** *(Pirámide clásica, contra `2...c5`, plan con `h4` vs India de Rey y Jobava London)*
- **Gambito de Dama** *(Declinado, Variante del Cambio, Aceptado y Defensa Eslava)*
- **Apertura Española / Ruy López** *(Defensa Morphy, Variante del Cambio y Anti-Berlín)*

### ♚ Aperturas Clásicas con Negras
- **Defensa Siciliana** *(Najdorf, Dragón Acelerado y Anti-Sicilianas: Alapin y Cerrada)*
- **Defensa Francesa** *(Avance, Clásica, Tarrasch y Cambio)*
- **Defensa India de Rey** *(Ataque Mar del Plata, contra Sämisch y contra Sistema Londres)*
- **Defensa Escandinava** *(Línea principal `3...Da5` y Moderna `3...Dd6`)*

---

## 💻 Descarga e instalación (Windows)

1. Ve a la pestaña **[Releases](../../releases)** de este repositorio.
2. Descarga **`Gambitly-Setup-x.x.x.exe`** *(recomendado: crea acceso directo en Escritorio/Menú Inicio y activa la **autoactualización** con 1 clic desde dentro de la app)*.
   - También disponible en formato **`Gambitly-Portable-x.x.x.exe`** si prefieres no instalarla.
3. Ejecuta el instalador y ¡a entrenar! Todo funciona **100% offline** (incluyendo Stockfish WASM).

> **Nota sobre Windows SmartScreen / Antivirus:** al ser un proyecto comunitario de código abierto sin certificado comercial de firma de código, Windows puede mostrar un aviso la primera vez (*«Más información → Ejecutar de todas formas»*). Puedes auditar todo el código fuente aquí mismo o compilar el `.exe` tú mismo con los pasos de abajo.

---

## 🛠️ Desarrollo y compilación desde código fuente

Requisitos: **Node.js 20+** y **npm**.

```bash
# 1. Clonar e instalar dependencias
git clone https://github.com/Pastote-NoobinArduino/gambitly.git
cd gambitly
npm install

# 2. Ejecutar en modo web local (http://localhost:5173)
npm run dev

# 3. Validar con chess.js todas las jugadas de todos los cursos + parser PGN
npm test

# 4. Abrir como aplicación de escritorio Electron en local
npm run electron:start

# 5. Compilar los instaladores de Windows en dist-electron/
npm run electron:build
```

---

## 🚀 Publicar nuevas versiones con autoactualización automática

Este repositorio incluye un workflow de GitHub Actions ([`.github/workflows/release.yml`](.github/workflows/release.yml)) listo para publicar automáticamente cada actualización:

1. Sube el número de versión en `package.json` (por ejemplo, `1.0.3`).
2. Crea y sube un tag con la versión:
   ```bash
   git add .
   git commit -m "Release v1.0.3"
   git tag v1.0.3
   git push origin main --tags
   ```
3. GitHub Actions validará los tests, compilará `Gambitly-Setup-1.0.3.exe`, `Gambitly-Portable-1.0.3.exe` y `latest.yml`, y los publicará en **GitHub Releases**. Al instante, cualquier usuario que pulse **«Buscar actualizaciones»** dentro de Gambitly recibirá y podrá instalar la actualización automáticamente.

---

## ⚙️ Motor Stockfish integrado

Gambitly integra **[Stockfish](https://stockfishchess.org/)** compilado a WebAssembly mediante [`stockfish.js`](https://github.com/nmrugg/stockfish.js) corriendo en un Web Worker local, lo que permite análisis MultiPV (3 mejores líneas), barra de evaluación en tiempo real y partidas de sparring sin conexión a internet y sin enviar ningún dato a servidores externos.

## 📄 Licencia

Distribuido bajo licencia **MIT**. Consulta el archivo [LICENSE](LICENSE) para más detalles.
