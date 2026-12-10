const { app, BrowserWindow, ipcMain, session, Tray, Menu, Notification, nativeImage, safeStorage } = require('electron');
const path = require('path');
const os = require('os');
const fs = require('fs');
const http = require('http');
const https = require('https');
const crypto = require('crypto');

// ---- Global Crash Logging ----
const crashLogPath = path.join(app.isPackaged ? app.getPath('userData') : __dirname, 'crash.log');
function logCrash(err, context = 'UNCAUGHT') {
  const time = new Date().toISOString();
  const msg = `[${time}] [${context}] ${err.message}\nStack:\n${err.stack || ''}\n\n`;
  try {
    fs.appendFileSync(crashLogPath, msg);
  } catch (e) {}
}
process.on('uncaughtException', (err) => {
  logCrash(err, 'MAIN_UNCAUGHT');
  console.error('Uncaught Exception:', err);
});
process.on('unhandledRejection', (reason) => {
  const err = reason instanceof Error ? reason : new Error(String(reason));
  logCrash(err, 'MAIN_UNHANDLED_REJECTION');
  console.error('Unhandled Rejection:', err);
});

const UPDATE_BASE = 'https://rbgprojects.xyz';
const STAGING_DIR = path.join(app.isPackaged ? app.getPath('userData') : __dirname, 'update-staging');
const MARKER_FILE = path.join(STAGING_DIR, '.staged');

// ---- Settings persistence ----
// Fixed: use app.getPath('userData') instead of Documents to avoid Windows Controlled
// Folder Access errors, OneDrive sync locks, and permission failures
const OLD_SETTINGS_DIR = path.join(os.homedir(), 'Documents', 'RBG-Panel-Settings');
const OLD_SETTINGS_DIR2 = path.join(os.homedir(), 'Documents', 'Lumina-Settings');
const SETTINGS_DIR  = path.join(app.getPath('userData'), 'Settings');
const SETTINGS_FILE = path.join(SETTINGS_DIR, 'settings.json');

try {
  if (!fs.existsSync(SETTINGS_DIR) && (fs.existsSync(OLD_SETTINGS_DIR) || fs.existsSync(OLD_SETTINGS_DIR2))) {
    fs.mkdirSync(SETTINGS_DIR, { recursive: true });
    // Try to migrate from old Documents paths
    const oldFile1 = path.join(OLD_SETTINGS_DIR, 'settings.json');
    const oldFile2 = path.join(OLD_SETTINGS_DIR2, 'settings.json');
    if (fs.existsSync(oldFile2)) {
      fs.copyFileSync(oldFile2, SETTINGS_FILE);
    } else if (fs.existsSync(oldFile1)) {
      fs.copyFileSync(oldFile1, SETTINGS_FILE);
    }
  }
} catch (e) {}

function loadSettings() {
  try {
    if (!fs.existsSync(SETTINGS_DIR)) fs.mkdirSync(SETTINGS_DIR, { recursive: true });
    if (!fs.existsSync(SETTINGS_FILE)) return {};
    
    const fileBuffer = fs.readFileSync(SETTINGS_FILE);
    if (safeStorage && safeStorage.isEncryptionAvailable()) {
      try {
        const decryptedText = safeStorage.decryptString(fileBuffer);
        return JSON.parse(decryptedText);
      } catch (decryptionError) {
        // Fallback: If decryption fails, it might be stored as plain text from an older version
        const rawText = fileBuffer.toString('utf8');
        return JSON.parse(rawText);
      }
    } else {
      return JSON.parse(fileBuffer.toString('utf8'));
    }
  } catch (e) {
    return {};
  }
}

function saveSettings(data) {
  try {
    if (!fs.existsSync(SETTINGS_DIR)) fs.mkdirSync(SETTINGS_DIR, { recursive: true });
    const current = loadSettings();
    const merged  = { ...current, ...data };
    const rawText = JSON.stringify(merged, null, 2);
    
    if (safeStorage && safeStorage.isEncryptionAvailable()) {
      const encryptedBuffer = safeStorage.encryptString(rawText);
      fs.writeFileSync(SETTINGS_FILE, encryptedBuffer);
    } else {
      fs.writeFileSync(SETTINGS_FILE, rawText, 'utf8');
    }
    return true;
  } catch (e) {
    return false;
  }
}

ipcMain.handle('settings:load', () => loadSettings());

ipcMain.handle('settings:save', (_, data) => {
  if (typeof data !== 'object' || data === null) return false;
  
  // Sanitize input: only allow expected settings keys and correct types
  const allowedKeys = ['autostart', 'serverIp', 'username', 'password', 'volume', 'voiceDevice', 'app_theme', 'soundboardVolume', 'soundboardMuted'];
  const sanitized = {};
  for (const key of allowedKeys) {
    if (key in data) {
      if (key === 'autostart' && typeof data[key] !== 'boolean') continue;
      if (['volume', 'soundboardVolume'].includes(key) && typeof data[key] !== 'number') continue;
      if (['serverIp', 'username', 'password', 'voiceDevice', 'app_theme'].includes(key) && typeof data[key] !== 'string') continue;
      
      sanitized[key] = data[key];
    }
  }
  return saveSettings(sanitized);
});

// ---- Autostart (Windows login item) ----
ipcMain.handle('autostart:get', () => {
  if (!app.isPackaged) return false;
  const settings = app.getLoginItemSettings();
  return settings.openAtLogin;
});

ipcMain.handle('autostart:set', (_, enable) => {
  if (!app.isPackaged) return false;
  if (typeof enable !== 'boolean') return false;
  
  app.setLoginItemSettings({
    openAtLogin: enable,
    name: 'Lumina',
    path: app.getPath('exe'), // Explicitly set path to ensure version updates don't break registry
    args: ['--autostart'],
  });
  saveSettings({ autostart: enable });
  return true;
});

const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;

app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('use-fake-ui-for-media-stream');

const logPath = path.join(app.isPackaged ? app.getPath('userData') : __dirname, 'updater.log');
function log(msg) {
  const line = `[${new Date().toISOString()}] ${msg}\n`;
  try { fs.appendFileSync(logPath, line); } catch(e) {}
}

ipcMain.on('voice:log', (_, msg) => {
  if (typeof msg !== 'string') return;
  log('[VOICE] ' + msg.slice(0, 1000));
});

let mainWindow;
let tray;

// ---- Tray ----
function createTray() {
  const iconPath = path.join(__dirname, '../public/icon.png');
  const icon = nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 });
  tray = new Tray(icon);
  tray.setToolTip('Lumina');

  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Lumina Göster',
      click: () => { mainWindow?.show(); mainWindow?.focus(); },
    },
    { type: 'separator' },
    {
      label: 'Çıkış',
      click: () => { app.isQuitting = true; app.quit(); },
    },
  ]);
  tray.setContextMenu(contextMenu);

  tray.on('double-click', () => {
    mainWindow?.show();
    mainWindow?.focus();
  });
}

// ---- Window position persistence ----
let windowState = { width: 1280, height: 800 };

function saveWindowState() {
  if (!mainWindow || mainWindow.isMaximized()) return;
  try {
    const bounds = mainWindow.getBounds();
    saveSettings({ windowBounds: bounds });
  } catch (e) {}
}

function restoreWindowState() {
  const settings = loadSettings();
  if (settings.windowBounds) {
    windowState = settings.windowBounds;
  }
}

// ---- Notifications ----
ipcMain.on('notification:show', (_, data) => {
  try {
    if (!data || typeof data !== 'object') return;
    const title = typeof data.title === 'string' ? data.title : 'Lumina';
    const body = typeof data.body === 'string' ? data.body : '';

    if (mainWindow && !mainWindow.isFocused()) {
      const notification = new Notification({ title, body, icon: path.join(__dirname, '../public/icon.png') });
      notification.on('click', () => {
        mainWindow?.show();
        mainWindow?.focus();
      });
      notification.show();
    }
  } catch (e) {}
});

// Minimize to tray instead of closing
ipcMain.on('window:close', () => {
  if (tray) {
    mainWindow?.hide();
  } else {
    mainWindow?.close();
  }
});

ipcMain.on('window:minimize', () => mainWindow?.minimize());
ipcMain.on('window:maximize', () => {
  if (mainWindow?.isMaximized()) mainWindow.unmaximize();
  else mainWindow?.maximize();
});

// ---- Update system ----
function sendStatus(text, percent) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('update-status', { text, percent });
  }
}

function requestWithRedirect(urlStr, options = {}, redirectCount = 0) {
  if (redirectCount > 5) return Promise.reject(new Error('Too many redirects'));
  return new Promise((resolve, reject) => {
    const isHttps = urlStr.toLowerCase().startsWith('https');
    const net = isHttps ? https : http;
    const reqOptions = {
      rejectUnauthorized: false,
      ...options,
    };
    const req = net.get(urlStr, reqOptions, (res) => {
      if ([301, 302, 307, 308].includes(res.statusCode) && res.headers.location) {
        let nextUrl = res.headers.location;
        if (!nextUrl.startsWith('http')) {
          const parsed = new URL(urlStr);
          nextUrl = `${parsed.protocol}//${parsed.host}${nextUrl}`;
        }
        log(`Following redirect (${res.statusCode}): ${nextUrl}`);
        resolve(requestWithRedirect(nextUrl, options, redirectCount + 1));
        return;
      }
      resolve(res);
    });
    req.on('error', reject);
    req.setTimeout(15000, () => {
      req.destroy();
      reject(new Error('Request timed out after 15s'));
    });
  });
}

function httpGet(url) {
  return requestWithRedirect(url).then((res) => {
    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw new Error(`HTTP ${res.statusCode}`);
    }
    return new Promise((resolve, reject) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve(Buffer.concat(chunks)));
      res.on('error', reject);
    });
  });
}

function downloadFile(url, destPath, onProgress) {
  return requestWithRedirect(url).then((response) => {
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw new Error(`Failed to download: HTTP ${response.statusCode}`);
    }
    return new Promise((resolve, reject) => {
      const dir = path.dirname(destPath);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      const file = fs.createWriteStream(destPath);
      const totalBytes = parseInt(response.headers['content-length'] || '0', 10);
      let downloadedBytes = 0;

      response.on('data', (chunk) => {
        downloadedBytes += chunk.length;
        if (totalBytes > 0 && onProgress) {
          onProgress(Math.round((downloadedBytes / totalBytes) * 100));
        }
      });

      response.pipe(file);
      file.on('finish', () => {
        file.close();
        resolve();
      });
      file.on('error', (err) => {
        fs.unlink(destPath, () => {});
        reject(err);
      });
    });
  });
}

function sha256File(filePath) {
  return new Promise((resolve) => {
    try {
      if (!fs.existsSync(filePath)) return resolve(null);
      const hash = crypto.createHash('sha256');
      const stream = fs.createReadStream(filePath);
      stream.on('data', (d) => hash.update(d));
      stream.on('end', () => resolve(hash.digest('hex')));
      stream.on('error', () => resolve(null));
    } catch { resolve(null); }
  });
}

const PUBLIC_KEY = process.env.UPDATE_PUBLIC_KEY || '';

function verifySignature(data, signatureBase64) {
  try {
    if (!PUBLIC_KEY) {
      log('Signature verification skipped (no PUBLIC_KEY configured)');
      return true;
    }
    const verify = crypto.createVerify('SHA256');
    verify.update(data);
    verify.end();
    return verify.verify(PUBLIC_KEY, signatureBase64, 'base64');
  } catch (e) {
    log('Signature verification error: ' + e.message);
    return false;
  }
}

// Apply staged updates on startup (before window is created)
async function applyStagedUpdates(appRoot) {
  const marker = MARKER_FILE;
  if (!fs.existsSync(marker)) return false;
  try {
    log('Applying staged updates...');
    const stagedVer = fs.readFileSync(marker, 'utf8').trim();
    log('Staged version: ' + stagedVer);

    // Copy all staged files into appRoot
    const entries = fs.readdirSync(STAGING_DIR, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name === '.staged') continue;
      const src = path.join(STAGING_DIR, entry.name);
      const dst = path.join(appRoot, entry.name);
      if (entry.isDirectory()) {
        copyDirSync(src, dst);
      } else {
        fs.copyFileSync(src, dst);
      }
    }

    // Update package.json version
    const pkgPath = path.join(appRoot, 'package.json');
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    pkg.version = stagedVer;
    fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2), 'utf8');

    // Clean up staging
    fs.rmSync(STAGING_DIR, { recursive: true, force: true });
    log('Staged updates applied successfully to version ' + stagedVer);
    return true;
  } catch (e) {
    log('Failed to apply staged updates: ' + e.message);
    fs.rmSync(STAGING_DIR, { recursive: true, force: true });
    return false;
  }
}

function copyDirSync(src, dst) {
  if (!fs.existsSync(dst)) fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dst, entry.name);
    if (entry.isDirectory()) copyDirSync(s, d);
    else fs.copyFileSync(s, d);
  }
}

function hasWriteAccess(dir) {
  try {
    const testFile = path.join(dir, '.write-test');
    fs.writeFileSync(testFile, 'test');
    fs.unlinkSync(testFile);
    return true;
  } catch (e) {
    return false;
  }
}

async function checkForUpdates(silent = false) {
  try {
    if (!silent) sendStatus('Güncellemeler denetleniyor...');
    log('checkForUpdates started, silent: ' + silent);

    const versionUrl = UPDATE_BASE + '/version.json';
    const data = await httpGet(versionUrl);
    const serverInfo = JSON.parse(data.toString());
    log('Server version: ' + serverInfo.version);

    const appRoot = path.join(__dirname, '..');
    const pkgPath = path.join(appRoot, 'package.json');
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    const currentVer = pkg.version;
    log('local version: ' + currentVer + ', server version: ' + serverInfo.version);

    if (serverInfo.version === currentVer) {
      log('no update needed');
      
      const tempPath = path.join(app.getPath('temp'), 'RBG_Panel_Setup.exe');
      if (fs.existsSync(tempPath)) {
        try { fs.unlinkSync(tempPath); } catch (e) {}
      }

      if (!silent) {
        sendStatus('Güncelleme yok, uygulama başlatılıyor...');
        await new Promise((r) => setTimeout(r, 600));
        loadApp();
      }
      return;
    }

    const writeable = hasWriteAccess(appRoot);
    log('Write access to app root: ' + writeable);

    // Fetch manifest
    log('Fetching update manifest...');
    const manifestUrl = UPDATE_BASE + '/update/manifest.json';
    let manifest;
    let manifestData;
    
    try {
      manifestData = await httpGet(manifestUrl);
      if (PUBLIC_KEY) {
        try {
          const signatureUrl = UPDATE_BASE + '/update/manifest.json.sig';
          const signatureData = await httpGet(signatureUrl);
          const signature = signatureData.toString('utf8').trim();
          log('Verifying manifest signature...');
          const isSignatureValid = verifySignature(manifestData, signature);
          if (!isSignatureValid) {
            throw new Error('CRITICAL: Manifest signature verification failed!');
          }
          log('Manifest signature verified successfully.');
        } catch (sigErr) {
          log('Signature check error: ' + sigErr.message);
          throw sigErr;
        }
      }
      manifest = JSON.parse(manifestData.toString());
    } catch (e) {
      log('Manifest check failed: ' + e.message);
      if (!writeable) {
        log('Staged update impossible due to manifest failure.');
        throw e;
      }
      return fallbackFullInstaller(silent, null);
    }

    if (manifest.version !== serverInfo.version) {
      log('Manifest version mismatch, falling back to full installer');
      return fallbackFullInstaller(silent, manifest.installer_sha256);
    }

    if (!writeable) {
      log('No write access to app root, falling back to full installer.');
      return fallbackFullInstaller(silent, manifest.installer_sha256);
    }

    // Compare files and collect needed downloads
    if (!silent) sendStatus('Güncelleme dosyaları karşılaştırılıyor...');
    log('Comparing ' + manifest.files.length + ' files...');

    const toDownload = [];
    for (const file of manifest.files) {
      const localPath = path.join(appRoot, file.path);
      const localHash = await sha256File(localPath);
      if (localHash !== file.sha256) {
        toDownload.push(file);
        log('  NEED: ' + file.path + ' (local=' + (localHash || 'MISSING') + ', remote=' + file.sha256.slice(0, 16) + '...)');
      }
    }

    if (toDownload.length === 0) {
      log('All files match, only updating version number');
      pkg.version = serverInfo.version;
      fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2), 'utf8');
      if (!silent) {
        sendStatus('Güncelleme uygulandı, başlatılıyor...');
        await new Promise((r) => setTimeout(r, 600));
        loadApp();
      }
      return;
    }

    if (fs.existsSync(STAGING_DIR)) fs.rmSync(STAGING_DIR, { recursive: true, force: true });
    fs.mkdirSync(STAGING_DIR, { recursive: true });

    let downloadedCount = 0;
    for (const file of toDownload) {
      const fileUrl = UPDATE_BASE + '/update/' + serverInfo.version + '/' + file.path;
      const destPath = path.join(STAGING_DIR, file.path);
      const destDir = path.dirname(destPath);
      if (!fs.existsSync(destDir)) fs.mkdirSync(destDir, { recursive: true });

      if (!silent) {
        const pct = Math.round((downloadedCount / toDownload.length) * 100);
        sendStatus('Güncelleme indiriliyor (' + (downloadedCount + 1) + '/' + toDownload.length + ')...', pct);
      }
      log('Downloading: ' + file.path);
      await downloadFile(fileUrl, destPath);

      // Verify the SHA256 hash of the downloaded file immediately
      const downloadedHash = await sha256File(destPath);
      if (downloadedHash !== file.sha256) {
        throw new Error(`Hash mismatch for ${file.path}: expected ${file.sha256}, got ${downloadedHash}`);
      }
      log('Verified file integrity: ' + file.path);

      downloadedCount++;
    }

    // Write marker file with new version
    fs.writeFileSync(MARKER_FILE, serverInfo.version, 'utf8');
    log('All files downloaded and verified. Staging complete. Applying immediately...');

    if (!silent) {
      sendStatus('Güncelleme uygulandı, başlatılıyor...');
      await applyStagedUpdates(appRoot);
      await new Promise((r) => setTimeout(r, 800));
      loadApp();
    } else {
      log('Sending update-downloaded signal to UI');
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('update-downloaded');
      }
    }
  } catch (err) {
    console.error('[updater]', err.message);
    log('ERROR: ' + err.message + ' | stack: ' + (err.stack || ''));
    if (!silent) {
      sendStatus('Güncelleme kontrol edilemedi, başlatılıyor...');
      await new Promise((r) => setTimeout(r, 1000));
      loadApp();
    }
  }
}

// Fallback: download full installer and run silently
async function fallbackFullInstaller(silent, expectedHash) {
  log('Fallback: downloading full installer...');
  const setupUrl = UPDATE_BASE + '/RBG_Panel_Setup.exe';
  const tempPath = path.join(app.getPath('temp'), 'RBG_Panel_Setup.exe');

  try {
    if (!expectedHash) {
      // Try to fetch hash from root manifest (no signature required for fallback)
      try {
        const rootManifest = await httpGet(UPDATE_BASE + '/manifest.json');
        const manifest = JSON.parse(rootManifest.toString());
        expectedHash = manifest.installer_sha256;
        log('Got installer hash from root manifest: ' + expectedHash);
      } catch (e) {
        log('Could not fetch installer hash from manifest: ' + e.message);
      }
    }

    if (!silent) sendStatus('Tam güncelleme indiriliyor...', 0);
    await downloadFile(setupUrl, tempPath, (percent) => {
      if (!silent) sendStatus('Tam güncelleme indiriliyor...', percent);
    });

    if (expectedHash) {
      log('Verifying installer integrity...');
      const fileHash = await sha256File(tempPath);
      if (fileHash !== expectedHash) {
        throw new Error(`CRITICAL: Installer SHA256 mismatch! Expected ${expectedHash}, got ${fileHash}`);
      }
      log('Installer integrity verified successfully.');
    } else {
      log('Installer hash not available, skipping verification (marking as trusted).');
    }

    if (!silent) sendStatus('Güncelleme kuruluyor...');
    log('Running silent installer and exiting...');

    const { spawn } = require('child_process');
    const child = spawn(tempPath, ['/S'], { detached: true, stdio: 'ignore' });
    child.unref();

    await new Promise((r) => setTimeout(r, 1000));
    app.exit(0);
  } catch (err) {
    log('fallbackFullInstaller error: ' + err.message);
    if (!silent && mainWindow && !mainWindow.isDestroyed()) {
      loadApp();
      setTimeout(() => {
        mainWindow.webContents.send('update-downloaded');
      }, 2000);
    }
  }
}

function loadApp() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
    
    if (!global.updateIntervalStarted) {
      global.updateIntervalStarted = true;
      setInterval(() => {
        checkForUpdates(true);
      }, 5 * 60 * 1000);
    }
  }
}

function createMainWindow() {
  restoreWindowState();

  mainWindow = new BrowserWindow({
    ...windowState,
    minWidth: 940,
    minHeight: 600,
    frame: false,
    backgroundColor: '#1e1f22',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      devTools: isDev,
    },
    icon: path.join(__dirname, '../public/icon.png'),
    show: false,
  });

  const splashPath = path.join(__dirname, 'splash.html');
  mainWindow.loadFile(splashPath);

  // Toggle DevTools with F12 or Ctrl+Shift+I (ONLY in development)
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if ((input.control && input.shift && ['i', 'j', 'c'].includes(input.key.toLowerCase())) || input.key === 'F12') {
      if (isDev) {
        mainWindow.webContents.toggleDevTools();
      }
      event.preventDefault();
    }
  });

  // Log renderer crashes
  mainWindow.webContents.on('render-process-gone', (event, details) => {
    logCrash(new Error(`Renderer process gone: reason=${details.reason}, exitCode=${details.exitCode}`), 'RENDER_PROCESS_GONE');
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    if (!isDev) {
      // Check for staged updates and apply if any
      const appRoot = path.join(__dirname, '..');
      applyStagedUpdates(appRoot).then((applied) => {
        if (applied) {
          // If updates were applied, reload to use new files
          mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
        }
        checkForUpdates(false);
      });
    } else loadApp();
  });

  // Save window position on move/resize (debounced)
  let saveTimer;
  mainWindow.on('resize', () => { clearTimeout(saveTimer); saveTimer = setTimeout(saveWindowState, 500); });
  mainWindow.on('move', () => { clearTimeout(saveTimer); saveTimer = setTimeout(saveWindowState, 500); });
  mainWindow.on('maximize', () => mainWindow.webContents.send('window:maximized', true));
  mainWindow.on('unmaximize', () => mainWindow.webContents.send('window:maximized', false));

  mainWindow.on('close', (e) => {
    if (!app.isQuitting && tray) {
      e.preventDefault();
      mainWindow?.hide();
    }
  });

  ipcMain.handle('screen:get-sources', async () => {
    const { desktopCapturer } = require('electron');
    const sources = await desktopCapturer.getSources({
      types: ['screen', 'window'],
      thumbnailSize: { width: 150, height: 150 },
    });
    return sources.map((s) => ({
      id: s.id,
      name: s.name,
      thumbnail: s.thumbnail.toDataURL(),
    }));
  });

  ipcMain.on('check-for-updates', () => {
    log('IPC check-for-updates received');
    checkForUpdates(false);
  });

  ipcMain.on('window:apply-update', () => {
    log('IPC window:apply-update received');
    const tempPath = path.join(app.getPath('temp'), 'RBG_Panel_Setup.exe');
    if (fs.existsSync(tempPath)) {
      log('Found full installer in temp directory, running installer...');
      const { shell } = require('electron');
      shell.openPath(tempPath).then(() => {
        setTimeout(() => app.exit(0), 500);
      }).catch((e) => {
        log('Failed to open installer via shell: ' + e.message);
        const { spawn } = require('child_process');
        const child = spawn(tempPath, [], { detached: true, stdio: 'ignore' });
        child.unref();
        setTimeout(() => app.exit(0), 500);
      });
    } else {
      log('Relaunching app to apply staged updates...');
      app.relaunch();
      app.exit(0);
    }
  });
}

// Tek örnek kilidi – aynı anda yalnız bir hesap açık olabilir
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

app.whenReady().then(() => {
  createTray();

  // Enforce autostart setting from saved preferences
  if (app.isPackaged) {
    const savedSettings = loadSettings();
    if (typeof savedSettings.autostart === 'boolean') {
      app.setLoginItemSettings({
        openAtLogin: savedSettings.autostart,
        name: 'Lumina',
        args: ['--autostart'],
      });
      log('Autostart enforced: ' + savedSettings.autostart);
    }
  }

  session.defaultSession.setPermissionCheckHandler((webContents, permission) => {
    if (permission === 'media' || permission === 'display-capture') return true;
    return false;
  });
  session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
    if (permission === 'media' || permission === 'display-capture') callback(true);
    else callback(false);
  });
  createMainWindow();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
