const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('enrokDesktop', {
  isDesktop: true,
  platform: process.platform,
  getAppInfo: () => ipcRenderer.invoke('enrok:app-info'),
  checkForUpdates: () => ipcRenderer.invoke('enrok:check-updates'),
  downloadUpdate: () => ipcRenderer.invoke('enrok:download-update'),
  installUpdate: () => ipcRenderer.invoke('enrok:install-update'),
  openReleasesPage: () => ipcRenderer.invoke('enrok:open-releases'),
  onUpdateStatus: (callback) => {
    const handler = (_event, state) => callback(state);
    ipcRenderer.on('enrok:update-status', handler);
    return () => ipcRenderer.removeListener('enrok:update-status', handler);
  },
});
