const { contextBridge, ipcRenderer } = require('electron');

const ALLOWED_EVENTS = new Set([
  'paste-and-go',
  'open-new-tab',
  'open-incognito-tab',
  'prisma-start-download',
  'prisma-download-started',
  'prisma-download-progress',
  'prisma-download-done',
  'shortcut-action',
  'window-state-changed',
  'permission-prompt'
]);

contextBridge.exposeInMainWorld('nexaAPI', {
  // Window controls
  minimizeWindow: () => ipcRenderer.send('window-minimize'),
  maximizeWindow: () => ipcRenderer.send('window-maximize'),
  closeWindow: () => ipcRenderer.send('window-close'),
  toggleFullscreen: (forceState) => ipcRenderer.invoke('toggle-fullscreen', forceState),
  getAppInfo: () => ipcRenderer.invoke('get-app-info'),

  // AdBlocker / Shields
  getAdBlockStats: () => ipcRenderer.invoke('get-adblock-stats'),
  toggleAdBlock: (enabled) => ipcRenderer.invoke('toggle-adblock', enabled),
  setCosmeticHiding: (enabled) => ipcRenderer.invoke('set-cosmetic-hiding', enabled),

  // Network Privacy (DoH & Proxy)
  getNetworkStatus: () => ipcRenderer.invoke('get-network-status'),
  setDohConfig: (cfg) => ipcRenderer.invoke('set-doh-config', cfg),
  setProxyConfig: (cfg) => ipcRenderer.invoke('set-proxy-config', cfg),
  verifyProxyResolution: (testUrl) => ipcRenderer.invoke('verify-proxy-resolution', testUrl),

  // Prisma Downloader
  getPrismaState: () => ipcRenderer.invoke('get-prisma-state'),
  togglePrismaAutoCapture: (enabled) => ipcRenderer.invoke('toggle-prisma-autocapture', enabled),
  startMediaDownload: (payload) => ipcRenderer.invoke('start-media-download', payload),
  startDirectDownload: (payload) => ipcRenderer.invoke('start-direct-download', payload),
  cancelDownload: (downloadId) => ipcRenderer.invoke('cancel-download', downloadId),
  clearDownloadHistory: () => ipcRenderer.invoke('clear-download-history'),

  // Files & Folders
  openDownloadsFolder: () => ipcRenderer.invoke('open-downloads-folder'),
  openFileInFolder: (filePath) => ipcRenderer.invoke('open-file-in-folder', filePath),

  // Extensions
  loadCustomExtension: () => ipcRenderer.invoke('load-custom-extension'),
  getLoadedExtensions: () => ipcRenderer.invoke('get-loaded-extensions'),

  // Profiles & Chrome Import
  getChromeProfiles: () => ipcRenderer.invoke('get-chrome-profiles'),
  getChromeBookmarks: (profileId) => ipcRenderer.invoke('get-chrome-bookmarks', profileId),
  setActiveProfile: (profileId) => ipcRenderer.invoke('set-active-profile', profileId),
  getActiveProfile: () => ipcRenderer.invoke('get-active-profile'),
  getProfileSettings: () => ipcRenderer.invoke('get-profile-settings'),
  setProfileStartupPicker: (enabled) => ipcRenderer.invoke('set-profile-startup-picker', enabled),

  // KittDesk APK info
  getKittDeskApkInfo: () => ipcRenderer.invoke('get-kittdesk-apk-info'),

  // Bookmarks (Chrome/Brave-style)
  getBookmarksTree: () => ipcRenderer.invoke('get-bookmarks-tree'),
  setBookmarksBarVisible: (visible) => ipcRenderer.invoke('set-bookmarks-bar-visible', visible),
  addBookmark: (payload) => ipcRenderer.invoke('add-bookmark', payload),
  addBookmarkFolder: (payload) => ipcRenderer.invoke('add-bookmark-folder', payload),
  updateBookmarkNode: (payload) => ipcRenderer.invoke('update-bookmark-node', payload),
  moveBookmarkNode: (payload) => ipcRenderer.invoke('move-bookmark-node', payload),
  deleteBookmarkNode: (nodeId) => ipcRenderer.invoke('delete-bookmark-node', nodeId),
  findBookmarkByUrl: (url) => ipcRenderer.invoke('find-bookmark-by-url', url),
  searchBookmarks: (query) => ipcRenderer.invoke('search-bookmarks', query),
  migrateLegacyBookmarks: (list) => ipcRenderer.invoke('migrate-legacy-bookmarks', list),
  importChromeBookmarks: (chromeProfileId) => ipcRenderer.invoke('import-chrome-bookmarks', chromeProfileId),
  exportBookmarksHtml: () => ipcRenderer.invoke('export-bookmarks-html'),
  importBookmarksHtml: () => ipcRenderer.invoke('import-bookmarks-html'),

  // Privacy, Stealth, Cookies & Clear Browsing Data
  getPrivacySettings: () => ipcRenderer.invoke('get-privacy-settings'),
  updatePrivacySettings: (updates) => ipcRenderer.invoke('update-privacy-settings', updates),
  clearBrowsingData: (options) => ipcRenderer.invoke('clear-browsing-data', options),
  getCookies: (payload) => ipcRenderer.invoke('get-cookies', payload),
  deleteCookie: (payload) => ipcRenderer.invoke('delete-cookie', payload),
  deleteDomainCookies: (payload) => ipcRenderer.invoke('delete-domain-cookies', payload),

  // Native Screenshot Capture, Print, PDF & Save Page
  captureScreenshot: (payload) => ipcRenderer.invoke('capture-screenshot', payload),
  saveScreenshotQuick: (payload) => ipcRenderer.invoke('save-screenshot-quick', payload),
  saveScreenshotAs: (payload) => ipcRenderer.invoke('save-screenshot-as', payload),
  copyScreenshot: (dataUrl) => ipcRenderer.invoke('copy-screenshot', dataUrl),
  printPage: (payload) => ipcRenderer.invoke('print-page', payload),
  printToPdf: (payload) => ipcRenderer.invoke('print-to-pdf', payload),
  savePage: (payload) => ipcRenderer.invoke('save-page', payload),

  // Site Permissions
  respondPermission: (payload) => ipcRenderer.invoke('permission-response', payload),
  getSitePermissions: () => ipcRenderer.invoke('get-site-permissions'),
  clearSitePermission: (payload) => ipcRenderer.invoke('clear-site-permission', payload),

  // Event subscription
  on: (channel, handler) => {
    if (!ALLOWED_EVENTS.has(channel) || typeof handler !== 'function') {
      return () => {};
    }
    const listener = (_event, ...args) => handler(...args);
    ipcRenderer.on(channel, listener);
    return () => ipcRenderer.removeListener(channel, listener);
  }
});
