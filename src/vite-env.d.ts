/// <reference types="vite/client" />

declare module '*.css' {
  const content: string;
  export default content;
}

interface ElectronAPI {
  minimize: () => void;
  maximize: () => void;
  close: () => void;
  onMaximized: (cb: (val: boolean) => void) => void;
  onUpdateDownloaded: (cb: () => void) => void;
  applyUpdate: () => void;
  logVoice: (msg: string) => void;
  getScreenSources: () => Promise<{ id: string; name: string; thumbnail: string }[]>;
  loadSettings: () => Promise<any>;
  saveSettings: (data: any) => Promise<boolean>;
  showNotification: (title: string, body: string) => void;
  checkForUpdates: () => void;
  getAutostart: () => Promise<boolean>;
  setAutostart: (enable: boolean) => Promise<void>;
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}
