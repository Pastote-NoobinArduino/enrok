const { app, BrowserWindow, Menu, ipcMain, protocol, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { autoUpdater } = require('electron-updater');

const isDev = !app.isPackaged && process.env.GAMBITLY_DEV === '1';
const isSmokeTest = process.argv.includes('--smoke-test');

// Keep Chromium cache and process overhead lightweight
app.commandLine.appendSwitch('disk-cache-size', String(16 * 1024 * 1024));
app.commandLine.appendSwitch('renderer-process-limit', '2');
app.commandLine.appendSwitch('disable-speech-api');

// Read GitHub publish metadata from package.json once (single source of truth, zero repeated disk I/O)
let cachedRepoConfig = null;
function getRepoConfig() {
  if (cachedRepoConfig) return cachedRepoConfig;
  try {
    const pkgPath = path.join(__dirname, '..', 'package.json');
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'));
    const pub = Array.isArray(pkg.build?.publish) ? pkg.build.publish[0] : pkg.build?.publish;
    const owner = pub?.owner || '';
    const repo = pub?.repo || 'gambitly';
    const configured = Boolean(owner && owner !== 'TU-USUARIO-GITHUB' && repo);
    cachedRepoConfig = {
      version: pkg.version || app.getVersion(),
      owner,
      repo,
      configured,
      releasesUrl: configured ? `https://github.com/${owner}/${repo}/releases` : '',
    };
    return cachedRepoConfig;
  } catch {
    cachedRepoConfig = {
      version: app.getVersion(),
      owner: '',
      repo: 'gambitly',
      configured: false,
      releasesUrl: '',
    };
    return cachedRepoConfig;
  }
}

// Register secure custom protocol so Stockfish WASM Web Workers and localStorage work 100% offline
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'app',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true,
    },
  },
]);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.cjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.wasm': 'application/wasm',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.json': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
};

function getDistDir() {
  return path.join(__dirname, '..', 'dist');
}

function registerAppProtocol() {
  const distDir = getDistDir();

  protocol.handle('app', async (request) => {
    const url = new URL(request.url);
    let relPath = decodeURIComponent(url.pathname);
    if (!relPath || relPath === '/') {
      relPath = '/index.html';
    }

    const safePath = path.normalize(path.join(distDir, relPath));
    if (!safePath.startsWith(distDir)) {
      return new Response('Forbidden', { status: 403 });
    }

    let targetFile = safePath;
    try {
      const stat = await fs.promises.stat(targetFile);
      if (stat.isDirectory()) {
        targetFile = path.join(distDir, 'index.html');
      }
    } catch {
      targetFile = path.join(distDir, 'index.html');
    }

    const ext = path.extname(targetFile).toLowerCase();
    const mime = MIME_TYPES[ext] || 'application/octet-stream';
    const data = await fs.promises.readFile(targetFile);
    const isImmutableAsset =
      relPath.startsWith('/assets/') || relPath.startsWith('/stockfish/');

    return new Response(data, {
      status: 200,
      headers: {
        'Content-Type': mime,
        'Cache-Control': isImmutableAsset
          ? 'public, max-age=31536000, immutable'
          : 'no-cache',
      },
    });
  });
}

let mainWindow = null;

function sendUpdateStatus(payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('gambitly:update-status', payload);
  }
}

function compareSemver(a, b) {
  const pa = String(a).replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = String(b).replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0);
  }
  return 0;
}

function canUseNativeAutoUpdater() {
  if (!app.isPackaged) return false;
  // Portable builds run from a temp directory and cannot self-patch via NSIS app-update.yml
  if (process.env.PORTABLE_EXECUTABLE_DIR) return false;
  const updateConfigPath = path.join(process.resourcesPath, 'app-update.yml');
  return fs.existsSync(updateConfigPath);
}

async function checkUpdatesViaGitHubApi(repoCfg) {
  const apiUrl = `https://api.github.com/repos/${repoCfg.owner}/${repoCfg.repo}/releases/latest`;
  const resp = await fetch(apiUrl, {
    headers: {
      Accept: 'application/vnd.github+json',
      'User-Agent': `Gambitly/${repoCfg.version}`,
    },
  });

  if (resp.status === 404) {
    return {
      status: 'up-to-date',
      currentVersion: repoCfg.version,
      latestVersion: repoCfg.version,
      canAutoInstall: false,
      message: 'Aún no hay releases publicadas en GitHub para este repositorio.',
    };
  }
  if (!resp.ok) {
    throw new Error(`GitHub respondió con HTTP ${resp.status}`);
  }

  const release = await resp.json();
  const latestVersion = String(release.tag_name || '').replace(/^v/i, '');
  if (latestVersion && compareSemver(latestVersion, repoCfg.version) > 0) {
    return {
      status: 'available',
      currentVersion: repoCfg.version,
      latestVersion,
      releaseNotes: typeof release.body === 'string' ? release.body : '',
      releaseUrl: release.html_url || repoCfg.releasesUrl,
      canAutoInstall: false,
    };
  }

  return {
    status: 'up-to-date',
    currentVersion: repoCfg.version,
    latestVersion: latestVersion || repoCfg.version,
    canAutoInstall: false,
  };
}

function stripHtmlToPlainNotes(raw) {
  if (!raw) return '';
  return String(raw)
    .replace(/<h[1-6][^>]*>(.*?)<\/h[1-6]>/gi, '\n$1\n')
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<\/li>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function formatReleaseNotes(notes) {
  if (!notes) return '';
  if (typeof notes === 'string') {
    return stripHtmlToPlainNotes(notes);
  }
  if (Array.isArray(notes)) {
    return notes
      .map((entry) => {
        const heading = entry?.version ? `v${String(entry.version).replace(/^v/i, '')}:` : '';
        const text = stripHtmlToPlainNotes(entry?.note || '');
        return [heading, text].filter(Boolean).join('\n');
      })
      .filter(Boolean)
      .join('\n\n');
  }
  return '';
}

function setupAutoUpdater() {
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('checking-for-update', () => {
    const cfg = getRepoConfig();
    sendUpdateStatus({ status: 'checking', currentVersion: cfg.version, canAutoInstall: true });
  });

  autoUpdater.on('update-available', (info) => {
    const cfg = getRepoConfig();
    sendUpdateStatus({
      status: 'available',
      currentVersion: cfg.version,
      latestVersion: info.version,
      releaseNotes: formatReleaseNotes(info.releaseNotes),
      releaseUrl: cfg.releasesUrl,
      canAutoInstall: true,
    });
  });

  autoUpdater.on('update-not-available', (info) => {
    const cfg = getRepoConfig();
    sendUpdateStatus({
      status: 'up-to-date',
      currentVersion: cfg.version,
      latestVersion: info?.version || cfg.version,
      canAutoInstall: true,
    });
  });

  autoUpdater.on('download-progress', (progress) => {
    const cfg = getRepoConfig();
    sendUpdateStatus({
      status: 'downloading',
      currentVersion: cfg.version,
      percent: Math.round(progress.percent || 0),
      transferredMb: +(progress.transferred / (1024 * 1024)).toFixed(1),
      totalMb: +(progress.total / (1024 * 1024)).toFixed(1),
      canAutoInstall: true,
    });
  });

  autoUpdater.on('update-downloaded', (info) => {
    const cfg = getRepoConfig();
    sendUpdateStatus({
      status: 'downloaded',
      currentVersion: cfg.version,
      latestVersion: info.version,
      releaseNotes: formatReleaseNotes(info.releaseNotes),
      canAutoInstall: true,
    });
  });

  autoUpdater.on('error', (err) => {
    const cfg = getRepoConfig();
    sendUpdateStatus({
      status: 'error',
      currentVersion: cfg.version,
      message: err?.message || 'No se pudo comprobar las actualizaciones.',
      canAutoInstall: canUseNativeAutoUpdater(),
    });
  });

  ipcMain.handle('gambitly:app-info', () => {
    const cfg = getRepoConfig();
    return {
      ...cfg,
      isPackaged: app.isPackaged,
      canAutoInstall: canUseNativeAutoUpdater(),
    };
  });

  ipcMain.handle('gambitly:check-updates', async () => {
    const cfg = getRepoConfig();
    if (!cfg.configured) {
      const state = {
        status: 'not-configured',
        currentVersion: cfg.version,
        canAutoInstall: false,
        message:
          'Configura tu usuario de GitHub en package.json (build.publish.owner) y publica una release para activar la autoactualización.',
      };
      sendUpdateStatus(state);
      return state;
    }

    sendUpdateStatus({
      status: 'checking',
      currentVersion: cfg.version,
      canAutoInstall: canUseNativeAutoUpdater(),
    });

    try {
      if (canUseNativeAutoUpdater()) {
        await autoUpdater.checkForUpdates();
        return { status: 'checking', currentVersion: cfg.version, canAutoInstall: true };
      }

      // Fallback for dev mode or Portable .exe: query GitHub Releases directly
      const state = await checkUpdatesViaGitHubApi(cfg);
      sendUpdateStatus(state);
      return state;
    } catch (err) {
      const state = {
        status: 'error',
        currentVersion: cfg.version,
        canAutoInstall: canUseNativeAutoUpdater(),
        message: err?.message || 'No se pudo conectar con GitHub Releases.',
      };
      sendUpdateStatus(state);
      return state;
    }
  });

  ipcMain.handle('gambitly:download-update', async () => {
    if (!canUseNativeAutoUpdater()) {
      const cfg = getRepoConfig();
      if (cfg.releasesUrl) shell.openExternal(cfg.releasesUrl);
      return;
    }
    await autoUpdater.downloadUpdate();
  });

  ipcMain.handle('gambitly:install-update', () => {
    if (canUseNativeAutoUpdater()) {
      autoUpdater.quitAndInstall(false, true);
    }
  });

  ipcMain.handle('gambitly:open-releases', () => {
    const cfg = getRepoConfig();
    if (cfg.releasesUrl) {
      shell.openExternal(cfg.releasesUrl);
    }
  });
}

function createMenu() {
  const cfg = getRepoConfig();
  const template = [
    {
      label: 'Archivo',
      submenu: [
        {
          label: 'Recargar',
          accelerator: 'CmdOrCtrl+R',
          click: () => mainWindow?.webContents.reload(),
        },
        { type: 'separator' },
        {
          label: 'Salir',
          accelerator: 'Alt+F4',
          click: () => app.quit(),
        },
      ],
    },
    {
      label: 'Ver',
      submenu: [
        { label: 'Acercar', role: 'zoomIn' },
        { label: 'Alejar', role: 'zoomOut' },
        { label: 'Tamaño real', role: 'resetZoom' },
        { type: 'separator' },
        { label: 'Pantalla completa', role: 'togglefullscreen' },
        { type: 'separator' },
        {
          label: 'Herramientas de desarrollador',
          accelerator: 'F12',
          click: () => mainWindow?.webContents.toggleDevTools(),
        },
      ],
    },
    {
      label: 'Ayuda',
      submenu: [
        {
          label: 'Buscar actualizaciones...',
          click: () => {
            if (mainWindow && !mainWindow.isDestroyed()) {
              mainWindow.webContents.executeJavaScript(
                'window.dispatchEvent(new CustomEvent("gambitly-open-updates"))'
              );
            }
          },
        },
        { type: 'separator' },
        {
          label: 'Acerca de Gambitly',
          click: () => {
            const { dialog } = require('electron');
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: 'Acerca de Gambitly',
              message: `Gambitly v${cfg.version} — Entrenador de Aperturas de Ajedrez`,
              detail:
                'Entrenamiento intensivo de aperturas estilo Chessly + Duolingo.\nMotor Stockfish WASM local integrado · Importador PGN con subvariantes.',
            });
          },
        },
      ],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createWindow() {
  const iconPath = path.join(__dirname, '..', 'build', 'icon.png');
  const hasIcon = fs.existsSync(iconPath);

  mainWindow = new BrowserWindow({
    width: 1360,
    height: 880,
    minWidth: 960,
    minHeight: 680,
    title: 'Gambitly — Entrenador de Aperturas de Ajedrez',
    backgroundColor: '#0B0F19',
    icon: hasIcon ? iconPath : undefined,
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      spellcheck: false,
      backgroundThrottling: true,
      enableWebSQL: false,
    },
  });

  mainWindow.once('ready-to-show', () => {
    if (!isSmokeTest) {
      mainWindow.show();
    }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http://') || url.startsWith('https://')) {
      shell.openExternal(url);
      return { action: 'deny' };
    }
    return { action: 'allow' };
  });

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173/');
  } else {
    mainWindow.loadURL('app://gambitly/index.html');
  }

  if (isSmokeTest) {
    const consoleErrors = [];
    mainWindow.webContents.on('console-message', (details) => {
      if (details.level === 'error') consoleErrors.push(details.message);
    });
    mainWindow.webContents.once('did-finish-load', async () => {
      try {
        await new Promise((r) => setTimeout(r, 600));
        const report = await mainWindow.webContents.executeJavaScript(`
          (async () => {
            const title = document.title;
            const h1 = document.querySelector('h1')?.textContent || '';
            const desktopFlag = Boolean(window.gambitlyDesktop?.isDesktop);
            const appInfo = window.gambitlyDesktop?.getAppInfo ? await window.gambitlyDesktop.getAppInfo() : null;

            let lessonLaunchOk = false;
            const viennaBtn = Array.from(document.querySelectorAll('button')).find((b) =>
              b.textContent?.includes('Entrenar Apertura Vienesa') ||
              b.textContent?.includes('Train Vienna Opening')
            );
            if (viennaBtn) {
              viennaBtn.click();
              await new Promise((r) => setTimeout(r, 250));
              const playNode = document.querySelector('button[data-launch-ready="true"]');
              if (playNode) {
                playNode.click();
                for (let i = 0; i < 20; i++) {
                  await new Promise((r) => setTimeout(r, 100));
                  if (document.querySelectorAll('[data-square]').length === 64) {
                    lessonLaunchOk = true;
                    break;
                  }
                }
              }
            }

            const stockfishOk = await new Promise((resolve) => {
              const timer = setTimeout(() => resolve('timeout'), 6000);
              try {
                const w = new Worker('/stockfish/stockfish.wasm.js');
                w.onmessage = (e) => {
                  const line = String(e.data || '');
                  if (line.includes('uciok')) {
                    w.postMessage('position startpos');
                    w.postMessage('go depth 8');
                  } else if (line.startsWith('bestmove ')) {
                    clearTimeout(timer);
                    w.terminate();
                    resolve(line);
                  }
                };
                w.onerror = (err) => {
                  clearTimeout(timer);
                  resolve('error:' + (err.message || 'worker_error'));
                };
                w.postMessage('uci');
              } catch (err) {
                clearTimeout(timer);
                resolve('throw:' + String(err));
              }
            });
            return { title, h1, desktopFlag, version: appInfo?.version, lessonLaunchOk, stockfishOk };
          })()
        `);
        if (consoleErrors.length > 0) {
          console.error('SMOKE_TEST_CONSOLE_ERRORS:', JSON.stringify(consoleErrors));
        }
        console.log('SMOKE_TEST_RESULT:' + JSON.stringify(report));
        const passed =
          report.desktopFlag &&
          report.h1.length > 0 &&
          report.lessonLaunchOk &&
          typeof report.stockfishOk === 'string' &&
          report.stockfishOk.startsWith('bestmove ');
        app.exit(passed ? 0 : 1);
      } catch (err) {
        console.error('SMOKE_TEST_ERROR:', err);
        app.exit(1);
      }
    });
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

const gotLock = isSmokeTest ? true : app.requestSingleInstanceLock();

if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    registerAppProtocol();
    setupAutoUpdater();
    createMenu();
    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
      }
    });
  });
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
