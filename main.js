const { app, BrowserWindow, ipcMain, session, Menu, shell, dialog, clipboard, webContents, nativeImage, desktopCapturer } = require('electron');
const path = require('path');
const fs = require('fs');

const {
  initAdBlocker,
  attachSessionHooks,
  getAdBlockStats,
  toggleAdBlock,
  setCosmeticHiding
} = require('./adblocker');
const {
  initNetworkPrivacy,
  registerNetworkSession,
  setDohConfig,
  setProxyConfig,
  verifyProxyResolution,
  getNetworkStatus
} = require('./vpn-manager');
const {
  attachPrismaToSession,
  getPrismaState,
  toggleAutoCapture,
  startMediaDownload,
  startDirectDownload,
  cancelDownload,
  clearDownloadHistory
} = require('./prisma-manager');
const {
  initProfileManager,
  getChromeProfiles,
  getChromeBookmarks,
  getChromeBookmarksRaw,
  setActiveProfile,
  getActiveProfile,
  setShowPickerOnStartup,
  getProfileSettings
} = require('./profile-manager');
const {
  initBookmarkManager,
  getBookmarksTree,
  setBookmarksBarVisible,
  addBookmark,
  addFolder,
  updateBookmarkNode,
  moveBookmarkNode,
  deleteBookmarkNode,
  findBookmarkByUrl,
  searchBookmarks,
  importChromeBookmarksTree,
  exportBookmarksHtml,
  importBookmarksHtml,
  migrateLegacyBookmarks
} = require('./bookmark-manager');
const {
  initPrivacyManager,
  getPrivacySettings,
  updatePrivacySettings,
  getCleanChromeUserAgent,
  attachPrivacyToSession,
  clearBrowsingData,
  listCookies,
  deleteCookie,
  deleteDomainCookies,
  getStealthPageScript
} = require('./privacy-manager');
const { attachContextMenu } = require('./context-menu');
const { attachShortcutRouter } = require('./shortcut-router');
const {
  initPermissionsManager,
  attachPermissionsToSession,
  resolvePermissionPrompt,
  getAllSitePermissions,
  clearSitePermission,
  isAllowedExternalProtocol
} = require('./permissions-manager');
const {
  captureTarget,
  saveScreenshotToDownloads,
  saveScreenshotAs,
  copyScreenshotDataUrl,
  printPageTarget,
  printTargetToPdf,
  saveTargetPageHtml
} = require('./screenshot-manager');

// Chromium privacy & ECH switches before ready
app.commandLine.appendSwitch('disable-blink-features', 'AutomationControlled');
app.commandLine.appendSwitch('enable-features', 'EncryptedClientHello');

let mainWindow = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 880,
    minWidth: 960,
    minHeight: 640,
    frame: false,
    ...(process.platform === 'darwin' ? { titleBarStyle: 'hidden' } : {}),
    backgroundColor: '#0B0A09',
    icon: path.join(__dirname, 'assets', 'nexa_logo.png'),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false,
      preload: path.join(__dirname, 'preload.js'),
      webviewTag: true,
      webSecurity: true,
      allowRunningInsecureContent: false
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'index.html'));

  // Attach unified keyboard shortcut router on host chrome as well
  attachShortcutRouter(mainWindow.webContents, (evt) => sendToMain('shortcut-action', evt));

  // Protect browser chrome from accidental file/URL drop navigation
  mainWindow.webContents.on('will-navigate', (event, targetUrl) => {
    const appIndexUrl = `file://${path.join(__dirname, 'index.html').replace(/\\/g, '/')}`;
    if (targetUrl && !targetUrl.startsWith(appIndexUrl)) {
      event.preventDefault();
      if (/^(https?|file):\/\//i.test(targetUrl)) {
        sendToMain('open-new-tab', { url: targetUrl, background: false });
      }
    }
  });

  // Mouse side buttons (Back / Forward) & multimedia browser keys on Windows/Linux
  mainWindow.on('app-command', (_event, cmd) => {
    const commandMap = {
      'browser-backward': 'go-back',
      'browser-forward': 'go-forward',
      'browser-refresh': 'reload',
      'browser-stop': 'stop-loading',
      'browser-home': 'go-home'
    };
    const action = commandMap[cmd];
    if (action) {
      sendToMain('shortcut-action', { action, sourceType: 'app-command' });
    }
  });

  mainWindow.on('maximize', () => sendToMain('window-state-changed', { maximized: true }));
  mainWindow.on('unmaximize', () => sendToMain('window-state-changed', { maximized: false }));
  mainWindow.on('enter-full-screen', () => sendToMain('window-state-changed', { fullscreen: true }));
  mainWindow.on('leave-full-screen', () => sendToMain('window-state-changed', { fullscreen: false }));

  // Harden webview creation & enable spellcheck (Chrome parity)
  mainWindow.webContents.on('will-attach-webview', (event, webPreferences) => {
    delete webPreferences.preload;
    webPreferences.nodeIntegration = false;
    webPreferences.contextIsolation = true;
    webPreferences.webSecurity = true;
    webPreferences.allowRunningInsecureContent = false;
    webPreferences.spellcheck = true;
  });

  // Ensure every attached webview receives context menu, shortcuts, clean UA & session protections
  mainWindow.webContents.on('did-attach-webview', (_event, guestContents) => {
    setupContextMenu(guestContents);
    attachShortcutRouter(guestContents, (evt) => sendToMain('shortcut-action', evt));
    applyCleanUserAgentToContents(guestContents);
    registerSessionCapabilities(guestContents.session);
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function sendToMain(channel, payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, payload);
  }
}

function setupContextMenu(contents) {
  attachContextMenu(contents, {
    BrowserWindow,
    Menu,
    clipboard,
    shell,
    sendToMain,
    getMainWindow: () => mainWindow
  });
}

function applyCleanUserAgentToContents(contents) {
  if (!contents || typeof contents.setUserAgent !== 'function') return;
  if (getPrivacySettings().cleanUserAgent) {
    const cleanUa = getCleanChromeUserAgent(app.userAgentFallback);
    contents.setUserAgent(cleanUa);
  }
}

function isOAuthPopupUrl(rawUrl) {
  if (!rawUrl || !/^https?:\/\//i.test(rawUrl)) return false;
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();
    const pathname = parsed.pathname.toLowerCase();
    if (
      host === 'accounts.google.com' ||
      host === 'accounts.youtube.com' ||
      host === 'appleid.apple.com' ||
      host === 'idmsa.apple.com' ||
      host === 'login.microsoftonline.com' ||
      host === 'login.live.com' ||
      host.endsWith('.auth0.com') ||
      host.endsWith('.okta.com')
    ) {
      return true;
    }
    if (
      pathname.includes('/oauth') ||
      pathname.includes('/authorize') ||
      pathname.includes('/signin') ||
      pathname.includes('/login/oauth')
    ) {
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

function registerSessionCapabilities(targetSession) {
  if (!targetSession) return;
  attachSessionHooks(targetSession);
  registerNetworkSession(targetSession);
  attachPrivacyToSession(targetSession);
  attachPermissionsToSession(targetSession, { sendToMain, desktopCapturer });
  attachPrismaToSession(targetSession, () => mainWindow, () => app.getPath('downloads'));
}

app.whenReady().then(async () => {
  const userDataDir = app.getPath('userData');
  initProfileManager(userDataDir);
  initBookmarkManager(userDataDir);
  initPrivacyManager(userDataDir);
  initPermissionsManager(userDataDir);

  if (getPrivacySettings().cleanUserAgent) {
    app.userAgentFallback = getCleanChromeUserAgent(app.userAgentFallback);
  }

  await initAdBlocker(session.defaultSession, userDataDir);
  await initNetworkPrivacy(session.defaultSession, { app, userDataDir });
  attachPrivacyToSession(session.defaultSession);
  attachPermissionsToSession(session.defaultSession, { sendToMain, desktopCapturer });
  attachPrismaToSession(session.defaultSession, () => mainWindow, () => app.getPath('downloads'));

  const extPath = path.join(__dirname, 'kittdesk-extension');
  if (fs.existsSync(extPath)) {
    try {
      await session.defaultSession.loadExtension(extPath, { allowFileAccess: true });
    } catch (err) {
      console.warn('[NEXA] Note loading KittDesk extension:', err.message);
    }
  }

  app.on('web-contents-created', (_e, contents) => {
    setupContextMenu(contents);
    const wcType = contents.getType();

    if (wcType === 'webview' || (wcType === 'window' && mainWindow && contents !== mainWindow.webContents)) {
      attachShortcutRouter(contents, (evt) => sendToMain('shortcut-action', evt));
      applyCleanUserAgentToContents(contents);
      registerSessionCapabilities(contents.session);

      contents.on('will-navigate', (navEvent, navUrl) => {
        if (isAllowedExternalProtocol(navUrl)) {
          navEvent.preventDefault();
          shell.openExternal(navUrl).catch(() => {});
        }
      });

      contents.on('dom-ready', () => {
        const script = getStealthPageScript();
        if (script) {
          contents.executeJavaScript(script).catch(() => {});
        }
      });

      contents.setWindowOpenHandler(({ url, disposition }) => {
        if (!url) return { action: 'deny' };
        if (isAllowedExternalProtocol(url)) {
          shell.openExternal(url).catch(() => {});
          return { action: 'deny' };
        }
        if (!url.startsWith('http://') && !url.startsWith('https://') && !url.startsWith('view-source:')) {
          return { action: 'deny' };
        }
        // Preserve window.opener & shared profile session for OAuth / SSO sign-in popups
        if (disposition === 'new-window' || isOAuthPopupUrl(url)) {
          return {
            action: 'allow',
            overrideBrowserWindowOptions: {
              width: 520,
              height: 680,
              autoHideMenuBar: true,
              backgroundColor: '#0B0A09',
              webPreferences: {
                nodeIntegration: false,
                contextIsolation: true,
                sandbox: true,
                webSecurity: true,
                allowRunningInsecureContent: false
              }
            }
          };
        }
        sendToMain('open-new-tab', {
          url,
          background: disposition === 'background-tab'
        });
        return { action: 'deny' };
      });
    }
  });

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// Window Controls IPC
ipcMain.on('window-minimize', () => {
  if (mainWindow) mainWindow.minimize();
});

ipcMain.on('window-maximize', () => {
  if (mainWindow) {
    if (mainWindow.isMaximized()) mainWindow.unmaximize();
    else mainWindow.maximize();
  }
});

ipcMain.on('window-close', () => {
  if (mainWindow) mainWindow.close();
});

ipcMain.handle('toggle-fullscreen', (_e, forceState = null) => {
  if (!mainWindow || mainWindow.isDestroyed()) return false;
  const next = typeof forceState === 'boolean' ? forceState : !mainWindow.isFullScreen();
  mainWindow.setFullScreen(next);
  return mainWindow.isFullScreen();
});

ipcMain.handle('get-app-info', () => ({
  version: app.getVersion(),
  electronVersion: process.versions.electron,
  chromeVersion: process.versions.chrome,
  platform: process.platform
}));

// AdBlock / Shields IPC
ipcMain.handle('get-adblock-stats', () => getAdBlockStats());
ipcMain.handle('toggle-adblock', (_e, enabled) => toggleAdBlock(enabled));
ipcMain.handle('set-cosmetic-hiding', (_e, enabled) => setCosmeticHiding(enabled));

// Network Privacy (DoH & Proxy) IPC
ipcMain.handle('get-network-status', () => getNetworkStatus());
ipcMain.handle('set-doh-config', (_e, cfg) => setDohConfig(cfg));
ipcMain.handle('set-proxy-config', (_e, cfg) => setProxyConfig(cfg));
ipcMain.handle('verify-proxy-resolution', (_e, testUrl) =>
  verifyProxyResolution(session.defaultSession, testUrl)
);

// Prisma Downloader IPC
ipcMain.handle('get-prisma-state', () => getPrismaState());
ipcMain.handle('toggle-prisma-autocapture', (_e, enabled) => toggleAutoCapture(enabled));
ipcMain.handle('start-media-download', (_e, { url, format }) =>
  startMediaDownload(url, format, mainWindow, { downloadDir: app.getPath('downloads') })
);
ipcMain.handle('start-direct-download', (_e, { url, connections }) =>
  startDirectDownload(url, mainWindow, {
    downloadDir: app.getPath('downloads'),
    connections
  })
);
ipcMain.handle('cancel-download', (_e, downloadId) => cancelDownload(downloadId));
ipcMain.handle('clear-download-history', () => clearDownloadHistory());

// System & Folder IPC
ipcMain.handle('open-downloads-folder', () => {
  const dlPath = app.getPath('downloads');
  shell.openPath(dlPath);
  return dlPath;
});

ipcMain.handle('open-file-in-folder', (_e, filePath) => {
  if (filePath && typeof filePath === 'string') {
    const trimmed = filePath.trim();
    if (trimmed && fs.existsSync(trimmed)) {
      shell.showItemInFolder(trimmed);
      return true;
    }
  }
  shell.openPath(app.getPath('downloads'));
  return false;
});

// Extensions IPC
ipcMain.handle('load-custom-extension', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory'],
    title: 'Pilih Folder Ekstensi Chrome (Unpacked)'
  });
  if (!result.canceled && result.filePaths.length > 0) {
    try {
      const ext = await session.defaultSession.loadExtension(result.filePaths[0], {
        allowFileAccess: true
      });
      return { success: true, path: result.filePaths[0], name: ext.name, version: ext.version };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }
  return { canceled: true };
});

ipcMain.handle('get-loaded-extensions', () => {
  try {
    return session.defaultSession.getAllExtensions().map((ext) => ({
      id: ext.id,
      name: ext.name,
      version: ext.version
    }));
  } catch {
    return [];
  }
});

// Profile Management IPC
ipcMain.handle('get-chrome-profiles', () => getChromeProfiles());
ipcMain.handle('get-chrome-bookmarks', (_e, profileId) => getChromeBookmarks(profileId));
ipcMain.handle('set-active-profile', (_e, profileId) => setActiveProfile(profileId));
ipcMain.handle('get-active-profile', () => getActiveProfile());
ipcMain.handle('get-profile-settings', () => getProfileSettings());
ipcMain.handle('set-profile-startup-picker', (_e, enabled) => setShowPickerOnStartup(enabled));

ipcMain.handle('get-kittdesk-apk-info', () => {
  const candidates = [
    path.join(__dirname, 'assets', 'KittDesk.apk'),
    path.join(app.getPath('downloads'), 'KittDesk.apk')
  ];
  const found = candidates.find((p) => fs.existsSync(p)) || candidates[0];
  return {
    exists: fs.existsSync(found),
    path: found,
    filename: 'KittDesk.apk'
  };
});

// Bookmarks Management IPC (Chrome/Brave-style)
function currentProfileId() {
  return getActiveProfile()?.id || 'Default';
}

ipcMain.handle('get-bookmarks-tree', () => getBookmarksTree(currentProfileId()));
ipcMain.handle('set-bookmarks-bar-visible', (_e, visible) =>
  setBookmarksBarVisible(currentProfileId(), visible)
);
ipcMain.handle('add-bookmark', (_e, payload) => addBookmark(currentProfileId(), payload));
ipcMain.handle('add-bookmark-folder', (_e, payload) => addFolder(currentProfileId(), payload));
ipcMain.handle('update-bookmark-node', (_e, { nodeId, updates }) =>
  updateBookmarkNode(currentProfileId(), nodeId, updates)
);
ipcMain.handle('move-bookmark-node', (_e, { nodeId, targetParentId, targetIndex }) =>
  moveBookmarkNode(currentProfileId(), nodeId, targetParentId, targetIndex)
);
ipcMain.handle('delete-bookmark-node', (_e, nodeId) =>
  deleteBookmarkNode(currentProfileId(), nodeId)
);
ipcMain.handle('find-bookmark-by-url', (_e, url) => findBookmarkByUrl(currentProfileId(), url));
ipcMain.handle('search-bookmarks', (_e, query) => searchBookmarks(currentProfileId(), query));
ipcMain.handle('migrate-legacy-bookmarks', (_e, list) =>
  migrateLegacyBookmarks(currentProfileId(), list)
);

ipcMain.handle('import-chrome-bookmarks', (_e, chromeProfileId) => {
  const roots = getChromeBookmarksRaw(chromeProfileId || currentProfileId());
  return importChromeBookmarksTree(currentProfileId(), roots);
});

ipcMain.handle('export-bookmarks-html', async () => {
  const result = await dialog.showSaveDialog(mainWindow, {
    title: 'Ekspor Bookmark (HTML)',
    defaultPath: path.join(app.getPath('downloads'), 'nexa-bookmarks.html'),
    filters: [{ name: 'HTML Bookmarks', extensions: ['html', 'htm'] }]
  });
  if (result.canceled || !result.filePath) return { canceled: true };
  const html = exportBookmarksHtml(currentProfileId());
  fs.writeFileSync(result.filePath, html, 'utf8');
  return { success: true, filePath: result.filePath };
});

ipcMain.handle('import-bookmarks-html', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Impor Bookmark dari HTML (Chrome/Brave/Firefox)',
    properties: ['openFile'],
    filters: [{ name: 'HTML Bookmarks', extensions: ['html', 'htm'] }]
  });
  if (result.canceled || !result.filePaths?.length) return { canceled: true };
  const html = fs.readFileSync(result.filePaths[0], 'utf8');
  const stats = importBookmarksHtml(currentProfileId(), html);
  return { success: true, ...stats };
});

// Privacy, Stealth, Cookies & Clear Browsing Data IPC
function getActiveProfileSession(partitionOverride = null) {
  if (partitionOverride) return session.fromPartition(partitionOverride);
  const prof = getActiveProfile();
  return prof?.partition ? session.fromPartition(prof.partition) : session.defaultSession;
}

ipcMain.handle('get-privacy-settings', () => getPrivacySettings());
ipcMain.handle('update-privacy-settings', (_e, updates) => {
  const next = updatePrivacySettings(updates);
  if (next.cleanUserAgent) {
    app.userAgentFallback = getCleanChromeUserAgent(app.userAgentFallback);
  }
  return next;
});

ipcMain.handle('clear-browsing-data', (_e, options) => {
  // Ensure active profile session is tracked even if no tab opened yet
  attachPrivacyToSession(getActiveProfileSession());
  return clearBrowsingData(options);
});

ipcMain.handle('get-cookies', (_e, { domain, partition } = {}) =>
  listCookies(getActiveProfileSession(partition), domain)
);

ipcMain.handle('delete-cookie', (_e, { url, name, partition }) =>
  deleteCookie(getActiveProfileSession(partition), url, name)
);

ipcMain.handle('delete-domain-cookies', (_e, { domain, partition }) =>
  deleteDomainCookies(getActiveProfileSession(partition), domain)
);

// Screenshot, Print, PDF & Save Page IPC
ipcMain.handle('capture-screenshot', (_e, { mode, webContentsId, pageTitle, rect } = {}) =>
  captureTarget({
    mode,
    webContentsId,
    pageTitle,
    rect,
    webContentsModule: webContents,
    mainWindow,
    clipboard
  })
);

ipcMain.handle('save-screenshot-quick', (_e, { dataUrl, filename } = {}) =>
  saveScreenshotToDownloads({
    dataUrl,
    filename,
    downloadsDir: app.getPath('downloads'),
    nativeImage
  })
);

ipcMain.handle('save-screenshot-as', (_e, { dataUrl, filename } = {}) =>
  saveScreenshotAs({
    dataUrl,
    filename,
    downloadsDir: app.getPath('downloads'),
    dialog,
    mainWindow,
    nativeImage
  })
);

ipcMain.handle('copy-screenshot', (_e, dataUrl) =>
  copyScreenshotDataUrl({ dataUrl, clipboard, nativeImage })
);

ipcMain.handle('print-page', (_e, { webContentsId } = {}) =>
  printPageTarget({
    webContentsId,
    webContentsModule: webContents,
    mainWindow
  })
);

ipcMain.handle('print-to-pdf', (_e, { webContentsId, pageTitle } = {}) =>
  printTargetToPdf({
    webContentsId,
    pageTitle,
    downloadsDir: app.getPath('downloads'),
    webContentsModule: webContents,
    mainWindow,
    dialog
  })
);

ipcMain.handle('save-page', (_e, { webContentsId, pageTitle } = {}) =>
  saveTargetPageHtml({
    webContentsId,
    pageTitle,
    downloadsDir: app.getPath('downloads'),
    webContentsModule: webContents,
    mainWindow,
    dialog
  })
);

// Site Permissions IPC
ipcMain.handle('permission-response', (_e, { requestId, allow, remember } = {}) =>
  resolvePermissionPrompt(requestId, { allow, remember })
);

ipcMain.handle('get-site-permissions', () => getAllSitePermissions());

ipcMain.handle('clear-site-permission', (_e, { origin, permission } = {}) =>
  clearSitePermission(origin, permission)
);
