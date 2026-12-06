/**
 * NEXA Kitt Browser - Core Client Controller
 * Uses context-isolated window.nexaAPI (zero Node integration in renderer)
 */

const api = window.nexaAPI;

// DOM Elements
const winClose = document.getElementById('winClose');
const winMinimize = document.getElementById('winMinimize');
const winMaximize = document.getElementById('winMaximize');
const nexaBrandVersion = document.getElementById('nexaBrandVersion');

const tabStrip = document.getElementById('tabStrip');
const newTabBtn = document.getElementById('newTabBtn');
const webviewsContainer = document.getElementById('webviewsContainer');

const btnBack = document.getElementById('btnBack');
const btnForward = document.getElementById('btnForward');
const btnReload = document.getElementById('btnReload');
const securityIcon = document.getElementById('securityIcon');
const omniboxWrap = document.getElementById('omniboxWrap');
const urlInput = document.getElementById('urlInput');
const omniboxDropdown = document.getElementById('omniboxDropdown');
const pageLoadProgress = document.getElementById('pageLoadProgress');
const linkStatusPill = document.getElementById('linkStatusPill');
const zoomBadge = document.getElementById('zoomBadge');
const btnFindToggle = document.getElementById('btnFindToggle');
const btnDevTools = document.getElementById('btnDevTools');

// Site Permission Banner Elements
const permissionBar = document.getElementById('permissionBar');
const permOriginText = document.getElementById('permOriginText');
const permLabelText = document.getElementById('permLabelText');
const permRememberCheck = document.getElementById('permRememberCheck');
const btnPermAllow = document.getElementById('btnPermAllow');
const btnPermDeny = document.getElementById('btnPermDeny');

// Interactive Area Snip Overlay Elements
const snipOverlay = document.getElementById('snipOverlay');
const snipHintBar = document.getElementById('snipHintBar');
const snipSelectionBox = document.getElementById('snipSelectionBox');
const btnCancelSnip = document.getElementById('btnCancelSnip');

const btnSettings = document.getElementById('btnSettings');
const starIcon = document.getElementById('starIcon');
const btnBookmark = document.getElementById('btnBookmark');
const dynamicBookmarks = document.getElementById('dynamicBookmarks');
const bookmarksBar = document.getElementById('bookmarksBar');

// Find Bar
const findBar = document.getElementById('findBar');
const findInput = document.getElementById('findInput');
const findCount = document.getElementById('findCount');
const findPrevBtn = document.getElementById('findPrevBtn');
const findNextBtn = document.getElementById('findNextBtn');
const findCloseBtn = document.getElementById('findCloseBtn');

// Shields Elements
const shieldBtn = document.getElementById('shieldBtn');
const shieldCountBadge = document.getElementById('shieldCountBadge');
const shieldStatusBadge = document.getElementById('shieldStatusBadge');
const shieldEngineInfo = document.getElementById('shieldEngineInfo');
const shieldPopover = document.getElementById('shieldPopover');
const shieldToggleInput = document.getElementById('shieldToggleInput');
const statAdsBlocked = document.getElementById('statAdsBlocked');
const statTrackersBlocked = document.getElementById('statTrackersBlocked');

// Network Privacy Elements
const vpnBtn = document.getElementById('vpnBtn');
const vpnText = document.getElementById('vpnText');
const vpnPopover = document.getElementById('vpnPopover');
const vpnPopoverBadge = document.getElementById('vpnPopoverBadge');
const dohToggleInput = document.getElementById('dohToggleInput');
const dohProvidersList = document.getElementById('dohProvidersList');
const customDohInput = document.getElementById('customDohInput');
const btnApplyCustomDoh = document.getElementById('btnApplyCustomDoh');
const proxyToggleInput = document.getElementById('proxyToggleInput');
const proxyModeSelect = document.getElementById('proxyModeSelect');
const proxyUrlInput = document.getElementById('proxyUrlInput');
const proxyBypassInput = document.getElementById('proxyBypassInput');
const btnApplyProxy = document.getElementById('btnApplyProxy');
const btnVerifyProxy = document.getElementById('btnVerifyProxy');
const proxyVerifyResult = document.getElementById('proxyVerifyResult');

// Prisma Downloader Elements
const prismaBtn = document.getElementById('prismaBtn');
const prismaBadge = document.getElementById('prismaBadge');
const prismaPopover = document.getElementById('prismaPopover');
const prismaAutoCaptureToggle = document.getElementById('prismaAutoCaptureToggle');
const tabPrismaActive = document.getElementById('tabPrismaActive');
const tabPrismaGrabber = document.getElementById('tabPrismaGrabber');
const tabPrismaAdd = document.getElementById('tabPrismaAdd');
const panelPrismaActive = document.getElementById('panelPrismaActive');
const panelPrismaGrabber = document.getElementById('panelPrismaGrabber');
const panelPrismaAdd = document.getElementById('panelPrismaAdd');
const prismaDownloadsList = document.getElementById('prismaDownloadsList');
const prismaEmptyState = document.getElementById('prismaEmptyState');
const btnGrabMedia = document.getElementById('btnGrabMedia');
const prismaMediaUrlInput = document.getElementById('prismaMediaUrlInput');
const ytDlpStatusHint = document.getElementById('ytDlpStatusHint');
const btnStartDirectDownload = document.getElementById('btnStartDirectDownload');
const prismaDirectUrlInput = document.getElementById('prismaDirectUrlInput');
const btnOpenDownloadsFolder = document.getElementById('btnOpenDownloadsFolder');
const btnClearDownloadHistory = document.getElementById('btnClearDownloadHistory');
const btnAutoPasteCurrentTab = document.getElementById('btnAutoPasteCurrentTab');

// Settings Elements
const settingsPopover = document.getElementById('settingsPopover');
const closeSettingsBtn = document.getElementById('closeSettingsBtn');
const btnSettingOpenDownloads = document.getElementById('btnSettingOpenDownloads');
const btnLoadCustomExt = document.getElementById('btnLoadCustomExt');
const loadedExtensionsList = document.getElementById('loadedExtensionsList');
const searchEngineSelect = document.getElementById('searchEngineSelect');
const settingCosmeticToggle = document.getElementById('settingCosmeticToggle');
const settingYtSkipToggle = document.getElementById('settingYtSkipToggle');
const settingBookmarksBarToggle = document.getElementById('settingBookmarksBarToggle');
const btnOpenBookmarksFromSettings = document.getElementById('btnOpenBookmarksFromSettings');
const btnOpenClearDataFromSettings = document.getElementById('btnOpenClearDataFromSettings');
const settingCleanUaToggle = document.getElementById('settingCleanUaToggle');
const settingBlock3pCookiesToggle = document.getElementById('settingBlock3pCookiesToggle');
const settingWebRtcToggle = document.getElementById('settingWebRtcToggle');
const settingFingerprintToggle = document.getElementById('settingFingerprintToggle');
const btnOpenProfilePicker = document.getElementById('btnOpenProfilePicker');
const btnPrintPageFromSettings = document.getElementById('btnPrintPageFromSettings');
const btnSavePdfFromSettings = document.getElementById('btnSavePdfFromSettings');
const btnSavePageFromSettings = document.getElementById('btnSavePageFromSettings');
const btnFullscreenFromSettings = document.getElementById('btnFullscreenFromSettings');
const appVersionFooter = document.getElementById('appVersionFooter');

// Bookmark Popover, Menus & Manager Elements
const btnOpenBookmarkManager = document.getElementById('btnOpenBookmarkManager');
const bookmarkPopover = document.getElementById('bookmarkPopover');
const bmPopoverHeading = document.getElementById('bmPopoverHeading');
const bmPopoverCloseBtn = document.getElementById('bmPopoverCloseBtn');
const bmEditTitle = document.getElementById('bmEditTitle');
const bmEditFolder = document.getElementById('bmEditFolder');
const bmMoreManagerBtn = document.getElementById('bmMoreManagerBtn');
const bmRemoveBtn = document.getElementById('bmRemoveBtn');
const bmDoneBtn = document.getElementById('bmDoneBtn');
const bookmarkFolderMenu = document.getElementById('bookmarkFolderMenu');
const bookmarkContextMenu = document.getElementById('bookmarkContextMenu');
const bookmarkManagerOverlay = document.getElementById('bookmarkManagerOverlay');
const closeBmManagerBtn = document.getElementById('closeBmManagerBtn');
const bmManagerSearch = document.getElementById('bmManagerSearch');
const bmNewFolderBtn = document.getElementById('bmNewFolderBtn');
const bmNewUrlBtn = document.getElementById('bmNewUrlBtn');
const bmImportHtmlBtn = document.getElementById('bmImportHtmlBtn');
const bmExportHtmlBtn = document.getElementById('bmExportHtmlBtn');
const bmInlineEditor = document.getElementById('bmInlineEditor');
const bmInlineTitle = document.getElementById('bmInlineTitle');
const bmInlineUrl = document.getElementById('bmInlineUrl');
const bmInlineFolder = document.getElementById('bmInlineFolder');
const bmInlineSaveBtn = document.getElementById('bmInlineSaveBtn');
const bmInlineCancelBtn = document.getElementById('bmInlineCancelBtn');
const bmFolderSidebar = document.getElementById('bmFolderSidebar');
const bmItemsContainer = document.getElementById('bmItemsContainer');

// Profile Elements
const profilePickerBtn = document.getElementById('profilePickerBtn');
const activeProfileAvatar = document.getElementById('activeProfileAvatar');
const activeProfileName = document.getElementById('activeProfileName');
const profileModalOverlay = document.getElementById('profileModalOverlay');
const closeProfileModalBtn = document.getElementById('closeProfileModalBtn');
const profileCardsGrid = document.getElementById('profileCardsGrid');
const btnGuestMode = document.getElementById('btnGuestMode');
const profileStartupToggle = document.getElementById('profileStartupToggle');

// KittDesk Elements
const kittDeskToggleBtn = document.getElementById('kittDeskToggleBtn');
const kittDeskDrawer = document.getElementById('kittDeskDrawer');
const closeDrawerBtn = document.getElementById('closeDrawerBtn');
const btnDownloadApkDirect = document.getElementById('btnDownloadApkDirect');

// History & Incognito Elements
const incognitoBadge = document.getElementById('incognitoBadge');
const btnHistory = document.getElementById('btnHistory');
const btnOpenIncognitoTab = document.getElementById('btnOpenIncognitoTab');
const btnOpenHistoryFromSettings = document.getElementById('btnOpenHistoryFromSettings');
const btnIncognitoMode = document.getElementById('btnIncognitoMode');
const historyModalOverlay = document.getElementById('historyModalOverlay');
const closeHistoryModalBtn = document.getElementById('closeHistoryModalBtn');
const btnOpenClearDataFromHistory = document.getElementById('btnOpenClearDataFromHistory');
const btnClearAllHistory = document.getElementById('btnClearAllHistory');
const historySearchInput = document.getElementById('historySearchInput');
const historyListContainer = document.getElementById('historyListContainer');

// Clear Browsing Data & Cookie Inspector Elements
const clearDataOverlay = document.getElementById('clearDataOverlay');
const closeClearDataBtn = document.getElementById('closeClearDataBtn');
const tabClearBrowsing = document.getElementById('tabClearBrowsing');
const tabCookieInspector = document.getElementById('tabCookieInspector');
const panelClearBrowsing = document.getElementById('panelClearBrowsing');
const panelCookieInspector = document.getElementById('panelCookieInspector');
const clearOptHistory = document.getElementById('clearOptHistory');
const clearOptCookies = document.getElementById('clearOptCookies');
const clearOptCache = document.getElementById('clearOptCache');
const clearOptSiteData = document.getElementById('clearOptSiteData');
const clearOptOrigin = document.getElementById('clearOptOrigin');
const btnExecuteClearData = document.getElementById('btnExecuteClearData');
const cookieSearchInput = document.getElementById('cookieSearchInput');
const btnRefreshCookies = document.getElementById('btnRefreshCookies');
const cookieListContainer = document.getElementById('cookieListContainer');
const toastContainer = document.getElementById('toastContainer');

// Screenshot Elements
const btnScreenshot = document.getElementById('btnScreenshot');
const screenshotPopover = document.getElementById('screenshotPopover');
const closeScreenshotBtn = document.getElementById('closeScreenshotBtn');
const screenshotDimBadge = document.getElementById('screenshotDimBadge');
const btnShotModePage = document.getElementById('btnShotModePage');
const btnShotModeArea = document.getElementById('btnShotModeArea');
const btnShotModeWindow = document.getElementById('btnShotModeWindow');
const screenshotPreviewImg = document.getElementById('screenshotPreviewImg');
const screenshotStatusText = document.getElementById('screenshotStatusText');
const btnSaveScreenshotQuick = document.getElementById('btnSaveScreenshotQuick');
const btnSaveScreenshotAs = document.getElementById('btnSaveScreenshotAs');
const btnCopyScreenshot = document.getElementById('btnCopyScreenshot');
const btnRetakeScreenshot = document.getElementById('btnRetakeScreenshot');
const screenshotSavedRow = document.getElementById('screenshotSavedRow');
const screenshotSavedName = document.getElementById('screenshotSavedName');
const btnOpenSavedScreenshot = document.getElementById('btnOpenSavedScreenshot');

const PREFS_KEY = 'nexa_browser_prefs_v2';
const BOOKMARKS_KEY = 'nexa_bookmarks';
const HISTORY_KEY = 'nexa_browser_history_v1';

// State
let appVersion = '';
let tabs = [];
let activeTabId = null;
let tabCounter = 0;
const closedTabsStack = [];
let draggedTabId = null;
let isDrawerOpen = false;
let bookmarksTreeState = null;
let editingBookmarkId = null;
let selectedManagerFolderId = 'bookmark_bar';
let inlineEditorState = null;
let activePartition = 'persist:nexa_profile_Default';
let prefs = {
  searchEngine: 'google',
  cosmeticHiding: true,
  ytAdSkip: true
};

const downloadsMap = new Map();
const historyDebounceTimers = new Map();

// ==========================================
// Helpers & Toast
// ==========================================
function showToast(message, type = 'info') {
  if (!toastContainer) return;
  const el = document.createElement('div');
  el.className = `nexa-toast ${type}`;
  el.textContent = message;
  toastContainer.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

function isSafeDisplayUrl(url) {
  return typeof url === 'string' && /^(https?:|file:|data:image\/)/i.test(url);
}

function isInternalPage(url) {
  if (!url) return false;
  return url.startsWith('data:text/html') || url.includes('/newtab.html');
}

function getNewTabUrl() {
  const engine = prefs.searchEngine || 'google';
  const verQuery = appVersion ? `&v=${encodeURIComponent(appVersion)}` : '';
  return new URL(`newtab.html?engine=${encodeURIComponent(engine)}${verQuery}`, window.location.href).toString();
}

function loadPrefs() {
  try {
    const raw = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
    if (raw.searchEngine) prefs.searchEngine = raw.searchEngine;
    if (typeof raw.cosmeticHiding === 'boolean') prefs.cosmeticHiding = raw.cosmeticHiding;
    if (typeof raw.ytAdSkip === 'boolean') prefs.ytAdSkip = raw.ytAdSkip;
  } catch {}
  if (searchEngineSelect) searchEngineSelect.value = prefs.searchEngine;
  if (settingCosmeticToggle) settingCosmeticToggle.checked = prefs.cosmeticHiding;
  if (settingYtSkipToggle) settingYtSkipToggle.checked = prefs.ytAdSkip;
}

function savePrefs() {
  localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
}

const SVG_NS = 'http://www.w3.org/2000/svg';
const ICON_SHAPES = {
  globe: [
    ['circle', { cx: '12', cy: '12', r: '10' }],
    ['path', { d: 'M2 12h20' }],
    ['path', { d: 'M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z' }]
  ],
  lock: [
    ['rect', { x: '3', y: '11', width: '18', height: '11', rx: '2', ry: '2' }],
    ['path', { d: 'M7 11V7a5 5 0 0 1 10 0v4' }]
  ],
  alert: [
    ['path', { d: 'm21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z' }],
    ['path', { d: 'M12 9v4' }],
    ['path', { d: 'M12 17h.01' }]
  ],
  incognito: [
    ['path', { d: 'M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z' }],
    ['circle', { cx: '12', cy: '12', r: '3' }],
    ['path', { d: 'm3 3 18 18' }]
  ],
  close: [
    ['path', { d: 'M18 6 6 18' }],
    ['path', { d: 'm6 6 12 12' }]
  ],
  reload: [
    ['path', { d: 'M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8' }],
    ['path', { d: 'M21 3v5h-5' }]
  ],
  folder: [
    ['path', { d: 'M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z' }]
  ],
  bookmark: [
    ['path', { d: 'm19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z' }]
  ],
  clock: [
    ['circle', { cx: '12', cy: '12', r: '10' }],
    ['polyline', { points: '12 6 12 12 16 14' }]
  ],
  check: [
    ['polyline', { points: '20 6 9 17 4 12' }]
  ],
  volume: [
    ['polygon', { points: '11 5 6 9 2 9 2 15 6 15 11 19 11 5' }],
    ['path', { d: 'M15.54 8.46a5 5 0 0 1 0 7.07' }]
  ],
  volumeMute: [
    ['polygon', { points: '11 5 6 9 2 9 2 15 6 15 11 19 11 5' }],
    ['line', { x1: '23', y1: '9', x2: '17', y2: '15' }],
    ['line', { x1: '17', y1: '9', x2: '23', y2: '15' }]
  ],
  search: [
    ['circle', { cx: '11', cy: '11', r: '8' }],
    ['path', { d: 'm21 21-4.35-4.35' }]
  ]
};

function createIconSvg(name, size = 14) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'ui-icon');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.75');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');

  const shapes = ICON_SHAPES[name] || ICON_SHAPES.globe;
  shapes.forEach(([tag, attrs]) => {
    const node = document.createElementNS(SVG_NS, tag);
    Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v));
    svg.appendChild(node);
  });
  return svg;
}

function setElementIcon(el, name, size = 14) {
  if (!el) return;
  el.textContent = '';
  el.appendChild(createIconSvg(name, size));
}

const INCOGNITO_WELCOME_HTML = `data:text/html;charset=utf-8,${encodeURIComponent(`<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><title>Mode Penyamaran</title><style>*{box-sizing:border-box;margin:0;padding:0}:root{color-scheme:dark;--bg:#0B0A09;--surface:#15120F;--elevated:#221E19;--ink:#F5F1E8;--muted:#B8B0A2;--accent:#D8B474}body{background:var(--bg);background-image:radial-gradient(ellipse 70% 45% at 50% 0%,rgba(216,180,116,0.14),transparent 65%);color:var(--ink);font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","Segoe UI",Roboto,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;padding:24px;-webkit-font-smoothing:antialiased}.box{background:rgba(24,21,17,0.88);backdrop-filter:blur(24px);border:1px solid rgba(216,180,116,0.22);box-shadow:inset 0 1px 0 rgba(245,224,180,0.2),0 24px 64px rgba(0,0,0,0.68);border-radius:20px;padding:36px 34px;max-width:500px;width:100%;text-align:center}.mark{width:52px;height:52px;margin:0 auto 18px;border-radius:9999px;background:var(--elevated);border:1px solid rgba(216,180,116,0.28);display:flex;align-items:center;justify-content:center;color:var(--accent)}.title{font-size:21px;font-weight:600;letter-spacing:-0.01em;margin-bottom:8px}.desc{font-size:13.5px;color:var(--muted);line-height:1.6;margin-bottom:22px}.rules{text-align:left;background:var(--surface);border-radius:14px;padding:16px 20px;font-size:13px;color:var(--muted);border:1px solid rgba(216,180,116,0.12)}.rules strong{color:var(--ink);font-weight:600}.rules ul{padding-left:18px;margin-top:10px}.rules li{margin-bottom:6px;color:var(--muted)}</style></head><body><div class="box"><div class="mark"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/><path d="m3 3 18 18"/></svg></div><h1 class="title">Mode Penyamaran</h1><p class="desc">Tab ini berjalan di partisi memori terisolasi dan dibersihkan otomatis saat tab ditutup.</p><div class="rules"><strong>Yang tidak disimpan tab ini:</strong><ul><li>Riwayat kunjungan situs</li><li>Cookie &amp; penyimpanan situs setelah tab ditutup</li><li>Data formulir lokal</li></ul></div></div></body></html>`)}`;

function buildErrorPageUrl(failedUrl, errorDescription, errorCode) {
  const html = `<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><title>Gagal Memuat Halaman</title><style>*{box-sizing:border-box;margin:0;padding:0}:root{color-scheme:dark;--bg:#0B0A09;--surface:#181512;--code-bg:#110F0D;--ink:#F5F1E8;--muted:#B8B0A2;--accent:#D8B474;--accent-hover:#ECCF99;--danger-text:#FCA5A5}body{background:var(--bg);background-image:radial-gradient(ellipse 65% 42% at 50% 0%,rgba(216,180,116,0.1),transparent 65%);color:var(--ink);font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","Segoe UI",sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;padding:24px;-webkit-font-smoothing:antialiased}.card{max-width:460px;width:100%;background:var(--surface);border:1px solid rgba(216,180,116,0.2);box-shadow:inset 0 1px 0 rgba(245,224,180,0.16),0 24px 64px rgba(0,0,0,0.68);border-radius:20px;padding:34px;text-align:center}.mark{width:46px;height:46px;margin:0 auto 16px;border-radius:9999px;background:rgba(239,68,68,0.14);border:1px solid rgba(239,68,68,0.34);color:var(--danger-text);display:flex;align-items:center;justify-content:center}h1{font-size:19px;font-weight:600;letter-spacing:-0.01em;margin-bottom:8px}p{font-size:13px;color:var(--muted);line-height:1.5;word-break:break-word}code{display:inline-block;margin:14px 0 22px;padding:5px 11px;background:var(--code-bg);border:1px solid rgba(216,180,116,0.14);color:var(--danger-text);border-radius:8px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px}button{background:linear-gradient(135deg,#ECCF99 0%,#D4AA63 54%,#B58942 100%);color:#110E0A;border:none;border-radius:9999px;padding:10px 24px;font-size:13px;font-weight:700;cursor:pointer}button:hover{filter:brightness(1.06)}</style></head><body><div class="card"><div class="mark"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg></div><h1>Halaman tidak dapat dimuat</h1><p>${escapeHtml(failedUrl || '')}</p><code>${escapeHtml(errorDescription || 'ERR_FAILED')} (${Number(errorCode) || 0})</code><br><button onclick="window.location.href='${escapeAttr(failedUrl || '')}'">Coba Lagi</button></div></body></html>`;
  return `data:text/html;charset=utf-8,${encodeURIComponent(html)}`;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeAttr(str) {
  return escapeHtml(str).replace(/'/g, '&#39;');
}

// ==========================================
// Window Controls
// ==========================================
winClose.addEventListener('click', () => api.closeWindow());
winMinimize.addEventListener('click', () => api.minimizeWindow());
winMaximize.addEventListener('click', () => api.maximizeWindow());

// ==========================================
// Tab Management (Chrome Parity: Pin, Audio Mute, Reorder, Reopen Closed, Middle-Click)
// ==========================================
function syncDocumentTitle(tabData) {
  if (!tabData) {
    document.title = 'NEXA Kitt Browser';
    return;
  }
  const title = tabData.title && tabData.title !== 'Tab Baru' ? `${tabData.title} — NEXA Kitt Browser` : 'NEXA Kitt Browser';
  document.title = title;
}

function updateTabAudioIndicator(tabData) {
  if (!tabData || !tabData.audioBtn) return;
  const show = Boolean(tabData.isAudible || tabData.isMuted);
  tabData.audioBtn.classList.toggle('hidden', !show);
  tabData.audioBtn.title = tabData.isMuted ? 'Bunyikan Tab' : 'Bisukan Tab';
  tabData.audioBtn.setAttribute('aria-label', tabData.audioBtn.title);
  setElementIcon(tabData.audioBtn, tabData.isMuted ? 'volumeMute' : 'volume', 11);
}

function toggleMuteTab(tabId) {
  const tabData = tabs.find((t) => t.id === tabId);
  if (!tabData || !tabData.webview) return;
  const nextMuted = !tabData.isMuted;
  tabData.isMuted = nextMuted;
  try {
    if (typeof tabData.webview.setAudioMuted === 'function') {
      tabData.webview.setAudioMuted(nextMuted);
    }
  } catch {}
  updateTabAudioIndicator(tabData);
}

function syncTabStripOrder() {
  tabs.sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));
  tabs.forEach((t) => {
    tabStrip.appendChild(t.element);
  });
}

function togglePinTab(tabId) {
  const tabData = tabs.find((t) => t.id === tabId);
  if (!tabData) return;
  tabData.pinned = !tabData.pinned;
  tabData.element.classList.toggle('pinned', tabData.pinned);
  syncTabStripOrder();
}

function reorderTab(sourceTabId, targetTabId) {
  if (!sourceTabId || !targetTabId || sourceTabId === targetTabId) return;
  const fromIdx = tabs.findIndex((t) => t.id === sourceTabId);
  const toIdx = tabs.findIndex((t) => t.id === targetTabId);
  if (fromIdx === -1 || toIdx === -1) return;
  const [moved] = tabs.splice(fromIdx, 1);
  // Keep pinned status aligned with target group
  moved.pinned = Boolean(tabs[Math.min(toIdx, tabs.length - 1)]?.pinned && moved.pinned);
  tabs.splice(toIdx, 0, moved);
  syncTabStripOrder();
}

function reopenClosedTab() {
  const last = closedTabsStack.pop();
  if (!last || !last.url) {
    showToast('Tidak ada tab tertutup untuk dibuka kembali.', 'info');
    return null;
  }
  return createTab(last.url, false);
}

function switchTabRelative(offset) {
  if (tabs.length < 2) return;
  const idx = tabs.findIndex((t) => t.id === activeTabId);
  if (idx === -1) return;
  const nextIdx = (idx + offset + tabs.length) % tabs.length;
  switchTab(tabs[nextIdx].id);
}

function switchTabByNumber(num) {
  if (!tabs.length) return;
  if (num === 9) {
    switchTab(tabs[tabs.length - 1].id);
    return;
  }
  const target = tabs[num - 1];
  if (target) switchTab(target.id);
}

function createTab(initialUrl = null, isIncognito = false, options = {}) {
  const { background = false, pinned = false } = options || {};
  tabCounter++;
  const tabId = `tab-${tabCounter}`;
  const targetUrl = initialUrl || (isIncognito ? INCOGNITO_WELCOME_HTML : getNewTabUrl());

  const webview = document.createElement('webview');
  webview.id = `webview-${tabId}`;
  webview.className = 'tab-webview';
  webview.setAttribute(
    'partition',
    isIncognito ? `incognito_${Date.now()}_${Math.random().toString(36).slice(2, 6)}` : activePartition
  );
  webview.setAttribute('src', targetUrl);
  webview.setAttribute('allowpopups', 'on');
  webviewsContainer.appendChild(webview);

  const tabElement = document.createElement('div');
  tabElement.className = 'browser-tab' + (isIncognito ? ' incognito-tab' : '') + (pinned ? ' pinned' : '');
  tabElement.id = `strip-${tabId}`;
  tabElement.setAttribute('role', 'tab');
  tabElement.draggable = true;

  const favSpan = document.createElement('span');
  favSpan.className = 'tab-favicon';
  setElementIcon(favSpan, isIncognito ? 'incognito' : 'globe', 13);

  const titleSpan = document.createElement('span');
  titleSpan.className = 'tab-title';
  titleSpan.textContent = isIncognito ? 'Tab Penyamaran' : 'Tab Baru';

  const audioBtn = document.createElement('button');
  audioBtn.className = 'tab-audio-btn hidden';
  audioBtn.title = 'Bisukan Tab';
  audioBtn.setAttribute('aria-label', 'Bisukan Tab');
  setElementIcon(audioBtn, 'volume', 11);
  audioBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleMuteTab(tabId);
  });

  const closeBtn = document.createElement('button');
  closeBtn.className = 'tab-close-btn';
  closeBtn.title = 'Tutup Tab';
  closeBtn.setAttribute('aria-label', 'Tutup Tab');
  setElementIcon(closeBtn, 'close', 11);
  closeBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    closeTab(tabId);
  });

  tabElement.append(favSpan, titleSpan, audioBtn, closeBtn);
  tabElement.addEventListener('click', () => switchTab(tabId));
  tabElement.addEventListener('auxclick', (e) => {
    if (e.button === 1) {
      e.preventDefault();
      e.stopPropagation();
      closeTab(tabId);
    }
  });
  tabElement.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    e.stopPropagation();
    showTabContextMenu(e.clientX, e.clientY, tabId);
  });
  tabElement.addEventListener('dragstart', (e) => {
    draggedTabId = tabId;
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', tabId);
    }
  });
  tabElement.addEventListener('dragover', (e) => {
    if (!draggedTabId || draggedTabId === tabId) return;
    e.preventDefault();
    tabElement.classList.add('tab-drag-over');
  });
  tabElement.addEventListener('dragleave', () => tabElement.classList.remove('tab-drag-over'));
  tabElement.addEventListener('drop', (e) => {
    e.preventDefault();
    tabElement.classList.remove('tab-drag-over');
    if (draggedTabId && draggedTabId !== tabId) {
      reorderTab(draggedTabId, tabId);
    }
    draggedTabId = null;
  });
  tabElement.addEventListener('dragend', () => {
    draggedTabId = null;
    tabs.forEach((t) => t.element.classList.remove('tab-drag-over'));
  });
  tabStrip.appendChild(tabElement);

  const tabData = {
    id: tabId,
    url: targetUrl,
    title: isIncognito ? 'Tab Penyamaran' : 'Tab Baru',
    isIncognito,
    pinned: Boolean(pinned),
    isAudible: false,
    isMuted: false,
    favicon: null,
    zoomLevel: 0,
    webview,
    element: tabElement,
    favSpan,
    titleSpan,
    audioBtn
  };

  tabs.push(tabData);
  syncTabStripOrder();
  attachWebviewEvents(tabData);
  if (!background || !activeTabId) {
    switchTab(tabId);
    tabElement.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
  }
  return tabData;
}

function getActiveTab() {
  return tabs.find((t) => t.id === activeTabId) || null;
}

function updateSecurityIndicator(currentUrl) {
  if (!securityIcon) return;
  securityIcon.classList.remove('secure', 'insecure');

  if (!currentUrl || isInternalPage(currentUrl)) {
    securityIcon.title = 'Halaman Internal NEXA';
    setElementIcon(securityIcon, 'globe', 14);
  } else if (currentUrl.startsWith('https://')) {
    securityIcon.classList.add('secure');
    securityIcon.title = 'Koneksi Terenkripsi (HTTPS)';
    setElementIcon(securityIcon, 'lock', 14);
  } else {
    securityIcon.classList.add('insecure');
    securityIcon.title = 'Koneksi Tidak Terenkripsi (HTTP)';
    setElementIcon(securityIcon, 'alert', 14);
  }
}

function updateZoomBadge(tabData) {
  if (!zoomBadge || !tabData) return;
  const pct = Math.round(Math.pow(1.2, tabData.zoomLevel || 0) * 100);
  if (pct === 100) {
    zoomBadge.classList.add('hidden');
  } else {
    zoomBadge.textContent = `${pct}%`;
    zoomBadge.classList.remove('hidden');
  }
}

function syncOmniboxForTab(tabData) {
  if (!tabData) return;
  let currentUrl = tabData.url;
  try {
    if (tabData.webview.getURL) currentUrl = tabData.webview.getURL() || tabData.url;
  } catch {}

  if (isInternalPage(currentUrl)) {
    urlInput.value = '';
    urlInput.placeholder = 'Cari atau ketik alamat situs...';
  } else {
    urlInput.value = currentUrl || '';
  }

  incognitoBadge.classList.toggle('hidden', !tabData.isIncognito);
  updateSecurityIndicator(currentUrl);
  updateNavButtons(tabData.webview);
  updateBookmarkStar(urlInput.value);
  updateZoomBadge(tabData);
}

function switchTab(tabId) {
  tabs.forEach((t) => {
    const isActive = t.id === tabId;
    t.element.classList.toggle('active', isActive);
    t.element.setAttribute('aria-selected', isActive ? 'true' : 'false');
    t.webview.classList.toggle('active', isActive);
    if (isActive) {
      activeTabId = tabId;
      syncOmniboxForTab(t);
      syncDocumentTitle(t);
      if (linkStatusPill) linkStatusPill.classList.add('hidden');
    }
  });
}

function closeTab(tabId) {
  if (tabs.length === 1) {
    createTab(null, false);
  }
  const index = tabs.findIndex((t) => t.id === tabId);
  if (index === -1) return;

  const tabToRemove = tabs[index];
  let closedUrl = tabToRemove.url;
  try {
    if (tabToRemove.webview?.getURL) closedUrl = tabToRemove.webview.getURL() || closedUrl;
  } catch {}
  if (!tabToRemove.isIncognito && closedUrl && !isInternalPage(closedUrl)) {
    closedTabsStack.push({ url: closedUrl, title: tabToRemove.title || closedUrl });
    if (closedTabsStack.length > 25) closedTabsStack.shift();
  }

  tabToRemove.element.remove();
  tabToRemove.webview.remove();
  tabs.splice(index, 1);

  if (activeTabId === tabId) {
    const nextTab = tabs[Math.max(0, index - 1)];
    if (nextTab) switchTab(nextTab.id);
  }
}

// ==========================================
// Cosmetic AdBlocker & YouTube Ad Skipper
// ==========================================
const COSMETIC_ADBLOCK_CSS = `
  ins.adsbygoogle, [id^="google_ads"], [class*="google_ads"],
  .ad-container, .ad-banner, .advertisement, [data-ad], [data-ad-slot],
  .adsbox, .ad-slot, .ad-zone, .ad-wrapper, .sponsored-post,
  #tvcap, .uEierd, [data-text-ad], div[aria-label="Iklan"], div[aria-label="Ads"],
  .video-ads, .ytp-ad-module, .ytp-ad-overlay-container,
  .ytp-ad-image-overlay, .ytp-ad-text-overlay, .ytp-ad-player-overlay,
  ytd-promoted-sparkles-web-renderer, ytd-ad-slot-renderer,
  ytd-banner-promo-renderer, ytd-statement-banner-renderer,
  #player-ads, #masthead-ad, ytd-in-feed-ad-layout-renderer,
  ytd-companion-slot-renderer, .ytd-merch-shelf-renderer,
  ytd-ad-inline-playback-meta-renderer {
    display: none !important;
    visibility: hidden !important;
    height: 0 !important;
    max-height: 0 !important;
    opacity: 0 !important;
    pointer-events: none !important;
  }
`;

const YOUTUBE_AD_KILLER_JS = `
  (function() {
    if (window.__nexa_ad_killer_running) return;
    window.__nexa_ad_killer_running = true;
    function killAd() {
      if (!window.__nexa_yt_skip_enabled) return;
      const player = document.querySelector('.html5-video-player');
      const video = document.querySelector('video');
      const isAd = player && (player.classList.contains('ad-showing') || player.classList.contains('ad-interrupting') || document.querySelector('.ytp-ad-player-overlay'));
      if (isAd && video) {
        video.muted = true;
        video.playbackRate = 16.0;
        if (!isNaN(video.duration) && video.duration > 0) {
          video.currentTime = video.duration;
        }
      }
      document.querySelectorAll('.ytp-ad-skip-button, .ytp-ad-skip-button-modern, .ytp-skip-ad-button, .ytp-ad-skip-button-slot, .ytp-ad-overlay-close-button')
        .forEach((btn) => btn.click());
    }
    setInterval(killAd, 250);
    const observer = new MutationObserver(killAd);
    observer.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  })();
`;

function setFaviconElement(tabData, faviconUrl) {
  tabData.favSpan.textContent = '';
  if (tabData.isIncognito) {
    setElementIcon(tabData.favSpan, 'incognito', 13);
    return;
  }
  if (isSafeDisplayUrl(faviconUrl)) {
    const img = document.createElement('img');
    img.src = faviconUrl;
    img.alt = '';
    img.addEventListener('error', () => {
      setElementIcon(tabData.favSpan, 'globe', 13);
    });
    tabData.favSpan.appendChild(img);
  } else {
    setElementIcon(tabData.favSpan, 'globe', 13);
  }
}

function attachWebviewEvents(tabData) {
  const wv = tabData.webview;

  wv.addEventListener('dom-ready', () => {
    try {
      if (prefs.cosmeticHiding) {
        wv.insertCSS(COSMETIC_ADBLOCK_CSS);
      }
      wv.executeJavaScript(`window.__nexa_yt_skip_enabled = ${Boolean(prefs.ytAdSkip)};`);
      const u = wv.getURL ? wv.getURL() : '';
      if (u.includes('youtube.com')) {
        wv.executeJavaScript(YOUTUBE_AD_KILLER_JS);
      }
    } catch {}
  });

  wv.addEventListener('did-start-loading', () => {
    tabData.favSpan.textContent = '';
    const spin = document.createElement('span');
    spin.className = 'tab-spinner';
    tabData.favSpan.appendChild(spin);

    if (activeTabId === tabData.id) {
      setElementIcon(btnReload, 'close', 14);
      if (pageLoadProgress) {
        pageLoadProgress.classList.remove('done');
        pageLoadProgress.classList.add('loading');
      }
    }
  });

  wv.addEventListener('did-stop-loading', () => {
    setFaviconElement(tabData, tabData.favicon);
    if (activeTabId === tabData.id) {
      setElementIcon(btnReload, 'reload', 14);
      syncOmniboxForTab(tabData);
      if (pageLoadProgress) {
        pageLoadProgress.classList.remove('loading');
        pageLoadProgress.classList.add('done');
      }
    }
    refreshShieldStats();
    const currentUrl = wv.getURL ? wv.getURL() : tabData.url;
    if (!tabData.isIncognito && currentUrl && !isInternalPage(currentUrl)) {
      scheduleHistoryRecord(tabData.id, tabData.title, currentUrl, tabData.favicon);
    }
  });

  wv.addEventListener('did-fail-load', (e) => {
    if (!e.isMainFrame || e.errorCode === -3) return; // ignore aborted (-3) or subframes
    wv.loadURL(buildErrorPageUrl(e.validatedURL, e.errorDescription, e.errorCode));
  });

  wv.addEventListener('page-title-updated', (e) => {
    tabData.title = e.title || 'Tab Baru';
    tabData.titleSpan.textContent = tabData.title;
    tabData.element.title = tabData.title;
    if (activeTabId === tabData.id) {
      syncDocumentTitle(tabData);
    }
  });

  wv.addEventListener('did-navigate', (e) => {
    tabData.url = e.url;
    if (activeTabId === tabData.id) syncOmniboxForTab(tabData);
  });

  wv.addEventListener('did-navigate-in-page', (e) => {
    if (e.isMainFrame) {
      tabData.url = e.url;
      if (activeTabId === tabData.id) syncOmniboxForTab(tabData);
    }
  });

  wv.addEventListener('page-favicon-updated', (e) => {
    if (e.favicons && e.favicons.length > 0) {
      tabData.favicon = e.favicons[0];
      setFaviconElement(tabData, tabData.favicon);
    }
  });

  wv.addEventListener('found-in-page', (e) => {
    if (activeTabId === tabData.id && e.result) {
      findCount.textContent = `${e.result.activeMatchOrdinal || 0}/${e.result.matches || 0}`;
    }
  });

  // Floating bottom-left URL hover preview (Chrome parity)
  wv.addEventListener('update-target-url', (e) => {
    if (activeTabId !== tabData.id || !linkStatusPill) return;
    const hoveredUrl = (e.url || '').trim();
    if (!hoveredUrl) {
      linkStatusPill.classList.add('hidden');
      linkStatusPill.textContent = '';
    } else {
      linkStatusPill.textContent = hoveredUrl;
      linkStatusPill.classList.remove('hidden');
    }
  });

  // HTML5 Video / Page Fullscreen hides browser chrome cleanly (Chrome parity)
  wv.addEventListener('enter-html-full-screen', () => {
    document.body.classList.add('is-html-fullscreen');
  });

  wv.addEventListener('leave-html-full-screen', () => {
    document.body.classList.remove('is-html-fullscreen');
  });

  // Tab Audio Playback Indicator (Chrome parity)
  wv.addEventListener('media-started-playing', () => {
    tabData.isAudible = true;
    updateTabAudioIndicator(tabData);
  });

  wv.addEventListener('media-paused', () => {
    tabData.isAudible = false;
    updateTabAudioIndicator(tabData);
  });
}

function updateNavButtons(wv) {
  try {
    btnBack.disabled = !wv.canGoBack();
    btnForward.disabled = !wv.canGoForward();
  } catch {}
}

// ==========================================
// Navigation & Omnibox
// ==========================================
newTabBtn.addEventListener('click', () => createTab());

btnBack.addEventListener('click', () => {
  const activeTab = getActiveTab();
  if (activeTab && activeTab.webview.canGoBack()) activeTab.webview.goBack();
});

btnForward.addEventListener('click', () => {
  const activeTab = getActiveTab();
  if (activeTab && activeTab.webview.canGoForward()) activeTab.webview.goForward();
});

btnReload.addEventListener('click', () => {
  const activeTab = getActiveTab();
  if (!activeTab) return;
  if (activeTab.webview.isLoading()) activeTab.webview.stop();
  else activeTab.webview.reload();
});

// ==========================================
// Omnibox Autocomplete (Bookmarks + History)
// ==========================================
let omniboxSuggestions = [];
let omniboxSelectedIdx = -1;

function hideOmniboxDropdown() {
  if (!omniboxDropdown) return;
  omniboxDropdown.classList.add('hidden');
  omniboxSuggestions = [];
  omniboxSelectedIdx = -1;
}

function collectBookmarksFlat(node, out = []) {
  if (!node) return out;
  if (node.type === 'url' && node.url) {
    out.push({ title: node.title || node.url, url: node.url, kind: 'Bookmark' });
  } else if (Array.isArray(node.children)) {
    node.children.forEach((c) => collectBookmarksFlat(c, out));
  }
  return out;
}

function renderOmniboxSuggestions(query) {
  if (!omniboxDropdown) return;
  const q = String(query || '').trim().toLowerCase();
  if (!q) {
    hideOmniboxDropdown();
    return;
  }

  const seenUrls = new Set();
  const items = [];

  if (bookmarksTreeState?.roots) {
    const bms = [
      ...collectBookmarksFlat(bookmarksTreeState.roots.bookmark_bar),
      ...collectBookmarksFlat(bookmarksTreeState.roots.other)
    ];
    for (const bm of bms) {
      if (items.length >= 4) break;
      if ((bm.title || '').toLowerCase().includes(q) || (bm.url || '').toLowerCase().includes(q)) {
        if (!seenUrls.has(bm.url)) {
          seenUrls.add(bm.url);
          items.push(bm);
        }
      }
    }
  }

  const hist = getHistory();
  for (const h of hist) {
    if (items.length >= 7) break;
    if ((h.title || '').toLowerCase().includes(q) || (h.url || '').toLowerCase().includes(q)) {
      if (!seenUrls.has(h.url)) {
        seenUrls.add(h.url);
        items.push({ title: h.title || h.url, url: h.url, kind: 'Riwayat' });
      }
    }
  }

  items.push({
    title: `Cari "${query.trim()}"`,
    url: query.trim(),
    kind: 'Cari',
    isSearch: true
  });

  omniboxSuggestions = items;
  omniboxSelectedIdx = -1;
  omniboxDropdown.textContent = '';

  items.forEach((item, idx) => {
    const row = document.createElement('div');
    row.className = 'omnibox-suggestion';
    row.setAttribute('role', 'option');
    row.dataset.index = String(idx);

    const icon = document.createElement('span');
    icon.className = 'omnibox-suggestion-icon';
    setElementIcon(icon, item.isSearch ? 'search' : item.kind === 'Bookmark' ? 'bookmark' : 'clock', 13);

    const body = document.createElement('div');
    body.className = 'omnibox-suggestion-body';
    const title = document.createElement('span');
    title.className = 'omnibox-suggestion-title';
    title.textContent = item.title;
    const urlEl = document.createElement('span');
    urlEl.className = 'omnibox-suggestion-url';
    urlEl.textContent = item.isSearch ? 'Buka dengan mesin pencari default' : item.url;
    body.append(title, urlEl);

    const kind = document.createElement('span');
    kind.className = 'omnibox-suggestion-kind';
    kind.textContent = item.kind;

    row.append(icon, body, kind);
    row.addEventListener('mousedown', (e) => {
      e.preventDefault();
      hideOmniboxDropdown();
      navigateTo(item.url);
      urlInput.blur();
    });
    omniboxDropdown.appendChild(row);
  });

  omniboxDropdown.classList.remove('hidden');
}

function updateOmniboxHighlight() {
  if (!omniboxDropdown) return;
  const rows = omniboxDropdown.querySelectorAll('.omnibox-suggestion');
  rows.forEach((row, idx) => {
    row.classList.toggle('selected', idx === omniboxSelectedIdx);
  });
}

urlInput.addEventListener('input', () => {
  renderOmniboxSuggestions(urlInput.value);
});

urlInput.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown' && omniboxSuggestions.length > 0) {
    e.preventDefault();
    omniboxSelectedIdx = (omniboxSelectedIdx + 1) % omniboxSuggestions.length;
    updateOmniboxHighlight();
  } else if (e.key === 'ArrowUp' && omniboxSuggestions.length > 0) {
    e.preventDefault();
    omniboxSelectedIdx = (omniboxSelectedIdx - 1 + omniboxSuggestions.length) % omniboxSuggestions.length;
    updateOmniboxHighlight();
  } else if (e.key === 'Escape') {
    hideOmniboxDropdown();
  } else if (e.key === 'Enter') {
    const chosen = omniboxSelectedIdx >= 0 ? omniboxSuggestions[omniboxSelectedIdx] : null;
    hideOmniboxDropdown();
    navigateTo(chosen ? chosen.url : urlInput.value);
    urlInput.blur();
  }
});

urlInput.addEventListener('focus', () => urlInput.select());
urlInput.addEventListener('blur', () => setTimeout(hideOmniboxDropdown, 120));

function navigateTo(rawInput) {
  if (!rawInput) return;
  let input = rawInput.trim();
  if (!input) return;

  if (!/^(https?:\/\/|file:\/\/|view-source:|about:)/i.test(input)) {
    if (/^localhost(:\d+)?(\/|$)/i.test(input) || (input.includes('.') && !input.includes(' '))) {
      input = (input.startsWith('localhost') ? 'http://' : 'https://') + input;
    } else {
      const engine = prefs.searchEngine || 'google';
      if (engine === 'duckduckgo') input = `https://duckduckgo.com/?q=${encodeURIComponent(input)}`;
      else if (engine === 'bing') input = `https://www.bing.com/search?q=${encodeURIComponent(input)}`;
      else input = `https://www.google.com/search?q=${encodeURIComponent(input)}`;
    }
  }

  const activeTab = getActiveTab();
  if (activeTab && activeTab.webview) {
    activeTab.webview.loadURL(input);
  } else {
    createTab(input);
  }
}

// Zoom & DevTools & Find in Page
function changeZoom(delta) {
  const activeTab = getActiveTab();
  if (!activeTab || !activeTab.webview) return;
  activeTab.zoomLevel = delta === 0 ? 0 : Math.max(-5, Math.min(5, (activeTab.zoomLevel || 0) + delta));
  try {
    activeTab.webview.setZoomLevel(activeTab.zoomLevel);
  } catch {}
  updateZoomBadge(activeTab);
}

zoomBadge.addEventListener('click', () => changeZoom(0));

btnDevTools.addEventListener('click', () => {
  const activeTab = getActiveTab();
  if (!activeTab || !activeTab.webview) return;
  try {
    if (activeTab.webview.isDevToolsOpened()) activeTab.webview.closeDevTools();
    else activeTab.webview.openDevTools();
  } catch {}
});

function openFindBar() {
  findBar.classList.remove('hidden');
  findInput.focus();
  findInput.select();
}

function closeFindBar() {
  findBar.classList.add('hidden');
  findCount.textContent = '0/0';
  const activeTab = getActiveTab();
  if (activeTab && activeTab.webview) {
    try {
      activeTab.webview.stopFindInPage('clearSelection');
    } catch {}
  }
}

function triggerFind(forward = true) {
  const query = findInput.value;
  const activeTab = getActiveTab();
  if (!activeTab || !activeTab.webview) return;
  if (!query) {
    findCount.textContent = '0/0';
    try {
      activeTab.webview.stopFindInPage('clearSelection');
    } catch {}
    return;
  }
  try {
    activeTab.webview.findInPage(query, { forward, findNext: true });
  } catch {}
}

btnFindToggle.addEventListener('click', () => {
  if (findBar.classList.contains('hidden')) openFindBar();
  else closeFindBar();
});
findCloseBtn.addEventListener('click', closeFindBar);
findNextBtn.addEventListener('click', () => triggerFind(true));
findPrevBtn.addEventListener('click', () => triggerFind(false));
findInput.addEventListener('input', () => {
  const query = findInput.value;
  const activeTab = getActiveTab();
  if (!activeTab || !activeTab.webview) return;
  if (!query) {
    findCount.textContent = '0/0';
    try {
      activeTab.webview.stopFindInPage('clearSelection');
    } catch {}
    return;
  }
  try {
    activeTab.webview.findInPage(query, { forward: true, findNext: false });
  } catch {}
});
findInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    triggerFind(!e.shiftKey);
  } else if (e.key === 'Escape') {
    closeFindBar();
  }
});

// ==========================================
// Bookmarks (Chrome / Brave Style)
// ==========================================
function closeBookmarkFloatingMenus() {
  if (bookmarkFolderMenu) bookmarkFolderMenu.classList.add('hidden');
  if (bookmarkContextMenu) bookmarkContextMenu.classList.add('hidden');
}

function populateFolderSelect(selectEl, selectedId = 'bookmark_bar') {
  if (!selectEl || !bookmarksTreeState) return;
  selectEl.textContent = '';
  (bookmarksTreeState.folders || []).forEach((fld) => {
    const opt = document.createElement('option');
    opt.value = fld.id;
    const indent = fld.depth > 0 ? `${'  '.repeat(fld.depth)}└ ` : '';
    opt.textContent = `${indent}${fld.title}`;
    if (fld.id === selectedId) opt.selected = true;
    selectEl.appendChild(opt);
  });
}

async function loadBookmarks() {
  bookmarksTreeState = await api.getBookmarksTree();
  applyBookmarksBarVisibility(bookmarksTreeState.showBookmarksBar);
  renderBookmarks();
  updateBookmarkStar(urlInput.value);
  if (!bookmarkManagerOverlay.classList.contains('hidden')) {
    renderBookmarkManager();
  }
}

function applyBookmarksBarVisibility(visible) {
  bookmarksBar.classList.toggle('hidden', !visible);
  if (settingBookmarksBarToggle) settingBookmarksBarToggle.checked = Boolean(visible);
}

async function toggleBookmarksBarVisibility(forceValue = null) {
  const next = forceValue !== null ? Boolean(forceValue) : bookmarksBar.classList.contains('hidden');
  const saved = await api.setBookmarksBarVisible(next);
  if (bookmarksTreeState) bookmarksTreeState.showBookmarksBar = saved;
  applyBookmarksBarVisibility(saved);
}

function openBookmarkUrl(url, mode = 'current') {
  if (!url) return;
  if (mode === 'new-tab') {
    createTab(url, false);
  } else if (mode === 'incognito') {
    createTab(url, true);
  } else {
    const activeTab = getActiveTab();
    if (activeTab && activeTab.webview) activeTab.webview.loadURL(url);
    else createTab(url);
  }
}

function showBookmarkFolderDropdown(folderNode, anchorRect) {
  closeBookmarkFloatingMenus();
  bookmarkFolderMenu.textContent = '';

  const children = folderNode.children || [];
  if (children.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'bm-menu-item';
    empty.style.color = 'var(--mac-text-muted)';
    empty.textContent = '(Folder kosong)';
    bookmarkFolderMenu.appendChild(empty);
  } else {
    children.forEach((child) => {
      const row = document.createElement('div');
      row.className = 'bm-menu-item';
      const label = document.createElement('span');
      label.className = 'bm-menu-label';
      label.appendChild(createIconSvg(child.type === 'folder' ? 'folder' : 'bookmark', 13));
      const textSpan = document.createElement('span');
      textSpan.textContent = child.title;
      label.appendChild(textSpan);
      row.appendChild(label);
      row.addEventListener('click', (e) => {
        e.stopPropagation();
        if (child.type === 'folder') {
          showBookmarkFolderDropdown(child, anchorRect);
        } else {
          closeBookmarkFloatingMenus();
          openBookmarkUrl(child.url);
        }
      });
      row.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        e.stopPropagation();
        showBookmarkContextMenu(e.clientX, e.clientY, child, folderNode.id);
      });
      bookmarkFolderMenu.appendChild(row);
    });
  }

  bookmarkFolderMenu.style.left = `${Math.min(anchorRect.left, window.innerWidth - 260)}px`;
  bookmarkFolderMenu.style.top = `${anchorRect.bottom + 4}px`;
  bookmarkFolderMenu.classList.remove('hidden');
}

function addMenuEntry(container, label, onClick, danger = false) {
  const item = document.createElement('div');
  item.className = `bm-menu-item${danger ? ' danger' : ''}`;
  item.textContent = label;
  item.addEventListener('click', (e) => {
    e.stopPropagation();
    closeBookmarkFloatingMenus();
    onClick();
  });
  container.appendChild(item);
}

function showTabContextMenu(x, y, tabId) {
  closeBookmarkFloatingMenus();
  bookmarkContextMenu.textContent = '';

  const tabData = tabs.find((t) => t.id === tabId);
  if (!tabData) return;

  addMenuEntry(bookmarkContextMenu, 'Tab Baru', () => createTab(null, tabData.isIncognito));
  addMenuEntry(bookmarkContextMenu, 'Muat Ulang Tab', () => {
    if (tabData.webview) tabData.webview.reload();
  });
  addMenuEntry(bookmarkContextMenu, 'Duplikat Tab', () => {
    const curUrl = tabData.webview && tabData.webview.getURL ? tabData.webview.getURL() : tabData.url;
    createTab(isInternalPage(curUrl) ? null : curUrl, tabData.isIncognito);
  });
  addMenuEntry(bookmarkContextMenu, tabData.pinned ? 'Lepas Sematan Tab' : 'Sematkan Tab (Pin)', () => {
    togglePinTab(tabId);
  });
  addMenuEntry(bookmarkContextMenu, tabData.isMuted ? 'Bunyikan Tab' : 'Bisukan Tab (Mute)', () => {
    toggleMuteTab(tabId);
  });
  if (closedTabsStack.length > 0) {
    addMenuEntry(bookmarkContextMenu, 'Buka Kembali Tab Tertutup (Ctrl+Shift+T)', () => {
      reopenClosedTab();
    });
  }

  const sep = document.createElement('div');
  sep.className = 'bm-menu-sep';
  bookmarkContextMenu.appendChild(sep);

  addMenuEntry(bookmarkContextMenu, 'Tutup Tab', () => closeTab(tabId), true);
  if (tabs.length > 1) {
    addMenuEntry(bookmarkContextMenu, 'Tutup Tab Lainnya', () => {
      const others = tabs.filter((t) => t.id !== tabId && !t.pinned).map((t) => t.id);
      others.forEach((id) => closeTab(id));
    }, true);
    const tabIdx = tabs.findIndex((t) => t.id === tabId);
    const rightTabs = tabs.slice(tabIdx + 1).filter((t) => !t.pinned);
    if (rightTabs.length > 0) {
      addMenuEntry(bookmarkContextMenu, 'Tutup Tab di Sebelah Kanan', () => {
        rightTabs.forEach((t) => closeTab(t.id));
      }, true);
    }
  }

  bookmarkContextMenu.style.left = `${Math.min(x, window.innerWidth - 250)}px`;
  bookmarkContextMenu.style.top = `${Math.min(y, window.innerHeight - 280)}px`;
  bookmarkContextMenu.classList.remove('hidden');
}

function showBookmarkContextMenu(x, y, node, parentId = 'bookmark_bar') {
  closeBookmarkFloatingMenus();
  bookmarkContextMenu.textContent = '';

  if (node && node.type === 'url') {
    addMenuEntry(bookmarkContextMenu, 'Buka di Tab Baru', () => openBookmarkUrl(node.url, 'new-tab'));
    addMenuEntry(bookmarkContextMenu, 'Buka di Penyamaran', () => openBookmarkUrl(node.url, 'incognito'));
    const sep = document.createElement('div');
    sep.className = 'bm-menu-sep';
    bookmarkContextMenu.appendChild(sep);
    addMenuEntry(bookmarkContextMenu, 'Edit Bookmark...', () => openBookmarkEditorInManager(node, parentId));
    addMenuEntry(bookmarkContextMenu, 'Hapus', async () => {
      await api.deleteBookmarkNode(node.id);
      await loadBookmarks();
      showToast('Bookmark dihapus.', 'info');
    }, true);
  } else if (node && node.type === 'folder') {
    addMenuEntry(bookmarkContextMenu, 'Buka Semua di Tab Baru', () => {
      (node.children || []).forEach((c) => {
        if (c.type === 'url') openBookmarkUrl(c.url, 'new-tab');
      });
    });
    addMenuEntry(bookmarkContextMenu, 'Ganti Nama Folder...', () => openBookmarkEditorInManager(node, parentId));
    addMenuEntry(bookmarkContextMenu, 'Hapus Folder', async () => {
      await api.deleteBookmarkNode(node.id);
      await loadBookmarks();
      showToast('Folder bookmark dihapus.', 'info');
    }, true);
  } else {
    addMenuEntry(bookmarkContextMenu, 'Tambah Halaman Ini ke Bar', () => triggerBookmarkCurrentPage());
    addMenuEntry(bookmarkContextMenu, 'Tambah Folder Baru...', () => {
      openBookmarkManager('bookmark_bar');
      openInlineEditor('new-folder', null, 'bookmark_bar');
    });
    addMenuEntry(bookmarkContextMenu, 'Buka Pengelola Bookmark', () => openBookmarkManager('bookmark_bar'));
  }

  bookmarkContextMenu.style.left = `${Math.min(x, window.innerWidth - 230)}px`;
  bookmarkContextMenu.style.top = `${Math.min(y, window.innerHeight - 220)}px`;
  bookmarkContextMenu.classList.remove('hidden');
}

function renderBookmarks() {
  dynamicBookmarks.textContent = '';
  if (!bookmarksTreeState?.roots?.bookmark_bar) return;

  const items = bookmarksTreeState.roots.bookmark_bar.children || [];
  items.forEach((node, idx) => {
    const el = document.createElement('div');
    el.className = `bookmark-item${node.type === 'folder' ? ' is-folder' : ''}`;
    el.title = node.type === 'url' ? `${node.title}\n${node.url}` : node.title;
    el.draggable = true;

    const icon = document.createElement('span');
    icon.className = 'bm-icon';
    if (node.type === 'folder') {
      setElementIcon(icon, 'folder', 13);
    } else if (isSafeDisplayUrl(node.favicon)) {
      const img = document.createElement('img');
      img.src = node.favicon;
      img.alt = '';
      img.addEventListener('error', () => {
        setElementIcon(icon, 'bookmark', 13);
      });
      icon.appendChild(img);
    } else {
      setElementIcon(icon, 'bookmark', 13);
    }

    const title = document.createElement('span');
    title.className = 'bm-title';
    title.textContent = node.title || node.url;

    el.append(icon, title);

    el.addEventListener('click', (e) => {
      e.stopPropagation();
      if (node.type === 'folder') {
        showBookmarkFolderDropdown(node, el.getBoundingClientRect());
      } else {
        openBookmarkUrl(node.url);
      }
    });

    el.addEventListener('auxclick', (e) => {
      if (e.button === 1 && node.type === 'url') {
        e.preventDefault();
        openBookmarkUrl(node.url, 'new-tab');
      }
    });

    el.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      showBookmarkContextMenu(e.clientX, e.clientY, node, 'bookmark_bar');
    });

    el.addEventListener('dragstart', (e) => {
      e.dataTransfer.setData('text/plain', node.id);
    });
    el.addEventListener('dragover', (e) => {
      e.preventDefault();
      el.classList.add('drag-over');
    });
    el.addEventListener('dragleave', () => el.classList.remove('drag-over'));
    el.addEventListener('drop', async (e) => {
      e.preventDefault();
      el.classList.remove('drag-over');
      const draggedId = e.dataTransfer.getData('text/plain');
      if (!draggedId || draggedId === node.id) return;
      const targetParent = node.type === 'folder' ? node.id : 'bookmark_bar';
      const targetIndex = node.type === 'folder' ? null : idx;
      await api.moveBookmarkNode({ nodeId: draggedId, targetParentId: targetParent, targetIndex });
      await loadBookmarks();
    });

    dynamicBookmarks.appendChild(el);
  });
}

bookmarksBar.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  showBookmarkContextMenu(e.clientX, e.clientY, null, 'bookmark_bar');
});

async function updateBookmarkStar(currentUrl) {
  if (!currentUrl || isInternalPage(currentUrl)) {
    starIcon.classList.remove('star-active');
    return;
  }
  const found = await api.findBookmarkByUrl(currentUrl);
  starIcon.classList.toggle('star-active', Boolean(found));
}

async function triggerBookmarkCurrentPage() {
  const activeTab = getActiveTab();
  if (!activeTab) return;
  const url = activeTab.webview.getURL ? activeTab.webview.getURL() : activeTab.url;
  if (!url || isInternalPage(url)) {
    showToast('Halaman internal tidak dapat di-bookmark.', 'info');
    return;
  }

  let match = await api.findBookmarkByUrl(url);
  if (!match) {
    const created = await api.addBookmark({
      title: activeTab.title || url,
      url,
      parentId: 'bookmark_bar',
      favicon: isSafeDisplayUrl(activeTab.favicon) ? activeTab.favicon : null
    });
    await loadBookmarks();
    match = { node: created, parentId: 'bookmark_bar' };
    bmPopoverHeading.textContent = 'Bookmark Ditambahkan';
  } else {
    bmPopoverHeading.textContent = 'Edit Bookmark';
  }

  editingBookmarkId = match.node.id;
  bmEditTitle.value = match.node.title || '';
  populateFolderSelect(bmEditFolder, match.parentId || 'bookmark_bar');
  closeAllPopovers(bookmarkPopover);
  const starRect = btnBookmark.getBoundingClientRect();
  bookmarkPopover.style.left = `${Math.max(16, Math.min(starRect.right - 340, window.innerWidth - 356))}px`;
  bookmarkPopover.style.right = 'auto';
  bookmarkPopover.classList.remove('hidden');
  bmEditTitle.focus();
  bmEditTitle.select();
}

btnBookmark.addEventListener('click', (e) => {
  e.stopPropagation();
  triggerBookmarkCurrentPage();
});

bmPopoverCloseBtn.addEventListener('click', () => bookmarkPopover.classList.add('hidden'));

bmDoneBtn.addEventListener('click', async () => {
  if (editingBookmarkId) {
    await api.updateBookmarkNode({
      nodeId: editingBookmarkId,
      updates: {
        title: bmEditTitle.value.trim() || 'Bookmark',
        parentId: bmEditFolder.value
      }
    });
    await loadBookmarks();
    showToast('Bookmark diperbarui.', 'success');
  }
  bookmarkPopover.classList.add('hidden');
});

bmEditTitle.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') bmDoneBtn.click();
});

bmRemoveBtn.addEventListener('click', async () => {
  if (editingBookmarkId) {
    await api.deleteBookmarkNode(editingBookmarkId);
    editingBookmarkId = null;
    await loadBookmarks();
    showToast('Bookmark dihapus.', 'info');
  }
  bookmarkPopover.classList.add('hidden');
});

bmMoreManagerBtn.addEventListener('click', () => {
  bookmarkPopover.classList.add('hidden');
  openBookmarkManager(bmEditFolder.value || 'bookmark_bar');
});

// Bookmark Manager Modal
function findFolderById(node, id) {
  if (!node) return null;
  if (node.id === id) return node;
  if (Array.isArray(node.children)) {
    for (const c of node.children) {
      if (c.type === 'folder') {
        const hit = findFolderById(c, id);
        if (hit) return hit;
      }
    }
  }
  return null;
}

function openInlineEditor(mode, node = null, defaultFolderId = 'bookmark_bar') {
  inlineEditorState = { mode, nodeId: node ? node.id : null };
  populateFolderSelect(bmInlineFolder, defaultFolderId);
  bmInlineEditor.classList.remove('hidden');

  if (mode === 'new-folder') {
    bmInlineTitle.value = '';
    bmInlineTitle.placeholder = 'Nama folder baru...';
    bmInlineUrl.classList.add('hidden');
  } else if (mode === 'new-url') {
    bmInlineTitle.value = '';
    bmInlineTitle.placeholder = 'Nama bookmark...';
    bmInlineUrl.value = '';
    bmInlineUrl.classList.remove('hidden');
  } else if (mode === 'edit' && node) {
    bmInlineTitle.value = node.title || '';
    if (node.type === 'folder') {
      bmInlineUrl.classList.add('hidden');
    } else {
      bmInlineUrl.value = node.url || '';
      bmInlineUrl.classList.remove('hidden');
    }
  }
  bmInlineTitle.focus();
}

function openBookmarkEditorInManager(node, parentId) {
  openBookmarkManager(parentId || 'bookmark_bar');
  openInlineEditor('edit', node, parentId || 'bookmark_bar');
}

function openBookmarkManager(folderId = 'bookmark_bar') {
  closeAllPopovers();
  closeBookmarkFloatingMenus();
  selectedManagerFolderId = folderId;
  bmManagerSearch.value = '';
  bmInlineEditor.classList.add('hidden');
  bookmarkManagerOverlay.classList.remove('hidden');
  renderBookmarkManager();
}

function renderBookmarkManager() {
  if (!bookmarksTreeState) return;
  bmFolderSidebar.textContent = '';
  (bookmarksTreeState.folders || []).forEach((fld) => {
    const tab = document.createElement('div');
    tab.className = `bm-folder-tab${fld.id === selectedManagerFolderId && !bmManagerSearch.value.trim() ? ' active' : ''}`;
    tab.style.paddingLeft = `${10 + fld.depth * 14}px`;
    tab.appendChild(createIconSvg('folder', 13));
    const fldName = document.createElement('span');
    fldName.textContent = fld.title;
    tab.appendChild(fldName);
    tab.addEventListener('click', () => {
      selectedManagerFolderId = fld.id;
      bmManagerSearch.value = '';
      renderBookmarkManager();
    });
    bmFolderSidebar.appendChild(tab);
  });

  bmItemsContainer.textContent = '';
  const query = bmManagerSearch.value.trim();
  if (query) {
    api.searchBookmarks(query).then((matches) => {
      renderManagerItemsList(matches, true);
    });
    return;
  }

  const folder =
    findFolderById(bookmarksTreeState.roots.bookmark_bar, selectedManagerFolderId) ||
    findFolderById(bookmarksTreeState.roots.other, selectedManagerFolderId) ||
    bookmarksTreeState.roots.bookmark_bar;
  renderManagerItemsList(folder.children || [], false);
}

function renderManagerItemsList(items, isSearch) {
  bmItemsContainer.textContent = '';
  if (!items || items.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'history-empty-state';
    empty.textContent = isSearch ? 'Tidak ada bookmark yang cocok.' : 'Folder ini masih kosong.';
    bmItemsContainer.appendChild(empty);
    return;
  }

  items.forEach((node) => {
    const row = document.createElement('div');
    row.className = 'bm-row';

    const left = document.createElement('div');
    left.className = 'bm-row-left';
    const icon = document.createElement('span');
    icon.className = 'bm-row-icon';
    setElementIcon(icon, node.type === 'folder' ? 'folder' : 'bookmark', 14);

    const meta = document.createElement('div');
    meta.className = 'bm-row-meta';
    const title = document.createElement('span');
    title.className = 'bm-row-title';
    title.textContent = node.title || node.url;
    const sub = document.createElement('span');
    sub.className = 'bm-row-url';
    sub.textContent = node.type === 'folder' ? `${(node.children || []).length} item` : (node.folderPath ? `${node.folderPath} • ${node.url}` : node.url);
    meta.append(title, sub);
    left.append(icon, meta);

    left.addEventListener('click', () => {
      if (node.type === 'folder') {
        selectedManagerFolderId = node.id;
        bmManagerSearch.value = '';
        renderBookmarkManager();
      } else {
        bookmarkManagerOverlay.classList.add('hidden');
        openBookmarkUrl(node.url);
      }
    });

    const actions = document.createElement('div');
    actions.className = 'bm-row-actions';
    if (node.type === 'url') {
      const openNewBtn = document.createElement('button');
      openNewBtn.className = 'btn-setting-action';
      openNewBtn.textContent = 'Tab Baru';
      openNewBtn.addEventListener('click', () => openBookmarkUrl(node.url, 'new-tab'));
      actions.appendChild(openNewBtn);
    }

    const editBtn = document.createElement('button');
    editBtn.className = 'btn-setting-action';
    editBtn.textContent = 'Edit';
    editBtn.addEventListener('click', () => openInlineEditor('edit', node, selectedManagerFolderId));

    const delBtn = document.createElement('button');
    delBtn.className = 'btn-setting-action btn-danger-soft';
    delBtn.textContent = 'Hapus';
    delBtn.addEventListener('click', async () => {
      await api.deleteBookmarkNode(node.id);
      await loadBookmarks();
    });

    actions.append(editBtn, delBtn);
    row.append(left, actions);
    bmItemsContainer.appendChild(row);
  });
}

btnOpenBookmarkManager.addEventListener('click', () => openBookmarkManager('bookmark_bar'));
btnOpenBookmarksFromSettings.addEventListener('click', () => {
  settingsPopover.classList.add('hidden');
  openBookmarkManager('bookmark_bar');
});
closeBmManagerBtn.addEventListener('click', () => bookmarkManagerOverlay.classList.add('hidden'));
bmManagerSearch.addEventListener('input', () => renderBookmarkManager());
bmNewFolderBtn.addEventListener('click', () => openInlineEditor('new-folder', null, selectedManagerFolderId));
bmNewUrlBtn.addEventListener('click', () => openInlineEditor('new-url', null, selectedManagerFolderId));
bmInlineCancelBtn.addEventListener('click', () => bmInlineEditor.classList.add('hidden'));

bmInlineSaveBtn.addEventListener('click', async () => {
  if (!inlineEditorState) return;
  const title = bmInlineTitle.value.trim();
  const url = bmInlineUrl.value.trim();
  const parentId = bmInlineFolder.value || 'bookmark_bar';

  try {
    if (inlineEditorState.mode === 'new-folder') {
      await api.addBookmarkFolder({ title: title || 'Folder Baru', parentId });
    } else if (inlineEditorState.mode === 'new-url') {
      if (!url) return showToast('URL wajib diisi.', 'error');
      await api.addBookmark({ title: title || url, url, parentId });
    } else if (inlineEditorState.mode === 'edit' && inlineEditorState.nodeId) {
      const updates = { title, parentId };
      if (!bmInlineUrl.classList.contains('hidden')) updates.url = url;
      await api.updateBookmarkNode({ nodeId: inlineEditorState.nodeId, updates });
    }
    bmInlineEditor.classList.add('hidden');
    await loadBookmarks();
    showToast('Perubahan bookmark disimpan.', 'success');
  } catch (err) {
    showToast(err.message || 'Gagal menyimpan bookmark.', 'error');
  }
});

bmImportHtmlBtn.addEventListener('click', async () => {
  const res = await api.importBookmarksHtml();
  if (res && res.success) {
    await loadBookmarks();
    showToast(`Impor selesai: +${res.bookmarksAdded} bookmark, +${res.foldersAdded} folder.`, 'success');
  }
});

bmExportHtmlBtn.addEventListener('click', async () => {
  const res = await api.exportBookmarksHtml();
  if (res && res.success) {
    showToast(`Bookmark diekspor ke ${res.filePath}`, 'success');
  }
});

if (settingBookmarksBarToggle) {
  settingBookmarksBarToggle.addEventListener('change', (e) => toggleBookmarksBarVisibility(e.target.checked));
}

// ==========================================
// Kitt Shields
// ==========================================
async function refreshShieldStats() {
  const stats = await api.getAdBlockStats();
  shieldCountBadge.textContent = stats.totalBlocked || 0;
  statAdsBlocked.textContent = stats.adsBlocked || 0;
  statTrackersBlocked.textContent = stats.trackersBlocked || 0;
  shieldToggleInput.checked = Boolean(stats.enabled);
  shieldBtn.classList.toggle('disabled', !stats.enabled);
  shieldStatusBadge.textContent = stats.enabled ? 'Aktif' : 'Nonaktif';
  shieldStatusBadge.className = stats.enabled ? 'popover-badge green' : 'popover-badge';
  shieldEngineInfo.textContent = stats.engineLoaded
    ? 'Engine Ghostery (EasyList + EasyPrivacy) + Pembersih Parameter Pelacak aktif.'
    : 'Mode Filter Lokal aktif (cache Ghostery belum tersedia saat offline).';
}

shieldBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  togglePopover(shieldPopover);
  refreshShieldStats();
});

shieldToggleInput.addEventListener('change', async (e) => {
  await api.toggleAdBlock(e.target.checked);
  refreshShieldStats();
});

// ==========================================
// Network Privacy (Real DoH + Custom Proxy)
// ==========================================
function renderDohProviders(status) {
  dohProvidersList.textContent = '';
  (status.availableDohProviders || []).forEach((prov) => {
    const item = document.createElement('div');
    const isActive = status.dohEnabled && status.dohProvider === prov.id;
    item.className = `vpn-location-item${isActive ? ' active' : ''}`;

    const details = document.createElement('div');
    details.className = 'loc-details';
    const nameEl = document.createElement('span');
    nameEl.className = 'loc-name';
    nameEl.textContent = prov.name;
    const metaEl = document.createElement('span');
    metaEl.className = 'loc-meta';
    metaEl.textContent = `${prov.badge} • ${prov.description}`;
    details.append(nameEl, metaEl);

    const check = document.createElement('span');
    check.className = 'loc-check';
    if (isActive) check.appendChild(createIconSvg('check', 14));

    item.append(details, check);
    item.addEventListener('click', async () => {
      const updated = await api.setDohConfig({ enabled: true, providerId: prov.id });
      renderNetworkStatus(updated);
      showToast(`DoH aktif: ${prov.name}`, 'success');
    });
    dohProvidersList.appendChild(item);
  });
}

function renderNetworkStatus(status) {
  dohToggleInput.checked = Boolean(status.dohEnabled);
  proxyToggleInput.checked = Boolean(status.proxyEnabled);
  proxyModeSelect.value = status.proxyMode || 'manual';
  if (customDohInput && document.activeElement !== customDohInput) {
    customDohInput.value = status.customDohUrl || '';
  }
  if (document.activeElement !== proxyUrlInput) {
    proxyUrlInput.value = status.proxyMode === 'pac' ? (status.pacScript || '') : (status.proxyUrl || '');
  }
  if (document.activeElement !== proxyBypassInput) {
    proxyBypassInput.value = status.proxyBypassRules || 'localhost,127.0.0.1,<local>';
  }
  proxyUrlInput.placeholder =
    proxyModeSelect.value === 'pac'
      ? 'https://example.com/proxy.pac'
      : 'socks5://127.0.0.1:1080 atau http://host:port';
  proxyBypassInput.classList.toggle('hidden', proxyModeSelect.value === 'pac');

  const activeLabels = [];
  if (status.dohEnabled) activeLabels.push('DoH');
  if (status.proxyEnabled) activeLabels.push('Proxy');

  if (activeLabels.length > 0) {
    vpnBtn.classList.add('active');
    vpnText.textContent = activeLabels.join(' + ');
    vpnPopoverBadge.textContent = `${activeLabels.join(' + ')} Aktif`;
    vpnPopoverBadge.className = 'popover-badge green';
  } else {
    vpnBtn.classList.remove('active');
    vpnText.textContent = 'DNS Standar';
    vpnPopoverBadge.textContent = 'Standar';
    vpnPopoverBadge.className = 'popover-badge';
  }

  renderDohProviders(status);
}

async function refreshNetworkStatus() {
  const status = await api.getNetworkStatus();
  renderNetworkStatus(status);
}

vpnBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  togglePopover(vpnPopover);
  refreshNetworkStatus();
});

dohToggleInput.addEventListener('change', async (e) => {
  const status = await api.setDohConfig({ enabled: e.target.checked });
  renderNetworkStatus(status);
});

btnApplyCustomDoh.addEventListener('click', async () => {
  const url = customDohInput.value.trim();
  if (!url) {
    showToast('Masukkan URL DoH HTTPS yang valid.', 'error');
    return;
  }
  const res = await api.setDohConfig({ enabled: true, providerId: 'custom', customDohUrl: url });
  renderNetworkStatus(res);
  if (res && res.ok === false) {
    showToast(res.error || 'URL DoH tidak valid.', 'error');
    return;
  }
  showToast('DoH kustom diaktifkan.', 'success');
});

proxyModeSelect.addEventListener('change', () => {
  proxyUrlInput.placeholder =
    proxyModeSelect.value === 'pac'
      ? 'https://example.com/proxy.pac'
      : 'socks5://127.0.0.1:1080 atau http://host:port';
  proxyBypassInput.classList.toggle('hidden', proxyModeSelect.value === 'pac');
});

async function saveProxyFromUi(overrideEnabled = null) {
  const mode = proxyModeSelect.value;
  const val = proxyUrlInput.value.trim();
  const payload = {
    enabled: overrideEnabled !== null ? overrideEnabled : proxyToggleInput.checked,
    proxyMode: mode,
    proxyBypassRules: proxyBypassInput.value.trim()
  };
  if (mode === 'pac') payload.pacScript = val;
  else payload.proxyUrl = val;

  const res = await api.setProxyConfig(payload);
  renderNetworkStatus(res.status);
  if (!res.ok) {
    proxyToggleInput.checked = Boolean(res.status.proxyEnabled);
    showToast(res.error || 'Konfigurasi proxy tidak valid.', 'error');
    return;
  }
  showToast(res.status.proxyEnabled ? 'Proxy kustom diaktifkan.' : 'Proxy dinonaktifkan.', 'success');
}

proxyToggleInput.addEventListener('change', (e) => saveProxyFromUi(e.target.checked));
btnApplyProxy.addEventListener('click', () => saveProxyFromUi(true));
btnVerifyProxy.addEventListener('click', async () => {
  proxyVerifyResult.textContent = 'Menguji koneksi...';
  const res = await api.verifyProxyResolution('https://example.com');
  const reachText =
    res.reachable === true
      ? ` • Terhubung (HTTP ${res.statusCode})`
      : res.reachable === false
      ? ' • Tidak dapat dijangkau'
      : '';
  proxyVerifyResult.textContent = `Rute: ${res.resolved || 'DIRECT'}${reachText}`;
});

// ==========================================
// Prisma Downloader
// ==========================================
function updatePrismaBadge() {
  let activeCount = 0;
  downloadsMap.forEach((item) => {
    if (item.status === 'downloading' || item.status === 'paused') activeCount++;
  });
  prismaBadge.textContent = activeCount;
  prismaBadge.classList.toggle('has-active', activeCount > 0);
  prismaEmptyState.style.display = downloadsMap.size > 0 ? 'none' : 'flex';
}

function renderDownloadItem(item) {
  let el = document.getElementById(`dl-item-${item.id}`);
  if (!el) {
    el = document.createElement('div');
    el.id = `dl-item-${item.id}`;
    el.className = 'prisma-download-item';
    prismaDownloadsList.prepend(el);
  }
  el.textContent = '';

  const header = document.createElement('div');
  header.className = 'dl-header';

  const nameSpan = document.createElement('span');
  nameSpan.className = 'dl-filename';
  nameSpan.title = item.savePath || item.filename;
  nameSpan.textContent = item.filename || 'Unduhan';
  nameSpan.addEventListener('click', () => api.openFileInFolder(item.savePath));

  const right = document.createElement('div');
  right.className = 'dl-actions-right';

  const speedSpan = document.createElement('span');
  speedSpan.className = `dl-speed-badge${item.status === 'canceled' ? ' error' : item.status === 'completed' ? ' done' : ''}`;
  speedSpan.textContent =
    item.status === 'completed' ? 'Selesai' : item.status === 'canceled' ? item.speed || 'Gagal' : item.speed || 'Mengunduh...';
  right.appendChild(speedSpan);

  if (item.status === 'downloading' || item.status === 'paused') {
    const cancelBtn = document.createElement('button');
    cancelBtn.className = 'dl-cancel-btn';
    cancelBtn.textContent = 'Batal';
    cancelBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      api.cancelDownload(item.id);
    });
    right.appendChild(cancelBtn);
  }

  header.append(nameSpan, right);

  const barWrap = document.createElement('div');
  barWrap.className = 'dl-progress-bar-container';
  const barFill = document.createElement('div');
  barFill.className = `dl-progress-bar-fill${item.status === 'canceled' ? ' error' : item.status === 'completed' ? ' done' : ''}`;
  const pctScale = Math.max(0, Math.min(100, Number(item.percent) || 0)) / 100;
  barFill.style.transform = `scaleX(${pctScale})`;
  barWrap.appendChild(barFill);

  const meta = document.createElement('div');
  meta.className = 'dl-meta';
  const leftMeta = document.createElement('span');
  const connCount = Number(item.connections) || 1;
  leftMeta.textContent = `${item.percent || 0}% • ${connCount} koneksi`;
  const rightMeta = document.createElement('span');
  rightMeta.textContent =
    item.status === 'completed'
      ? 'Klik nama file untuk buka'
      : item.status === 'canceled'
      ? item.errorMessage || 'Dibatalkan'
      : 'Mengunduh...';
  meta.append(leftMeta, rightMeta);

  el.append(header, barWrap, meta);
}

async function hydratePrismaState() {
  const st = await api.getPrismaState();
  prismaAutoCaptureToggle.checked = Boolean(st.autoCapture);
  if (ytDlpStatusHint) {
    ytDlpStatusHint.textContent = st.ytDlpAvailable
      ? 'yt-dlp terdeteksi dan siap mengunduh media.'
      : 'Catatan: yt-dlp belum terpasang di bin/ atau PATH sistem.';
  }
  const combined = [...(st.activeDownloads || []), ...(st.downloadHistory || [])];
  combined.reverse().forEach((item) => {
    downloadsMap.set(item.id, item);
    renderDownloadItem(item);
  });
  updatePrismaBadge();
}

api.on('prisma-download-started', (item) => {
  downloadsMap.set(item.id, item);
  updatePrismaBadge();
  renderDownloadItem(item);
});

api.on('prisma-download-progress', (item) => {
  downloadsMap.set(item.id, item);
  renderDownloadItem(item);
});

api.on('prisma-download-done', (item) => {
  downloadsMap.set(item.id, item);
  updatePrismaBadge();
  renderDownloadItem(item);
  if (item.status === 'completed') {
    showToast(`Unduhan selesai: ${item.filename}`, 'success');
  } else if (item.errorMessage) {
    showToast(`Unduhan gagal: ${item.errorMessage}`, 'error');
  }
});

function getCurrentActiveUrl() {
  const activeTab = getActiveTab();
  if (!activeTab || !activeTab.webview) return '';
  try {
    return activeTab.webview.getURL ? activeTab.webview.getURL() : activeTab.url || '';
  } catch {
    return activeTab.url || '';
  }
}

function isMediaSite(url) {
  return Boolean(
    url &&
      (url.includes('youtube.com') ||
        url.includes('youtu.be') ||
        url.includes('tiktok.com') ||
        url.includes('instagram.com'))
  );
}

function switchPrismaTab(tabName) {
  [tabPrismaActive, tabPrismaGrabber, tabPrismaAdd].forEach((b) => b.classList.remove('active'));
  [panelPrismaActive, panelPrismaGrabber, panelPrismaAdd].forEach((p) => p.classList.add('hidden'));

  if (tabName === 'active') {
    tabPrismaActive.classList.add('active');
    panelPrismaActive.classList.remove('hidden');
  } else if (tabName === 'grabber') {
    tabPrismaGrabber.classList.add('active');
    panelPrismaGrabber.classList.remove('hidden');
    const curUrl = getCurrentActiveUrl();
    if (!prismaMediaUrlInput.value.trim() && isMediaSite(curUrl)) {
      prismaMediaUrlInput.value = curUrl;
    }
  } else if (tabName === 'add') {
    tabPrismaAdd.classList.add('active');
    panelPrismaAdd.classList.remove('hidden');
  }
}

prismaBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  const willShow = prismaPopover.classList.contains('hidden');
  togglePopover(prismaPopover);
  if (willShow) {
    hydratePrismaState();
    const curUrl = getCurrentActiveUrl();
    if (isMediaSite(curUrl)) {
      prismaMediaUrlInput.value = curUrl;
      switchPrismaTab('grabber');
    }
  }
});

tabPrismaActive.addEventListener('click', () => switchPrismaTab('active'));
tabPrismaGrabber.addEventListener('click', () => switchPrismaTab('grabber'));
tabPrismaAdd.addEventListener('click', () => switchPrismaTab('add'));

btnAutoPasteCurrentTab.addEventListener('click', () => {
  const curUrl = getCurrentActiveUrl();
  if (curUrl && !isInternalPage(curUrl)) prismaMediaUrlInput.value = curUrl;
  else showToast('Tidak ada URL aktif di tab saat ini.', 'info');
});

prismaAutoCaptureToggle.addEventListener('change', async (e) => {
  await api.togglePrismaAutoCapture(e.target.checked);
});

btnOpenDownloadsFolder.addEventListener('click', () => api.openDownloadsFolder());

btnClearDownloadHistory.addEventListener('click', async () => {
  await api.clearDownloadHistory();
  downloadsMap.forEach((item, id) => {
    if (item.status !== 'downloading' && item.status !== 'paused') {
      downloadsMap.delete(id);
      const el = document.getElementById(`dl-item-${id}`);
      if (el) el.remove();
    }
  });
  updatePrismaBadge();
});

btnGrabMedia.addEventListener('click', async () => {
  let url = prismaMediaUrlInput.value.trim();
  if (!url) {
    const curUrl = getCurrentActiveUrl();
    if (isMediaSite(curUrl)) {
      url = curUrl;
      prismaMediaUrlInput.value = url;
    }
  }
  if (!url) {
    showToast('Masukkan URL video YouTube/TikTok/IG terlebih dahulu.', 'error');
    return;
  }
  const selectedRadio = document.querySelector('input[name="mediaFormat"]:checked');
  const format = selectedRadio ? selectedRadio.value : 'bestvideo';
  switchPrismaTab('active');
  await api.startMediaDownload({ url, format });
  prismaMediaUrlInput.value = '';
});

btnStartDirectDownload.addEventListener('click', async () => {
  const url = prismaDirectUrlInput.value.trim();
  if (!url) {
    showToast('Masukkan link unduhan http:// atau https://.', 'error');
    return;
  }
  try {
    switchPrismaTab('active');
    await api.startDirectDownload({ url, connections: 8 });
    prismaDirectUrlInput.value = '';
  } catch (err) {
    showToast(err.message || 'Gagal memulai unduhan.', 'error');
  }
});

// ==========================================
// Settings & Extensions
// ==========================================
async function refreshLoadedExtensions() {
  if (!loadedExtensionsList) return;
  const exts = await api.getLoadedExtensions();
  loadedExtensionsList.textContent = '';
  if (!exts || exts.length === 0) {
    const empty = document.createElement('small');
    empty.style.color = 'var(--mac-text-muted)';
    empty.textContent = 'Belum ada ekstensi dimuat.';
    loadedExtensionsList.appendChild(empty);
    return;
  }
  exts.forEach((ext) => {
    const row = document.createElement('div');
    row.className = 'extension-item';
    const badge = document.createElement('span');
    badge.className = 'ext-badge';
    badge.textContent = 'MV3';
    const meta = document.createElement('div');
    meta.className = 'ext-meta';
    const name = document.createElement('span');
    name.className = 'ext-name';
    name.textContent = `${ext.name} v${ext.version}`;
    const st = document.createElement('span');
    st.className = 'ext-status';
    st.textContent = 'Aktif';
    meta.append(name, st);
    row.append(badge, meta);
    loadedExtensionsList.appendChild(row);
  });
}

btnSettings.addEventListener('click', (e) => {
  e.stopPropagation();
  const willShow = settingsPopover.classList.contains('hidden');
  togglePopover(settingsPopover);
  if (willShow) {
    refreshLoadedExtensions();
    refreshPrivacyToggles();
  }
});

async function refreshPrivacyToggles() {
  const st = await api.getPrivacySettings();
  if (settingCleanUaToggle) settingCleanUaToggle.checked = Boolean(st.cleanUserAgent);
  if (settingBlock3pCookiesToggle) settingBlock3pCookiesToggle.checked = Boolean(st.blockThirdPartyCookies);
  if (settingWebRtcToggle) settingWebRtcToggle.checked = Boolean(st.webrtcProtection);
  if (settingFingerprintToggle) settingFingerprintToggle.checked = Boolean(st.fingerprintShield);
}

settingCleanUaToggle.addEventListener('change', (e) =>
  api.updatePrivacySettings({ cleanUserAgent: e.target.checked })
);
settingBlock3pCookiesToggle.addEventListener('change', (e) =>
  api.updatePrivacySettings({ blockThirdPartyCookies: e.target.checked })
);
settingWebRtcToggle.addEventListener('change', (e) =>
  api.updatePrivacySettings({ webrtcProtection: e.target.checked })
);
settingFingerprintToggle.addEventListener('change', (e) =>
  api.updatePrivacySettings({ fingerprintShield: e.target.checked })
);

btnOpenClearDataFromSettings.addEventListener('click', () => {
  settingsPopover.classList.add('hidden');
  openClearDataModal('clear');
});

closeSettingsBtn.addEventListener('click', () => settingsPopover.classList.add('hidden'));
btnSettingOpenDownloads.addEventListener('click', () => api.openDownloadsFolder());

searchEngineSelect.addEventListener('change', () => {
  prefs.searchEngine = searchEngineSelect.value;
  savePrefs();
  showToast(`Mesin pencari default: ${searchEngineSelect.options[searchEngineSelect.selectedIndex].text}`, 'success');
});

settingCosmeticToggle.addEventListener('change', async () => {
  prefs.cosmeticHiding = settingCosmeticToggle.checked;
  savePrefs();
  await api.setCosmeticHiding(prefs.cosmeticHiding);
});

settingYtSkipToggle.addEventListener('change', () => {
  prefs.ytAdSkip = settingYtSkipToggle.checked;
  savePrefs();
  tabs.forEach((t) => {
    try {
      t.webview.executeJavaScript(`window.__nexa_yt_skip_enabled = ${Boolean(prefs.ytAdSkip)};`);
    } catch {}
  });
});

btnLoadCustomExt.addEventListener('click', async () => {
  const res = await api.loadCustomExtension();
  if (res.success) {
    showToast(`Ekstensi "${res.name}" berhasil dimuat!`, 'success');
    refreshLoadedExtensions();
  } else if (res.error) {
    showToast('Gagal memuat ekstensi: ' + res.error, 'error');
  }
});

btnOpenProfilePicker.addEventListener('click', () => {
  settingsPopover.classList.add('hidden');
  openProfileChooser();
});

btnPrintPageFromSettings.addEventListener('click', () => {
  settingsPopover.classList.add('hidden');
  triggerPrintActivePage();
});

btnSavePdfFromSettings.addEventListener('click', () => {
  settingsPopover.classList.add('hidden');
  triggerSaveActivePagePdf();
});

btnSavePageFromSettings.addEventListener('click', () => {
  settingsPopover.classList.add('hidden');
  triggerSaveActivePageHtml();
});

btnFullscreenFromSettings.addEventListener('click', () => {
  settingsPopover.classList.add('hidden');
  api.toggleFullscreen();
});

// ==========================================
// Profile Chooser & Partition Isolation
// ==========================================
function applyProfileToHeader(prof) {
  if (!prof) return;
  activeProfileName.textContent = prof.name || 'Kitt';
  activeProfileAvatar.src = isSafeDisplayUrl(prof.avatarUrl) ? prof.avatarUrl : 'assets/nexa_logo.png';
  if (prof.partition) activePartition = prof.partition;
}

async function openProfileChooser() {
  profileModalOverlay.classList.remove('hidden');
  profileCardsGrid.textContent = '';

  const [profiles, settings] = await Promise.all([
    api.getChromeProfiles(),
    api.getProfileSettings()
  ]);

  if (profileStartupToggle) {
    profileStartupToggle.checked = Boolean(settings.showPickerOnStartup);
  }

  if (!profiles || profiles.length === 0) {
    const empty = document.createElement('div');
    empty.style.cssText = 'color:#94A3B8;padding:20px;grid-column:1/-1;text-align:center;';
    empty.textContent = 'Tidak ada profil Chrome ditemukan. Gunakan profil default NEXA atau Mode Tamu.';
    profileCardsGrid.appendChild(empty);
    return;
  }

  profiles.forEach((p) => {
    const card = document.createElement('div');
    card.className = 'profile-card';

    const tag = document.createElement('span');
    tag.className = 'profile-import-tag';
    tag.textContent = 'Chrome';
    card.appendChild(tag);

    if (isSafeDisplayUrl(p.avatarUrl)) {
      const img = document.createElement('img');
      img.src = p.avatarUrl;
      img.className = 'profile-card-avatar';
      img.alt = p.name;
      card.appendChild(img);
    } else {
      const init = document.createElement('div');
      init.className = 'profile-card-initial';
      init.textContent = p.initial || 'K';
      card.appendChild(init);
    }

    const nameEl = document.createElement('strong');
    nameEl.className = 'profile-card-name';
    nameEl.title = p.name;
    nameEl.textContent = p.name;

    const subEl = document.createElement('span');
    subEl.className = 'profile-card-sub';
    subEl.textContent = p.gaiaName || 'Profil Pengguna';

    card.append(nameEl, subEl);
    card.addEventListener('click', async () => {
      await selectProfile(p);
      profileModalOverlay.classList.add('hidden');
    });
    profileCardsGrid.appendChild(card);
  });
}

async function selectProfile(p) {
  const updated = await api.setActiveProfile(p.id);
  applyProfileToHeader(updated);

  const importStats = await api.importChromeBookmarks(p.id);
  await loadBookmarks();
  const added = importStats?.bookmarksAdded || 0;
  showToast(
    `Profil aktif: ${updated.name}${added > 0 ? ` (+${added} bookmark Chrome)` : ''}`,
    'success'
  );
}

profilePickerBtn.addEventListener('click', openProfileChooser);
closeProfileModalBtn.addEventListener('click', () => profileModalOverlay.classList.add('hidden'));

profileStartupToggle.addEventListener('change', async (e) => {
  await api.setProfileStartupPicker(e.target.checked);
});

btnGuestMode.addEventListener('click', async () => {
  const updated = await api.setActiveProfile('Guest');
  applyProfileToHeader(updated);
  await loadBookmarks();
  profileModalOverlay.classList.add('hidden');
  createTab();
  showToast('Beralih ke Mode Tamu (sesi terpisah).', 'info');
});

btnIncognitoMode.addEventListener('click', () => {
  profileModalOverlay.classList.add('hidden');
  createTab(null, true);
});

btnOpenIncognitoTab.addEventListener('click', () => {
  settingsPopover.classList.add('hidden');
  createTab(null, true);
});

// ==========================================
// Browsing History (Debounced & XSS-Safe)
// ==========================================
function scheduleHistoryRecord(tabId, title, url, favicon) {
  if (!url || isInternalPage(url) || url.startsWith('about:') || url.startsWith('chrome:')) return;
  if (historyDebounceTimers.has(tabId)) {
    clearTimeout(historyDebounceTimers.get(tabId));
  }
  const timer = setTimeout(() => {
    historyDebounceTimers.delete(tabId);
    recordHistory(title, url, favicon);
  }, 600);
  historyDebounceTimers.set(tabId, timer);
}

function recordHistory(title, url, favicon) {
  try {
    let history = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
    const recentIndex = history.findIndex((h, idx) => idx < 10 && h.url === url);
    if (recentIndex !== -1) {
      history[recentIndex].timestamp = Date.now();
      if (title && title !== url) history[recentIndex].title = title;
      if (favicon) history[recentIndex].favicon = favicon;
      const [item] = history.splice(recentIndex, 1);
      history.unshift(item);
    } else {
      history.unshift({
        id: 'hist_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        title: title || url,
        url,
        favicon: isSafeDisplayUrl(favicon) ? favicon : null,
        timestamp: Date.now()
      });
      if (history.length > 500) history = history.slice(0, 500);
    }
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  } catch (err) {
    console.warn('[History] Error:', err);
  }
}

function getHistory() {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
  } catch {
    return [];
  }
}

function deleteHistoryItem(id) {
  const next = getHistory().filter((h) => h.id !== id);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  renderHistoryList(historySearchInput ? historySearchInput.value.trim() : '');
}

let clearConfirmArmed = false;
function clearAllHistory() {
  if (!clearConfirmArmed) {
    clearConfirmArmed = true;
    btnClearAllHistory.textContent = 'Klik lagi untuk konfirmasi';
    setTimeout(() => {
      clearConfirmArmed = false;
      btnClearAllHistory.textContent = 'Hapus Semua';
    }, 3500);
    return;
  }
  clearConfirmArmed = false;
  btnClearAllHistory.textContent = 'Hapus Semua';
  localStorage.removeItem(HISTORY_KEY);
  renderHistoryList();
  showToast('Semua riwayat penjelajahan dihapus.', 'info');
}

function formatHistoryTime(timestamp) {
  const d = new Date(timestamp);
  const isToday = d.toDateString() === new Date().toDateString();
  const timeStr = d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  if (isToday) return `Hari Ini, ${timeStr}`;
  const dateStr = d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
  return `${dateStr}, ${timeStr}`;
}

function renderHistoryList(filterQuery = '') {
  if (!historyListContainer) return;
  const history = getHistory();
  historyListContainer.textContent = '';

  const q = filterQuery.toLowerCase();
  const filtered = filterQuery
    ? history.filter(
        (h) =>
          (h.title && h.title.toLowerCase().includes(q)) ||
          (h.url && h.url.toLowerCase().includes(q))
      )
    : history;

  if (filtered.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'history-empty-state';
    const icon = document.createElement('span');
    icon.className = 'empty-icon-wrap';
    setElementIcon(icon, 'clock', 20);
    const strong = document.createElement('strong');
    strong.textContent = filterQuery ? 'Tidak ada hasil yang cocok' : 'Belum ada riwayat';
    const p = document.createElement('p');
    p.textContent = filterQuery
      ? 'Coba kata kunci lain'
      : 'Halaman yang Anda kunjungi akan muncul di sini';
    empty.append(icon, strong, p);
    historyListContainer.appendChild(empty);
    return;
  }

  filtered.forEach((item) => {
    const el = document.createElement('div');
    el.className = 'history-item';

    const left = document.createElement('div');
    left.className = 'history-item-left';

    const fav = document.createElement('div');
    fav.className = 'history-favicon';
    if (isSafeDisplayUrl(item.favicon)) {
      const img = document.createElement('img');
      img.src = item.favicon;
      img.alt = '';
      img.addEventListener('error', () => {
        setElementIcon(fav, 'globe', 14);
      });
      fav.appendChild(img);
    } else {
      setElementIcon(fav, 'globe', 14);
    }

    const info = document.createElement('div');
    info.className = 'history-info';
    const titleSpan = document.createElement('span');
    titleSpan.className = 'history-title';
    titleSpan.title = item.title || item.url;
    titleSpan.textContent = item.title || item.url;
    const urlSpan = document.createElement('span');
    urlSpan.className = 'history-url';
    urlSpan.title = item.url;
    urlSpan.textContent = item.url;
    info.append(titleSpan, urlSpan);
    left.append(fav, info);

    left.addEventListener('click', () => {
      historyModalOverlay.classList.add('hidden');
      const activeTab = getActiveTab();
      if (activeTab && activeTab.webview) activeTab.webview.loadURL(item.url);
      else createTab(item.url);
    });

    const right = document.createElement('div');
    right.className = 'history-item-right';
    const timeSpan = document.createElement('span');
    timeSpan.className = 'history-time';
    timeSpan.textContent = formatHistoryTime(item.timestamp);

    const delBtn = document.createElement('button');
    delBtn.className = 'history-delete-btn';
    delBtn.title = 'Hapus dari riwayat';
    delBtn.setAttribute('aria-label', 'Hapus dari riwayat');
    setElementIcon(delBtn, 'close', 12);
    delBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      deleteHistoryItem(item.id);
    });

    right.append(timeSpan, delBtn);
    el.append(left, right);
    historyListContainer.appendChild(el);
  });
}

function openHistoryModal() {
  closeAllPopovers();
  profileModalOverlay.classList.add('hidden');
  historyModalOverlay.classList.remove('hidden');
  historySearchInput.value = '';
  renderHistoryList();
  setTimeout(() => historySearchInput.focus(), 50);
}

closeHistoryModalBtn.addEventListener('click', () => historyModalOverlay.classList.add('hidden'));
btnClearAllHistory.addEventListener('click', clearAllHistory);
historySearchInput.addEventListener('input', (e) => renderHistoryList(e.target.value.trim()));
btnHistory.addEventListener('click', openHistoryModal);
btnOpenHistoryFromSettings.addEventListener('click', () => {
  settingsPopover.classList.add('hidden');
  openHistoryModal();
});

btnOpenClearDataFromHistory.addEventListener('click', () => {
  historyModalOverlay.classList.add('hidden');
  openClearDataModal('cookies');
});

// ==========================================
// Clear Browsing Data & Cookie Inspector
// ==========================================
function switchClearDataTab(tabName) {
  const isClear = tabName === 'clear';
  tabClearBrowsing.classList.toggle('active', isClear);
  tabCookieInspector.classList.toggle('active', !isClear);
  panelClearBrowsing.classList.toggle('hidden', !isClear);
  panelCookieInspector.classList.toggle('hidden', isClear);
  if (!isClear) refreshCookieInspector();
}

function openClearDataModal(initialTab = 'clear') {
  closeAllPopovers();
  historyModalOverlay.classList.add('hidden');
  profileModalOverlay.classList.add('hidden');
  bookmarkManagerOverlay.classList.add('hidden');
  clearDataOverlay.classList.remove('hidden');
  switchClearDataTab(initialTab);
}

async function refreshCookieInspector() {
  cookieListContainer.textContent = '';
  const query = cookieSearchInput.value.trim();
  const cookies = await api.getCookies({ domain: query, partition: activePartition });
  if (!cookies || cookies.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'history-empty-state';
    empty.textContent = query ? 'Tidak ada cookie yang cocok.' : 'Tidak ada cookie tersimpan di profil ini.';
    cookieListContainer.appendChild(empty);
    return;
  }

  cookies.forEach((c) => {
    const row = document.createElement('div');
    row.className = 'history-item';

    const left = document.createElement('div');
    left.className = 'history-info';
    const title = document.createElement('span');
    title.className = 'history-title';
    title.textContent = `${c.name} (${c.domain})`;
    const sub = document.createElement('span');
    sub.className = 'history-url';
    sub.textContent = `${c.path}${c.secure ? ' • Secure' : ''}${c.httpOnly ? ' • HttpOnly' : ''}`;
    left.append(title, sub);

    const right = document.createElement('div');
    right.className = 'history-item-right';

    const delDomBtn = document.createElement('button');
    delDomBtn.className = 'btn-setting-action';
    delDomBtn.textContent = 'Hapus Domain';
    delDomBtn.addEventListener('click', async () => {
      const removed = await api.deleteDomainCookies({ domain: c.domain, partition: activePartition });
      await refreshCookieInspector();
      showToast(`Dihapus ${removed} cookie untuk ${c.domain}.`, 'info');
    });

    const delOneBtn = document.createElement('button');
    delOneBtn.className = 'history-delete-btn';
    delOneBtn.title = 'Hapus cookie ini';
    delOneBtn.setAttribute('aria-label', 'Hapus cookie ini');
    setElementIcon(delOneBtn, 'close', 12);
    delOneBtn.addEventListener('click', async () => {
      await api.deleteCookie({ url: c.url, name: c.name, partition: activePartition });
      await refreshCookieInspector();
    });

    right.append(delDomBtn, delOneBtn);
    row.append(left, right);
    cookieListContainer.appendChild(row);
  });
}

closeClearDataBtn.addEventListener('click', () => clearDataOverlay.classList.add('hidden'));
tabClearBrowsing.addEventListener('click', () => switchClearDataTab('clear'));
tabCookieInspector.addEventListener('click', () => switchClearDataTab('cookies'));
cookieSearchInput.addEventListener('input', refreshCookieInspector);
btnRefreshCookies.addEventListener('click', refreshCookieInspector);

btnExecuteClearData.addEventListener('click', async () => {
  const clearHist = Boolean(clearOptHistory.checked);
  const clearCookies = Boolean(clearOptCookies.checked);
  const clearCache = Boolean(clearOptCache.checked);
  const clearSiteData = Boolean(clearOptSiteData.checked);
  const originRaw = clearOptOrigin.value.trim();

  if (originRaw && !/^https?:\/\//i.test(originRaw)) {
    showToast('Origin opsional harus diawali http:// atau https://', 'error');
    return;
  }

  if (clearHist) {
    if (originRaw) {
      const originHost = new URL(originRaw).hostname;
      const kept = getHistory().filter((h) => {
        try {
          return new URL(h.url).hostname !== originHost;
        } catch {
          return true;
        }
      });
      localStorage.setItem(HISTORY_KEY, JSON.stringify(kept));
    } else {
      localStorage.removeItem(HISTORY_KEY);
    }
    if (!historyModalOverlay.classList.contains('hidden')) renderHistoryList();
  }

  if (clearCookies || clearCache || clearSiteData) {
    await api.clearBrowsingData({
      cookies: clearCookies,
      cache: clearCache,
      siteData: clearSiteData,
      origin: originRaw || null
    });
  }

  clearDataOverlay.classList.add('hidden');
  showToast('Data penjelajahan, cookie, dan cache terpilih berhasil dibersihkan.', 'success');
});

// ==========================================
// KittDesk Drawer
// ==========================================
function setDrawerState(open) {
  isDrawerOpen = open;
  kittDeskDrawer.classList.toggle('closed', !open);
  kittDeskToggleBtn.classList.toggle('active-glow', open);
}

kittDeskToggleBtn.addEventListener('click', () => setDrawerState(!isDrawerOpen));
closeDrawerBtn.addEventListener('click', () => setDrawerState(false));

btnDownloadApkDirect.addEventListener('click', async () => {
  const info = await api.getKittDeskApkInfo();
  if (info.exists) {
    await api.openFileInFolder(info.path);
    showToast('File KittDesk.apk ditemukan dan dibuka di folder.', 'success');
  } else {
    showToast('KittDesk.apk belum ada di assets/ maupun Downloads.', 'info');
  }
});

// ==========================================
// Active WebContents Helpers (Print, PDF, Save HTML, View Source)
// ==========================================
function getActiveWebContentsId() {
  const activeTab = getActiveTab();
  if (activeTab && activeTab.webview && typeof activeTab.webview.getWebContentsId === 'function') {
    try {
      return activeTab.webview.getWebContentsId();
    } catch {
      return null;
    }
  }
  return null;
}

async function triggerPrintActivePage() {
  const webContentsId = getActiveWebContentsId();
  const res = await api.printPage({ webContentsId });
  if (res && !res.ok && res.error) {
    showToast(res.error, 'error');
  }
}

async function triggerSaveActivePagePdf() {
  const activeTab = getActiveTab();
  const webContentsId = getActiveWebContentsId();
  try {
    const res = await api.printToPdf({
      webContentsId,
      pageTitle: activeTab ? activeTab.title : 'nexa-halaman'
    });
    if (res && res.ok) {
      showToast(`PDF disimpan: ${res.filename}`, 'success');
    } else if (res && res.error) {
      showToast(res.error, 'error');
    }
  } catch (err) {
    showToast(err.message || 'Gagal mengekspor PDF.', 'error');
  }
}

async function triggerSaveActivePageHtml() {
  const activeTab = getActiveTab();
  const webContentsId = getActiveWebContentsId();
  try {
    const res = await api.savePage({
      webContentsId,
      pageTitle: activeTab ? activeTab.title : 'nexa-halaman'
    });
    if (res && res.ok) {
      showToast(`Halaman disimpan: ${res.filename}`, 'success');
    } else if (res && res.error) {
      showToast(res.error, 'error');
    }
  } catch (err) {
    showToast(err.message || 'Gagal menyimpan halaman.', 'error');
  }
}

function triggerViewActiveSource() {
  const curUrl = getCurrentActiveUrl();
  if (!curUrl || isInternalPage(curUrl) || curUrl.startsWith('view-source:')) {
    showToast('Halaman ini tidak memiliki sumber HTML eksternal.', 'info');
    return;
  }
  createTab(`view-source:${curUrl}`, false);
}

// ==========================================
// Site Permissions Prompt Banner Queue
// ==========================================
const permissionQueue = [];
let activePermissionPrompt = null;

function showNextPermissionPrompt() {
  if (activePermissionPrompt || permissionQueue.length === 0) return;
  activePermissionPrompt = permissionQueue.shift();
  permOriginText.textContent = activePermissionPrompt.origin || 'Situs ini';
  permLabelText.textContent = activePermissionPrompt.label || activePermissionPrompt.permission;
  permRememberCheck.checked = !activePermissionPrompt.isIncognito;
  permRememberCheck.disabled = Boolean(activePermissionPrompt.isIncognito);
  permissionBar.classList.remove('hidden');
}

async function answerActivePermission(allow) {
  if (!activePermissionPrompt) return;
  const req = activePermissionPrompt;
  activePermissionPrompt = null;
  permissionBar.classList.add('hidden');
  await api.respondPermission({
    requestId: req.requestId,
    allow,
    remember: Boolean(permRememberCheck.checked) && !req.isIncognito
  });
  showToast(
    allow ? `Izin ${req.label} diberikan untuk ${req.origin}.` : `Izin ${req.label} ditolak.`,
    allow ? 'success' : 'info'
  );
  showNextPermissionPrompt();
}

btnPermAllow.addEventListener('click', () => answerActivePermission(true));
btnPermDeny.addEventListener('click', () => answerActivePermission(false));

api.on('permission-prompt', (req) => {
  if (!req || !req.requestId) return;
  permissionQueue.push(req);
  showNextPermissionPrompt();
});

// ==========================================
// Main -> Renderer IPC Events
// ==========================================
api.on('paste-and-go', (text) => {
  if (text) {
    urlInput.value = text;
    navigateTo(text);
  }
});

api.on('open-new-tab', (payload) => {
  if (!payload) return;
  if (typeof payload === 'string') {
    createTab(payload, false);
  } else if (payload.url) {
    createTab(payload.url, false, { background: Boolean(payload.background) });
  }
});

api.on('open-incognito-tab', (url) => {
  if (url) createTab(url, true);
});

api.on('prisma-start-download', (url) => {
  if (!url) return;
  if (isMediaSite(url)) {
    prismaMediaUrlInput.value = url;
    switchPrismaTab('grabber');
  } else {
    prismaDirectUrlInput.value = url;
    switchPrismaTab('add');
  }
  closeAllPopovers();
  prismaPopover.classList.remove('hidden');
  hydratePrismaState();
});

api.on('window-state-changed', (state) => {
  if (!state) return;
  if (typeof state.fullscreen === 'boolean') {
    if (!state.fullscreen) {
      document.body.classList.remove('is-html-fullscreen');
    }
  }
});

// ==========================================
// Native Screenshot Capture, Area Snip & Export
// ==========================================
let currentScreenshot = null;
let screenshotMode = 'page';
let snipDragStart = null;

function updateScreenshotModeTabs(mode) {
  screenshotMode = mode === 'window' ? 'window' : mode === 'area' ? 'area' : 'page';
  const isPage = screenshotMode === 'page';
  const isArea = screenshotMode === 'area';
  const isWindow = screenshotMode === 'window';
  btnShotModePage.classList.toggle('active', isPage);
  btnShotModePage.setAttribute('aria-selected', String(isPage));
  btnShotModeArea.classList.toggle('active', isArea);
  btnShotModeArea.setAttribute('aria-selected', String(isArea));
  btnShotModeWindow.classList.toggle('active', isWindow);
  btnShotModeWindow.setAttribute('aria-selected', String(isWindow));
}

function setScreenshotActionsDisabled(disabled) {
  btnSaveScreenshotQuick.disabled = disabled;
  btnSaveScreenshotAs.disabled = disabled;
  btnCopyScreenshot.disabled = disabled;
}

function closeAreaSnipOverlay() {
  snipDragStart = null;
  snipOverlay.classList.add('hidden');
  snipSelectionBox.classList.add('hidden');
}

function startAreaSnipMode() {
  updateScreenshotModeTabs('area');
  closeAllPopovers();
  closeBookmarkFloatingMenus();
  snipSelectionBox.classList.add('hidden');
  snipOverlay.classList.remove('hidden');
}

snipOverlay.addEventListener('mousedown', (e) => {
  if (snipHintBar.contains(e.target)) return;
  const bounds = snipOverlay.getBoundingClientRect();
  snipDragStart = {
    x: e.clientX - bounds.left,
    y: e.clientY - bounds.top
  };
  snipSelectionBox.style.left = `${snipDragStart.x}px`;
  snipSelectionBox.style.top = `${snipDragStart.y}px`;
  snipSelectionBox.style.width = '0px';
  snipSelectionBox.style.height = '0px';
  snipSelectionBox.classList.remove('hidden');
});

snipOverlay.addEventListener('mousemove', (e) => {
  if (!snipDragStart) return;
  const bounds = snipOverlay.getBoundingClientRect();
  const curX = Math.max(0, Math.min(bounds.width, e.clientX - bounds.left));
  const curY = Math.max(0, Math.min(bounds.height, e.clientY - bounds.top));
  const left = Math.min(snipDragStart.x, curX);
  const top = Math.min(snipDragStart.y, curY);
  const width = Math.abs(curX - snipDragStart.x);
  const height = Math.abs(curY - snipDragStart.y);
  snipSelectionBox.style.left = `${left}px`;
  snipSelectionBox.style.top = `${top}px`;
  snipSelectionBox.style.width = `${width}px`;
  snipSelectionBox.style.height = `${height}px`;
});

snipOverlay.addEventListener('mouseup', (e) => {
  if (!snipDragStart) return;
  const bounds = snipOverlay.getBoundingClientRect();
  const curX = Math.max(0, Math.min(bounds.width, e.clientX - bounds.left));
  const curY = Math.max(0, Math.min(bounds.height, e.clientY - bounds.top));
  const rect = {
    x: Math.round(Math.min(snipDragStart.x, curX)),
    y: Math.round(Math.min(snipDragStart.y, curY)),
    width: Math.round(Math.abs(curX - snipDragStart.x)),
    height: Math.round(Math.abs(curY - snipDragStart.y))
  };
  closeAreaSnipOverlay();
  if (rect.width < 10 || rect.height < 10) {
    showToast('Area pilihan terlalu kecil. Coba seret lebih lebar.', 'info');
    return;
  }
  captureAndShowScreenshot('area', rect);
});

btnCancelSnip.addEventListener('click', (e) => {
  e.stopPropagation();
  closeAreaSnipOverlay();
});

async function captureAndShowScreenshot(mode = screenshotMode, rect = null) {
  if (mode === 'area' && !rect) {
    startAreaSnipMode();
    return;
  }

  updateScreenshotModeTabs(mode);
  closeAllPopovers();
  closeBookmarkFloatingMenus();

  const activeTab = getActiveTab();
  const webContentsId = getActiveWebContentsId();

  // Wait one frame when capturing whole window or after snip overlay closes so UI chrome is clean
  if (screenshotMode === 'window' || rect) {
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  }

  screenshotPreviewImg.classList.add('hidden');
  screenshotStatusText.textContent = 'Menangkap layar...';
  screenshotStatusText.classList.remove('hidden');
  screenshotSavedRow.classList.add('hidden');
  screenshotDimBadge.textContent = 'Memproses';
  setScreenshotActionsDisabled(true);

  try {
    const res = await api.captureScreenshot({
      mode: screenshotMode === 'window' ? 'window' : 'page',
      webContentsId,
      pageTitle: activeTab ? activeTab.title : 'nexa',
      rect
    });

    screenshotPopover.classList.remove('hidden');

    if (!res || !res.ok || !res.dataUrl) {
      currentScreenshot = null;
      screenshotDimBadge.textContent = 'Gagal';
      screenshotStatusText.textContent = res?.error || 'Gagal menangkap layar.';
      showToast(res?.error || 'Gagal menangkap layar.', 'error');
      return;
    }

    currentScreenshot = {
      dataUrl: res.dataUrl,
      suggestedFilename: res.suggestedFilename,
      savedPath: null
    };

    screenshotPreviewImg.src = res.dataUrl;
    screenshotPreviewImg.classList.remove('hidden');
    screenshotStatusText.classList.add('hidden');
    screenshotDimBadge.textContent = `${res.width} x ${res.height}`;
    setScreenshotActionsDisabled(false);

    if (res.copiedToClipboard) {
      showToast('Screenshot ditangkap & disalin ke clipboard.', 'success');
    } else {
      showToast('Screenshot siap disimpan.', 'info');
    }
  } catch (err) {
    currentScreenshot = null;
    screenshotPopover.classList.remove('hidden');
    screenshotDimBadge.textContent = 'Gagal';
    screenshotStatusText.textContent = err.message || 'Gagal menangkap layar.';
    showToast('Gagal menangkap layar.', 'error');
  }
}

btnScreenshot.addEventListener('click', (e) => {
  e.stopPropagation();
  if (!screenshotPopover.classList.contains('hidden')) {
    screenshotPopover.classList.add('hidden');
    return;
  }
  captureAndShowScreenshot(screenshotMode === 'area' ? 'page' : screenshotMode);
});

closeScreenshotBtn.addEventListener('click', () => screenshotPopover.classList.add('hidden'));
btnShotModePage.addEventListener('click', () => captureAndShowScreenshot('page'));
btnShotModeArea.addEventListener('click', () => startAreaSnipMode());
btnShotModeWindow.addEventListener('click', () => captureAndShowScreenshot('window'));
btnRetakeScreenshot.addEventListener('click', () => {
  if (screenshotMode === 'area') startAreaSnipMode();
  else captureAndShowScreenshot(screenshotMode);
});

btnSaveScreenshotQuick.addEventListener('click', async () => {
  if (!currentScreenshot?.dataUrl) return;
  try {
    const res = await api.saveScreenshotQuick({
      dataUrl: currentScreenshot.dataUrl,
      filename: currentScreenshot.suggestedFilename
    });
    if (res && res.ok) {
      currentScreenshot.savedPath = res.filePath;
      screenshotSavedName.textContent = res.filename;
      screenshotSavedName.title = res.filePath;
      screenshotSavedRow.classList.remove('hidden');
      showToast(`Screenshot disimpan: ${res.filename}`, 'success');
    }
  } catch (err) {
    showToast(err.message || 'Gagal menyimpan screenshot.', 'error');
  }
});

btnSaveScreenshotAs.addEventListener('click', async () => {
  if (!currentScreenshot?.dataUrl) return;
  try {
    const res = await api.saveScreenshotAs({
      dataUrl: currentScreenshot.dataUrl,
      filename: currentScreenshot.suggestedFilename
    });
    if (res && res.ok) {
      currentScreenshot.savedPath = res.filePath;
      screenshotSavedName.textContent = res.filename;
      screenshotSavedName.title = res.filePath;
      screenshotSavedRow.classList.remove('hidden');
      showToast(`Screenshot disimpan: ${res.filename}`, 'success');
    }
  } catch (err) {
    showToast(err.message || 'Gagal menyimpan screenshot.', 'error');
  }
});

btnCopyScreenshot.addEventListener('click', async () => {
  if (!currentScreenshot?.dataUrl) return;
  const res = await api.copyScreenshot(currentScreenshot.dataUrl);
  if (res && res.ok) {
    showToast('Screenshot disalin ke clipboard.', 'success');
  } else {
    showToast(res?.error || 'Gagal menyalin ke clipboard.', 'error');
  }
});

btnOpenSavedScreenshot.addEventListener('click', () => {
  if (currentScreenshot?.savedPath) {
    api.openFileInFolder(currentScreenshot.savedPath);
  } else {
    api.openDownloadsFolder();
  }
});

// ==========================================
// Popovers & Unified Keyboard Shortcut Handler
// ==========================================
const POPOVERS = [shieldPopover, vpnPopover, prismaPopover, settingsPopover, bookmarkPopover, screenshotPopover];

function closeAllPopovers(except = null) {
  POPOVERS.forEach((p) => {
    if (p && p !== except) p.classList.add('hidden');
  });
}

function togglePopover(target) {
  const willOpen = target.classList.contains('hidden');
  closeAllPopovers(willOpen ? target : null);
  target.classList.toggle('hidden', !willOpen);
}

document.addEventListener('click', (e) => {
  if (!shieldPopover.contains(e.target) && !shieldBtn.contains(e.target)) shieldPopover.classList.add('hidden');
  if (!vpnPopover.contains(e.target) && !vpnBtn.contains(e.target)) vpnPopover.classList.add('hidden');
  if (!prismaPopover.contains(e.target) && !prismaBtn.contains(e.target)) prismaPopover.classList.add('hidden');
  if (!settingsPopover.contains(e.target) && !btnSettings.contains(e.target)) settingsPopover.classList.add('hidden');
  if (!bookmarkPopover.contains(e.target) && !btnBookmark.contains(e.target)) bookmarkPopover.classList.add('hidden');
  if (!screenshotPopover.contains(e.target) && !btnScreenshot.contains(e.target)) screenshotPopover.classList.add('hidden');
  if (!omniboxWrap.contains(e.target)) hideOmniboxDropdown();
  if (!bookmarkFolderMenu.contains(e.target) && !bookmarkContextMenu.contains(e.target)) {
    closeBookmarkFloatingMenus();
  }
});

const MODAL_OVERLAYS = [profileModalOverlay, historyModalOverlay, bookmarkManagerOverlay, clearDataOverlay];

MODAL_OVERLAYS.forEach((overlay) => {
  if (overlay) {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) overlay.classList.add('hidden');
    });
  }
});

function handleModalFocusTrap(e) {
  if (e.key !== 'Tab') return;
  const openModal = MODAL_OVERLAYS.find((ov) => ov && !ov.classList.contains('hidden'));
  if (!openModal) return;
  const focusables = [...openModal.querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])')]
    .filter((el) => el.offsetParent !== null);
  if (focusables.length === 0) return;
  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  if (e.shiftKey && (document.activeElement === first || !openModal.contains(document.activeElement))) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && (document.activeElement === last || !openModal.contains(document.activeElement))) {
    e.preventDefault();
    first.focus();
  }
}

window.addEventListener('blur', () => {
  closeAllPopovers();
  closeBookmarkFloatingMenus();
  hideOmniboxDropdown();
});

function closeTransientOverlays() {
  closeAreaSnipOverlay();
  historyModalOverlay.classList.add('hidden');
  profileModalOverlay.classList.add('hidden');
  bookmarkManagerOverlay.classList.add('hidden');
  clearDataOverlay.classList.add('hidden');
  closeBookmarkFloatingMenus();
  hideOmniboxDropdown();
  closeFindBar();
  closeAllPopovers();
}

function handleShortcutAction(evt) {
  if (!evt || !evt.action) return;
  const activeTab = getActiveTab();

  switch (evt.action) {
    case 'screenshot-page':
      captureAndShowScreenshot('page');
      break;
    case 'screenshot-window':
      captureAndShowScreenshot('window');
      break;
    case 'new-tab':
      createTab(null, false);
      break;
    case 'new-incognito-tab':
      createTab(null, true);
      break;
    case 'close-tab':
      if (activeTabId) closeTab(activeTabId);
      break;
    case 'reopen-closed-tab':
      reopenClosedTab();
      break;
    case 'next-tab':
      switchTabRelative(1);
      break;
    case 'prev-tab':
      switchTabRelative(-1);
      break;
    case 'switch-tab-index':
      switchTabByNumber(Number(evt.payload));
      break;
    case 'focus-omnibox':
      urlInput.focus();
      urlInput.select();
      break;
    case 'reload':
      if (activeTab && activeTab.webview) activeTab.webview.reload();
      break;
    case 'hard-reload':
      if (activeTab && activeTab.webview) {
        if (typeof activeTab.webview.reloadIgnoringCache === 'function') {
          activeTab.webview.reloadIgnoringCache();
        } else {
          activeTab.webview.reload();
        }
      }
      break;
    case 'stop-loading':
      if (activeTab && activeTab.webview && activeTab.webview.isLoading()) {
        activeTab.webview.stop();
      }
      break;
    case 'go-back':
      if (activeTab && activeTab.webview && activeTab.webview.canGoBack()) {
        activeTab.webview.goBack();
      }
      break;
    case 'go-forward':
      if (activeTab && activeTab.webview && activeTab.webview.canGoForward()) {
        activeTab.webview.goForward();
      }
      break;
    case 'go-home':
      if (activeTab && activeTab.webview) {
        activeTab.webview.loadURL(getNewTabUrl());
      }
      break;
    case 'find-in-page':
      openFindBar();
      break;
    case 'find-next':
      if (findBar.classList.contains('hidden')) openFindBar();
      else triggerFind(true);
      break;
    case 'find-prev':
      if (findBar.classList.contains('hidden')) openFindBar();
      else triggerFind(false);
      break;
    case 'bookmark-page':
      triggerBookmarkCurrentPage();
      break;
    case 'toggle-bookmarks-bar':
      toggleBookmarksBarVisibility();
      break;
    case 'open-bookmark-manager':
      openBookmarkManager('bookmark_bar');
      break;
    case 'open-history':
      openHistoryModal();
      break;
    case 'open-downloads':
      closeAllPopovers(prismaPopover);
      prismaPopover.classList.remove('hidden');
      switchPrismaTab('active');
      hydratePrismaState();
      break;
    case 'clear-browsing-data':
      openClearDataModal('clear');
      break;
    case 'print-page':
      triggerPrintActivePage();
      break;
    case 'print-to-pdf':
      triggerSaveActivePagePdf();
      break;
    case 'save-page':
      triggerSaveActivePageHtml();
      break;
    case 'view-source':
      triggerViewActiveSource();
      break;
    case 'zoom-in':
      changeZoom(0.5);
      break;
    case 'zoom-out':
      changeZoom(-0.5);
      break;
    case 'zoom-reset':
      changeZoom(0);
      break;
    case 'toggle-fullscreen':
      api.toggleFullscreen();
      break;
    case 'toggle-devtools':
      btnDevTools.click();
      break;
    case 'toggle-kittdesk':
      setDrawerState(!isDrawerOpen);
      break;
    case 'escape':
      closeTransientOverlays();
      break;
    default:
      break;
  }
}

api.on('shortcut-action', handleShortcutAction);

// Keep modal Tab focus-trap locally (all browser shortcuts arrive via unified main shortcut-router)
document.addEventListener('keydown', (e) => {
  handleModalFocusTrap(e);
});

// ==========================================
// Initialization
// ==========================================
window.addEventListener('DOMContentLoaded', async () => {
  loadPrefs();

  const [activeProf, profSettings, appInfo] = await Promise.all([
    api.getActiveProfile(),
    api.getProfileSettings(),
    api.getAppInfo()
  ]);

  applyProfileToHeader(activeProf);

  // Migrate any legacy localStorage bookmarks once
  try {
    const legacyRaw = localStorage.getItem(BOOKMARKS_KEY);
    if (legacyRaw) {
      const legacyParsed = JSON.parse(legacyRaw);
      if (Array.isArray(legacyParsed) && legacyParsed.length > 0) {
        await api.migrateLegacyBookmarks(legacyParsed);
      }
      localStorage.removeItem(BOOKMARKS_KEY);
    }
  } catch {}

  await loadBookmarks();

  if (appInfo) {
    appVersion = appInfo.version || '';
    if (nexaBrandVersion) {
      nexaBrandVersion.textContent = appVersion ? `Kitt v${appVersion}` : 'Kitt';
    }
    if (appVersionFooter) {
      appVersionFooter.textContent = `NEXA Kitt Browser v${appInfo.version} • Chromium ${appInfo.chromeVersion}`;
    }
  }

  createTab();
  refreshShieldStats();
  refreshNetworkStatus();
  refreshPrivacyToggles();
  hydratePrismaState();
  setInterval(refreshShieldStats, 4000);

  if (profSettings && profSettings.showPickerOnStartup) {
    openProfileChooser();
  }
});
