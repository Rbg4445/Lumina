const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  minimize: () => ipcRenderer.send('window:minimize'),
  maximize: () => ipcRenderer.send('window:maximize'),
  close:    () => ipcRenderer.send('window:close'),
  onMaximized: (cb) => {
    const listener = (_, val) => cb(val);
    ipcRenderer.on('window:maximized', listener);
    return () => ipcRenderer.removeListener('window:maximized', listener);
  },
  onUpdateDownloaded: (cb) => {
    const listener = () => cb();
    ipcRenderer.on('update-downloaded', listener);
    return () => ipcRenderer.removeListener('update-downloaded', listener);
  },
  onUpdateStatus: (cb) => {
    const listener = (_, val) => cb(val);
    ipcRenderer.on('update-status', listener);
    return () => ipcRenderer.removeListener('update-status', listener);
  },
  applyUpdate: () => ipcRenderer.send('window:apply-update'),
  logVoice: (msg) => ipcRenderer.send('voice:log', msg),
  getScreenSources: () => ipcRenderer.invoke('screen:get-sources'),
  loadSettings: ()       => ipcRenderer.invoke('settings:load'),
  saveSettings: (data)   => ipcRenderer.invoke('settings:save', data),
  showNotification: (title, body) => ipcRenderer.send('notification:show', { title, body }),
  checkForUpdates: () => ipcRenderer.send('check-for-updates'),
  getAutostart: () => ipcRenderer.invoke('autostart:get'),
  setAutostart: (enable) => ipcRenderer.invoke('autostart:set', enable),
});
