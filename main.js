const { app, BrowserWindow, ipcMain, session, Menu, shell, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const { initAdBlocker, getAdBlockStats, toggleAdBlock } = require('./adblocker');
const { initVpnProxy, setVpnProfile, toggleVpn, getVpnStatus } = require('./vpn-manager');
const { initPrismaDownloader, getPrismaState, toggleAutoCapture, startMediaDownload } = require('./prisma-manager');
const { getChromeProfiles, getChromeBookmarks, setActiveProfile, getActiveProfile } = require('./profile-manager');

let mainWindow = null;

// macOS-like window creation with custom frame & traffic lights
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 880,
    minWidth: 960,
    minHeight: 640,
    frame: false, // Custom macOS traffic lights & titlebar
    titleBarStyle: 'hidden',
    backgroundColor: '#0F172A',
    icon: path.join(__dirname, 'assets', 'nexa_logo.ico'),
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
      webviewTag: true,
      enableRemoteModule: true,
      webSecurity: true,
      allowRunningInsecureContent: false
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'index.html'));

  // Window Controls IPC
  ipcMain.on('window-minimize', () => {
    if (mainWindow) mainWindow.minimize();
  });

  ipcMain.on('window-maximize', () => {
    if (mainWindow) {
      if (mainWindow.isMaximized()) {
        mainWindow.unmaximize();
      } else {
        mainWindow.maximize();
      }
    }
  });

  ipcMain.on('window-close', () => {
    if (mainWindow) mainWindow.close();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Attach context menu to main window contents
  setupContextMenu(mainWindow.webContents);
}

// Global Context Menu Builder (Salin, Tempel, Cut, Unduh, Inspect)
function setupContextMenu(contents) {
  if (!contents || contents.isDestroyed()) return;

  contents.on('context-menu', (event, params) => {
    const targetWin = BrowserWindow.fromWebContents(contents) || (contents.getOwnerBrowserWindow ? contents.getOwnerBrowserWindow() : mainWindow);
    const menuTemplate = [];

    // 1. Text input / Editable context (Omnibox urlInput, Form fields, Inputs)
    if (params.isEditable) {
      menuTemplate.push(
        { role: 'undo', label: 'Urungkan (Undo)' },
        { role: 'redo', label: 'Ulangi (Redo)' },
        { type: 'separator' },
        { role: 'cut', label: 'Potong (Cut)' },
        { role: 'copy', label: 'Salin (Copy)' },
        { role: 'paste', label: 'Tempel (Paste)' }
      );

      const clipboardText = require('electron').clipboard.readText();
      if (clipboardText && clipboardText.trim()) {
        menuTemplate.push({
          label: 'Tempel dan Buka (Paste & Go)',
          click: () => {
            if (mainWindow && !mainWindow.isDestroyed()) {
              mainWindow.webContents.send('paste-and-go', clipboardText.trim());
            }
          }
        });
      }

      menuTemplate.push(
        { type: 'separator' },
        { role: 'selectAll', label: 'Pilih Semua (Select All)' }
      );
    } 
    // 2. Selected text on a page
    else if (params.selectionText && params.selectionText.trim()) {
      const selected = params.selectionText.trim();
      menuTemplate.push(
        { role: 'copy', label: 'Salin (Copy)' },
        {
          label: `Cari di Google "${selected.length > 25 ? selected.slice(0, 25) + '...' : selected}"`,
          click: () => {
            if (mainWindow && !mainWindow.isDestroyed()) {
              mainWindow.webContents.send('open-new-tab', `https://www.google.com/search?q=${encodeURIComponent(selected)}`);
            }
          }
        },
        { type: 'separator' },
        { role: 'selectAll', label: 'Pilih Semua' }
      );
    }

    // 3. Link context
    if (params.linkURL) {
      if (menuTemplate.length > 0) menuTemplate.push({ type: 'separator' });
      menuTemplate.push(
        {
          label: 'Buka Tautan di Tab Baru',
          click: () => {
            if (mainWindow && !mainWindow.isDestroyed()) {
              mainWindow.webContents.send('open-new-tab', params.linkURL);
            }
          }
        },
        {
          label: 'Buka di Tab Penyamaran (Incognito)',
          click: () => {
            if (mainWindow && !mainWindow.isDestroyed()) {
              mainWindow.webContents.send('open-incognito-tab', params.linkURL);
            }
          }
        },
        {
          label: 'Salin Alamat Tautan',
          click: () => require('electron').clipboard.writeText(params.linkURL)
        },
        {
          label: '⚡ Akselerasi Unduh dengan Prisma',
          click: () => {
            if (mainWindow && !mainWindow.isDestroyed()) {
              mainWindow.webContents.send('prisma-start-download', params.linkURL);
            }
          }
        }
      );
    }

    // 4. Image / Media context
    if (params.mediaType === 'image' && params.srcURL) {
      if (menuTemplate.length > 0) menuTemplate.push({ type: 'separator' });
      menuTemplate.push(
        {
          label: 'Buka Gambar di Tab Baru',
          click: () => {
            if (mainWindow && !mainWindow.isDestroyed()) {
              mainWindow.webContents.send('open-new-tab', params.srcURL);
            }
          }
        },
        {
          label: 'Salin Alamat Gambar',
          click: () => require('electron').clipboard.writeText(params.srcURL)
        },
        {
          label: '⚡ Unduh Gambar dengan Prisma',
          click: () => {
            if (mainWindow && !mainWindow.isDestroyed()) {
              mainWindow.webContents.send('prisma-start-download', params.srcURL);
            }
          }
        }
      );
    }

    // 5. Default Fallback options if empty or right clicking on body
    if (menuTemplate.length === 0) {
      menuTemplate.push(
        { role: 'undo', label: 'Urungkan (Undo)' },
        { role: 'redo', label: 'Ulangi (Redo)' },
        { type: 'separator' },
        { role: 'cut', label: 'Potong (Cut)' },
        { role: 'copy', label: 'Salin (Copy)' },
        { role: 'paste', label: 'Tempel (Paste)' },
        { role: 'selectAll', label: 'Pilih Semua' }
      );
    }

    menuTemplate.push(
      { type: 'separator' },
      { role: 'reload', label: 'Muat Ulang Halaman' },
      {
        label: 'Periksa Elemen (Inspect)',
        click: () => contents.inspectElement(params.x, params.y)
      }
    );

    const menu = Menu.buildFromTemplate(menuTemplate);
    if (targetWin && !targetWin.isDestroyed()) {
      menu.popup({ window: targetWin });
    } else {
      menu.popup();
    }
  });
}

// App lifecycle
app.whenReady().then(async () => {
  // 1. Initialize AdBlock Engine on defaultSession
  initAdBlocker(session.defaultSession);

  // 2. Initialize VPN & Encrypted Proxy manager
  initVpnProxy(session.defaultSession);

  // 3. Load KittDesk Chrome Extension if present
  const extPath = path.join(__dirname, 'kittdesk-extension');
  if (fs.existsSync(extPath)) {
    try {
      await session.defaultSession.loadExtension(extPath, { allowFileAccess: true });
      console.log('[NEXA] KittDesk Extension loaded successfully into Chromium session.');
    } catch (err) {
      console.warn('[NEXA] Note loading extension directly:', err.message);
    }
  }

  // 4. Global Right Click Context Menu for all webContents (webviews & window)
  app.on('web-contents-created', (e, contents) => {
    setupContextMenu(contents);
  });

  // 5. Create Chrome/macOS style window
  createWindow();

  // 6. Initialize Prisma Downloader Engine
  initPrismaDownloader(session.defaultSession, mainWindow);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// IPC communication for AdBlock & VPN toggles
ipcMain.handle('get-adblock-stats', () => getAdBlockStats());
ipcMain.handle('toggle-adblock', (e, enabled) => toggleAdBlock(enabled));

ipcMain.handle('get-vpn-status', () => getVpnStatus());
ipcMain.handle('toggle-vpn', (e, enabled, profileKey) => toggleVpn(session.defaultSession, enabled, profileKey));
ipcMain.handle('set-vpn-profile', (e, profileKey) => setVpnProfile(session.defaultSession, profileKey));

// Prisma Downloader IPC
ipcMain.handle('get-prisma-state', () => getPrismaState());
ipcMain.handle('toggle-prisma-autocapture', (e, enabled) => toggleAutoCapture(enabled));
ipcMain.handle('start-media-download', (e, { url, format }) => startMediaDownload(url, format, mainWindow));

// System & Folder IPC
ipcMain.handle('open-downloads-folder', () => {
  const dlPath = app.getPath('downloads');
  shell.openPath(dlPath);
  return dlPath;
});

ipcMain.handle('open-file-in-folder', (e, filePath) => {
  if (filePath && typeof filePath === 'string') {
    filePath = filePath.trim();
  }
  if (filePath && fs.existsSync(filePath)) {
    shell.showItemInFolder(filePath);
  } else {
    shell.openPath(app.getPath('downloads'));
  }
});

// Load Custom Unpacked Extension
ipcMain.handle('load-custom-extension', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory'],
    title: 'Pilih Folder Ekstensi Chrome (Unpacked)'
  });
  if (!result.canceled && result.filePaths.length > 0) {
    try {
      await session.defaultSession.loadExtension(result.filePaths[0], { allowFileAccess: true });
      return { success: true, path: result.filePaths[0] };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }
  return { canceled: true };
});

// Profile Management IPC (Chrome Import)
ipcMain.handle('get-chrome-profiles', () => getChromeProfiles());
ipcMain.handle('get-chrome-bookmarks', (e, profileId) => getChromeBookmarks(profileId));
ipcMain.handle('set-active-profile', (e, profileId) => setActiveProfile(profileId));
ipcMain.handle('get-active-profile', () => getActiveProfile());

ipcMain.handle('get-kittdesk-apk-info', () => {
  const apkPath = path.resolve('C:\\Users\\asist\\.gemini\\antigravity\\scratch\\deskdrop\\KittDesk.apk');
  return {
    exists: fs.existsSync(apkPath),
    path: apkPath,
    filename: 'KittDesk.apk'
  };
});



