const { app, BrowserWindow, ipcMain, session } = require('electron');
const path = require('path');
const { v4: uuidv4 } = require('crypto');

const SERVER_URL = 'http://localhost:3000';
const isDev = !app.isPackaged;

let mainWindow = null;

// ── Create main window ────────────────────────────────────────────────────
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    title: 'Students Manager',
    frame: true,
    resizable: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      webviewTag: true,          // Enable <webview> tag for Google Meet
      sandbox: false,            // Required for webview
    },
  });

  // Load renderer
  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  if (isDev) {
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  }

  // ── Window focus/blur events → send to renderer ───────────────────────
  mainWindow.on('blur', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('window:blur');
    }
  });

  mainWindow.on('focus', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('window:focus');
    }
  });

  mainWindow.on('hide', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('window:blur');
    }
  });

  mainWindow.on('show', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('window:focus');
    }
  });

  mainWindow.on('minimize', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('window:blur');
    }
  });

  mainWindow.on('restore', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('window:focus');
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// ── App lifecycle ─────────────────────────────────────────────────────────
app.whenReady().then(() => {
  // Allow Google Meet permissions (camera, microphone)
  session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
    const allowedPermissions = ['media', 'audioCapture', 'videoCapture', 'notifications'];
    callback(allowedPermissions.includes(permission));
  });

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// ── Prevent new windows ───────────────────────────────────────────────────
app.on('web-contents-created', (_, contents) => {
  contents.setWindowOpenHandler(() => ({ action: 'deny' }));

  contents.on('will-navigate', (event, url) => {
    // Allow only Meet and Google Auth
    const allowed = ['meet.google.com', 'accounts.google.com', 'localhost'];
    const isAllowed = allowed.some(host => url.includes(host));
    if (!isAllowed && url.startsWith('http')) {
      event.preventDefault();
      console.log('[Nav blocked]', url);
    }
  });
});

// ── IPC Handlers ─────────────────────────────────────────────────────────
ipcMain.handle('get:studentId', () => {
  return `stu_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
});
