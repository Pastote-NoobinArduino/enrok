const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('gambitlyDesktop', {
  isDesktop: true,
  platform: process.platform,
  getAppInfo: () => ipcRenderer.invoke('gambitly:app-info'),
  checkForUpdates: () => ipcRenderer.invoke('gambitly:check-updates'),
  downloadUpdate: () => ipcRenderer.invoke('gambitly:download-update'),
  installUpdate: () => ipcRenderer.invoke('gambitly:install-update'),
  openReleasesPage: () => ipcRenderer.invoke('gambitly:open-releases'),
  onUpdateStatus: (callback) => {
    const handler = (_event, state) => callback(state);
    ipcRenderer.on('gambitly:update-status', handler);
    return () => ipcRenderer.removeListener('gambitly:update-status', handler);
  },
});
