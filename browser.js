/**
 * NEXA Kitt Browser - Core Client Controller
 * Manages Tabs, Omnibox, YouTube Ad-Skipper, Bookmarks, Multi-Profiles & Prisma Downloader
 */

const { ipcRenderer } = require('electron');

// DOM Elements
const winClose = document.getElementById('winClose');
const winMinimize = document.getElementById('winMinimize');
const winMaximize = document.getElementById('winMaximize');

const tabStrip = document.getElementById('tabStrip');
const newTabBtn = document.getElementById('newTabBtn');
const webviewsContainer = document.getElementById('webviewsContainer');

const btnBack = document.getElementById('btnBack');
const btnForward = document.getElementById('btnForward');
const btnReload = document.getElementById('btnReload');
const urlInput = document.getElementById('urlInput');

const btnSettings = document.getElementById('btnSettings');
const starIcon = document.getElementById('starIcon');
const btnBookmark = document.getElementById('btnBookmark');
const dynamicBookmarks = document.getElementById('dynamicBookmarks');
const bookmarksBar = document.getElementById('bookmarksBar');

const shieldBtn = document.getElementById('shieldBtn');
const shieldCountBadge = document.getElementById('shieldCountBadge');
const shieldPopover = document.getElementById('shieldPopover');
const shieldToggleInput = document.getElementById('shieldToggleInput');
const statAdsBlocked = document.getElementById('statAdsBlocked');
const statTrackersBlocked = document.getElementById('statTrackersBlocked');

const vpnBtn = document.getElementById('vpnBtn');
const vpnStatusDot = document.getElementById('vpnStatusDot');
const vpnFlag = document.getElementById('vpnFlag');
const vpnText = document.getElementById('vpnText');
const vpnPopover = document.getElementById('vpnPopover');
const vpnPopoverBadge = document.getElementById('vpnPopoverBadge');
const vpnToggleInput = document.getElementById('vpnToggleInput');
const vpnLocationsList = document.getElementById('vpnLocationsList');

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
const btnStartDirectDownload = document.getElementById('btnStartDirectDownload');
const prismaDirectUrlInput = document.getElementById('prismaDirectUrlInput');
const btnOpenDownloadsFolder = document.getElementById('btnOpenDownloadsFolder');

// Settings Elements
const settingsPopover = document.getElementById('settingsPopover');
const closeSettingsBtn = document.getElementById('closeSettingsBtn');
const btnSettingOpenDownloads = document.getElementById('btnSettingOpenDownloads');
const btnLoadCustomExt = document.getElementById('btnLoadCustomExt');
const searchEngineSelect = document.getElementById('searchEngineSelect');
const btnOpenProfilePicker = document.getElementById('btnOpenProfilePicker');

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
const btnClearAllHistory = document.getElementById('btnClearAllHistory');
const historySearchInput = document.getElementById('historySearchInput');
const historyListContainer = document.getElementById('historyListContainer');

// Incognito Splash Screen
const INCOGNITO_WELCOME_HTML = `data:text/html;charset=utf-8,<!DOCTYPE html><html><head><meta charset="utf-8"><title>Mode Penyamaran</title><style>*{box-sizing:border-box}body{background:#0F172A;color:#E2E8F0;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;padding:24px;}.box{background:rgba(30,41,59,0.92);border:1px solid rgba(168,85,247,0.45);border-radius:20px;padding:40px;max-width:560px;box-shadow:0 24px 48px rgba(0,0,0,0.6);text-align:center;}.icon{font-size:56px;margin-bottom:12px;}.title{font-size:24px;font-weight:700;color:#F8FAFC;margin-bottom:8px;}.desc{font-size:14px;color:#94A3B8;line-height:1.6;margin-bottom:24px;}.rules{text-align:left;background:rgba(15,23,42,0.7);border-radius:12px;padding:16px 20px;font-size:13px;color:#CBD5E1;border:1px solid rgba(255,255,255,0.08);}.rules ul{padding-left:20px;margin:8px 0 0 0;}.rules li{margin-bottom:8px;}.rules li:last-child{margin-bottom:0;}strong{color:#C084FC;}</style></head><body><div class="box"><div class="icon">🕶️</div><div class="title">Mode Penyamaran (Incognito)</div><div class="desc">Kini Anda dapat menjelajahi web secara rahasia. NEXA Kitt Browser tidak akan menyimpan informasi penjelajahan Anda untuk tab ini.</div><div class="rules"><strong>Tab ini TIDAK akan menyimpan:</strong><ul><li>Riwayat situs yang Anda kunjungi</li><li>Cookie dan data situs (dibersihkan otomatis)</li><li>Informasi yang dimasukkan dalam formulir</li></ul></div></div></body></html>`;

// State
let tabs = [];
let activeTabId = null;
let tabCounter = 0;
let isDrawerOpen = true;
let userBookmarks = [];

// 1. macOS Window Traffic Light Controls
winClose.addEventListener('click', () => ipcRenderer.send('window-close'));
winMinimize.addEventListener('click', () => ipcRenderer.send('window-minimize'));
winMaximize.addEventListener('click', () => ipcRenderer.send('window-maximize'));

// 2. Tab Management (Classic Chrome Style with Incognito support)
function createTab(initialUrl = 'https://www.google.com', isIncognito = false) {
  tabCounter++;
  const tabId = `tab-${tabCounter}`;

  if (isIncognito && (initialUrl === 'https://www.google.com' || !initialUrl)) {
    initialUrl = INCOGNITO_WELCOME_HTML;
  }

  // Create Webview
  const webview = document.createElement('webview');
  webview.id = `webview-${tabId}`;
  webview.className = 'tab-webview';
  if (isIncognito) {
    // In-memory isolated partition for Incognito (destroyed when tab closes)
    webview.setAttribute('partition', `incognito_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`);
  }
  webview.setAttribute('src', initialUrl);
  webview.setAttribute('autosize', 'on');
  webview.setAttribute('allowpopups', 'on');
  webviewsContainer.appendChild(webview);

  // Tab Item in Header (Classic Chrome Style)
  const tabElement = document.createElement('div');
  tabElement.className = 'browser-tab' + (isIncognito ? ' incognito-tab' : '');
  tabElement.id = `strip-${tabId}`;
  tabElement.innerHTML = `
    <span class="tab-favicon">${isIncognito ? '🕶️' : '🌐'}</span>
    <span class="tab-title">${isIncognito ? 'Tab Penyamaran' : 'Tab Baru'}</span>
    <span class="tab-close-btn" title="Tutup Tab">✕</span>
  `;

  // Click tab to activate
  tabElement.addEventListener('click', (e) => {
    if (e.target.classList.contains('tab-close-btn')) {
      closeTab(tabId);
    } else {
      switchTab(tabId);
    }
  });

  tabStrip.appendChild(tabElement);

  const tabData = {
    id: tabId,
    url: initialUrl,
    title: isIncognito ? 'Tab Penyamaran' : 'Tab Baru',
    isIncognito: isIncognito,
    favicon: isIncognito ? '🕶️' : null,
    webview: webview,
    element: tabElement
  };

  tabs.push(tabData);

  // Attach webview events
  attachWebviewEvents(tabData);

  switchTab(tabId);
  return tabData;
}

function switchTab(tabId) {
  tabs.forEach(t => {
    if (t.id === tabId) {
      t.element.classList.add('active');
      t.webview.classList.add('active');
      activeTabId = tabId;

      const currentUrl = t.webview.getURL ? t.webview.getURL() : t.url;
      if (currentUrl && currentUrl.startsWith('data:text/html')) {
        urlInput.value = '';
        urlInput.placeholder = 'Ketik alamat situs atau cari di Google...';
      } else {
        urlInput.value = currentUrl || '';
        urlInput.placeholder = 'Cari di Google atau ketik alamat situs...';
      }

      if (incognitoBadge) {
        incognitoBadge.style.display = t.isIncognito ? 'inline-flex' : 'none';
      }

      updateNavButtons(t.webview);
      updateBookmarkStar(urlInput.value);
    } else {
      t.element.classList.remove('active');
      t.webview.classList.remove('active');
    }
  });
}

function closeTab(tabId) {
  if (tabs.length === 1) {
    createTab('https://www.google.com');
  }

  const index = tabs.findIndex(t => t.id === tabId);
  if (index !== -1) {
    const tabToRemove = tabs[index];
    tabToRemove.element.remove();
    tabToRemove.webview.remove();
    tabs.splice(index, 1);

    if (activeTabId === tabId) {
      const nextTab = tabs[Math.max(0, index - 1)];
      if (nextTab) switchTab(nextTab.id);
    }
  }
}

// 3. YouTube Instant Ad Killer & Cosmetic AdBlocker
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
      const player = document.querySelector('.html5-video-player');
      const video = document.querySelector('video');
      const isAd = player && (player.classList.contains('ad-showing') || player.classList.contains('ad-interrupting') || document.querySelector('.ytp-ad-player-overlay'));

      if (isAd && video) {
        // Mute & 16x speed to skip in milliseconds
        video.muted = true;
        video.playbackRate = 16.0;
        if (!isNaN(video.duration) && video.duration > 0) {
          video.currentTime = video.duration;
        }
      }

      // Click any skip button immediately
      const skipButtons = document.querySelectorAll('.ytp-ad-skip-button, .ytp-ad-skip-button-modern, .ytp-skip-ad-button, .ytp-ad-skip-button-slot');
      skipButtons.forEach(btn => btn.click());

      // Close popup overlays
      const closeButtons = document.querySelectorAll('.ytp-ad-overlay-close-button');
      closeButtons.forEach(btn => btn.click());
    }

    // Run on interval and on DOM mutations
    setInterval(killAd, 200);
    const observer = new MutationObserver(killAd);
    observer.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  })();
`;

function attachWebviewEvents(tabData) {
  const wv = tabData.webview;

  wv.addEventListener('dom-ready', () => {
    try {
      wv.insertCSS(COSMETIC_ADBLOCK_CSS);
      wv.executeJavaScript(YOUTUBE_AD_KILLER_JS);
    } catch (e) {}
  });

  wv.addEventListener('did-start-loading', () => {
    if (activeTabId === tabData.id) {
      btnReload.innerHTML = `
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
          <line x1="18" y1="6" x2="6" y2="18"></line>
          <line x1="6" y1="6" x2="18" y2="18"></line>
        </svg>
      `;
    }
  });

  wv.addEventListener('did-stop-loading', () => {
    const currentUrl = wv.getURL();
    if (activeTabId === tabData.id) {
      btnReload.innerHTML = `
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
          <path d="M23 4v6h-6"></path>
          <path d="M1 20v-6h6"></path>
          <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path>
        </svg>
      `;
      if (currentUrl && currentUrl.startsWith('data:text/html')) {
        urlInput.value = '';
      } else {
        urlInput.value = currentUrl;
      }
      updateNavButtons(wv);
      updateBookmarkStar(urlInput.value);
    }
    refreshShieldStats();
    if (!tabData.isIncognito && currentUrl) {
      recordHistory(tabData.title, currentUrl, tabData.favicon);
    }
  });

  wv.addEventListener('page-title-updated', (e) => {
    tabData.title = e.title;
    const titleEl = tabData.element.querySelector('.tab-title');
    if (titleEl) titleEl.innerText = e.title;
    const currentUrl = wv.getURL ? wv.getURL() : tabData.url;
    if (!tabData.isIncognito && currentUrl) {
      recordHistory(e.title, currentUrl, tabData.favicon);
    }
  });

  wv.addEventListener('did-navigate', (e) => {
    tabData.url = e.url;
    if (activeTabId === tabData.id) {
      if (e.url && e.url.startsWith('data:text/html')) {
        urlInput.value = '';
      } else {
        urlInput.value = e.url;
      }
      updateNavButtons(wv);
      updateBookmarkStar(e.url);
    }
    if (!tabData.isIncognito && e.url) {
      recordHistory(tabData.title || e.url, e.url, tabData.favicon);
    }
  });

  wv.addEventListener('page-favicon-updated', (e) => {
    if (e.favicons && e.favicons.length > 0) {
      tabData.favicon = e.favicons[0];
      const favEl = tabData.element.querySelector('.tab-favicon');
      if (favEl && !tabData.isIncognito) {
        favEl.innerHTML = `<img src="${e.favicons[0]}" style="width:14px;height:14px;border-radius:2px;" onerror="this.innerText='🌐'">`;
      }
      const currentUrl = wv.getURL ? wv.getURL() : tabData.url;
      if (!tabData.isIncognito && currentUrl) {
        recordHistory(tabData.title, currentUrl, tabData.favicon);
      }
    }
  });
}

function updateNavButtons(wv) {
  try {
    btnBack.disabled = !wv.canGoBack();
    btnForward.disabled = !wv.canGoForward();
  } catch (e) {}
}

newTabBtn.addEventListener('click', () => createTab());

// Navigation Controls
btnBack.addEventListener('click', () => {
  const activeTab = tabs.find(t => t.id === activeTabId);
  if (activeTab && activeTab.webview.canGoBack()) activeTab.webview.goBack();
});

btnForward.addEventListener('click', () => {
  const activeTab = tabs.find(t => t.id === activeTabId);
  if (activeTab && activeTab.webview.canGoForward()) activeTab.webview.goForward();
});

btnReload.addEventListener('click', () => {
  const activeTab = tabs.find(t => t.id === activeTabId);
  if (activeTab) {
    if (activeTab.webview.isLoading()) {
      activeTab.webview.stop();
    } else {
      activeTab.webview.reload();
    }
  }
});

// Omnibox URL Navigation
urlInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    navigateTo(urlInput.value);
  }
});

function navigateTo(input) {
  if (!input) return;
  input = input.trim();
  if (!input) return;

  if (!input.startsWith('http://') && !input.startsWith('https://')) {
    if (input.includes('.') && !input.includes(' ')) {
      input = 'https://' + input;
    } else {
      const engine = searchEngineSelect ? searchEngineSelect.value : 'google';
      if (engine === 'duckduckgo') {
        input = `https://duckduckgo.com/?q=${encodeURIComponent(input)}`;
      } else if (engine === 'bing') {
        input = `https://www.bing.com/search?q=${encodeURIComponent(input)}`;
      } else {
        input = `https://www.google.com/search?q=${encodeURIComponent(input)}`;
      }
    }
  }

  const activeTab = tabs.find(t => t.id === activeTabId);
  if (activeTab && activeTab.webview) {
    activeTab.webview.loadURL(input);
  } else {
    createTab(input);
  }
}

// IPC Handlers from Context Menu
ipcRenderer.on('paste-and-go', (e, text) => {
  if (text) {
    urlInput.value = text;
    navigateTo(text);
  }
});

ipcRenderer.on('open-incognito-tab', (e, url) => {
  if (url) createTab(url, true);
});

// 4. Bookmarks System
function loadBookmarks() {
  const stored = localStorage.getItem('nexa_bookmarks');
  userBookmarks = stored ? JSON.parse(stored) : [];
  renderBookmarks();
}

function saveBookmarks() {
  localStorage.setItem('nexa_bookmarks', JSON.stringify(userBookmarks));
  renderBookmarks();
}

function renderBookmarks() {
  dynamicBookmarks.innerHTML = '';
  userBookmarks.forEach(bm => {
    const el = document.createElement('div');
    el.className = 'bookmark-item';
    el.innerHTML = `
      <span class="bm-icon">⭐</span>
      <span class="bm-title">${bm.title}</span>
    `;
    el.addEventListener('click', () => {
      const activeTab = tabs.find(t => t.id === activeTabId);
      if (activeTab) activeTab.webview.loadURL(bm.url);
    });
    dynamicBookmarks.appendChild(el);
  });
}

function updateBookmarkStar(currentUrl) {
  const isBookmarked = userBookmarks.some(bm => bm.url === currentUrl);
  if (isBookmarked) {
    starIcon.classList.add('star-active');
  } else {
    starIcon.classList.remove('star-active');
  }
}

btnBookmark.addEventListener('click', () => {
  const activeTab = tabs.find(t => t.id === activeTabId);
  if (!activeTab) return;
  const url = activeTab.webview.getURL ? activeTab.webview.getURL() : activeTab.url;
  const title = activeTab.title || 'Halaman Web';

  const index = userBookmarks.findIndex(bm => bm.url === url);
  if (index !== -1) {
    userBookmarks.splice(index, 1);
  } else {
    userBookmarks.push({ url, title });
  }
  saveBookmarks();
  updateBookmarkStar(url);
});

// Handle static bookmarks click
bookmarksBar.querySelectorAll('.bookmark-item:not(.dynamic)').forEach(item => {
  item.addEventListener('click', () => {
    const url = item.getAttribute('data-url');
    if (url) {
      const activeTab = tabs.find(t => t.id === activeTabId);
      if (activeTab) activeTab.webview.loadURL(url);
    }
  });
});

// 5. Kitt Shields (Anti-Iklan)
async function refreshShieldStats() {
  const stats = await ipcRenderer.invoke('get-adblock-stats');
  shieldCountBadge.innerText = stats.totalBlocked || 0;
  statAdsBlocked.innerText = stats.adsBlocked || 0;
  statTrackersBlocked.innerText = stats.trackersBlocked || 0;
  shieldToggleInput.checked = stats.enabled;
}

shieldBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  closeAllPopovers();
  shieldPopover.style.display = shieldPopover.style.display === 'block' ? 'none' : 'block';
  refreshShieldStats();
});

shieldToggleInput.addEventListener('change', async (e) => {
  await ipcRenderer.invoke('toggle-adblock', e.target.checked);
  refreshShieldStats();
});

// 6. Integrated VPN Manager
async function refreshVpnStatus() {
  const status = await ipcRenderer.invoke('get-vpn-status');
  if (status.connected) {
    vpnBtn.classList.add('active');
    vpnText.innerText = status.currentProfile.id.toUpperCase() + ' On';
    vpnFlag.innerText = status.currentProfile.flag;
    vpnPopoverBadge.innerText = 'Aktif (' + status.currentProfile.latency + ')';
    vpnPopoverBadge.className = 'popover-badge green';
    vpnToggleInput.checked = true;
  } else {
    vpnBtn.classList.remove('active');
    vpnText.innerText = 'VPN Off';
    vpnPopoverBadge.innerText = 'Terputus';
    vpnPopoverBadge.className = 'popover-badge';
    vpnToggleInput.checked = false;
  }
}

vpnBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  closeAllPopovers();
  vpnPopover.style.display = vpnPopover.style.display === 'block' ? 'none' : 'block';
  refreshVpnStatus();
});

vpnToggleInput.addEventListener('change', async (e) => {
  await ipcRenderer.invoke('toggle-vpn', e.target.checked);
  refreshVpnStatus();
});

vpnLocationsList.querySelectorAll('.vpn-location-item').forEach(item => {
  item.addEventListener('click', async () => {
    vpnLocationsList.querySelectorAll('.vpn-location-item').forEach(i => i.classList.remove('active'));
    item.classList.add('active');
    const profileKey = item.getAttribute('data-profile');
    await ipcRenderer.invoke('set-vpn-profile', profileKey);
    refreshVpnStatus();
  });
});

// 7. Prisma Downloader
let downloadsMap = new Map();

function updatePrismaBadge() {
  const activeCount = downloadsMap.size;
  prismaBadge.innerText = activeCount;
  if (activeCount > 0) {
    prismaEmptyState.style.display = 'none';
  } else {
    prismaEmptyState.style.display = 'flex';
  }
}

function renderDownloadItem(item) {
  let el = document.getElementById(`dl-item-${item.id}`);
  if (!el) {
    el = document.createElement('div');
    el.id = `dl-item-${item.id}`;
    el.className = 'prisma-download-item';
    el.style.cursor = 'pointer';
    el.title = 'Klik untuk membuka berkas / folder unduhan';
    el.addEventListener('click', () => {
      ipcRenderer.invoke('open-file-in-folder', item.savePath);
    });
    prismaDownloadsList.prepend(el);
  }

  el.innerHTML = `
    <div class="dl-header">
      <span class="dl-filename" title="${item.filename}">${item.filename}</span>
      <span class="dl-speed-badge" style="${item.status === 'canceled' ? 'background: #EF4444; color: white;' : ''}">${item.status === 'completed' ? 'Selesai 📂' : (item.status === 'canceled' ? 'Gagal' : (item.speed || 'Mempacu...'))}</span>
    </div>
    <div class="dl-progress-bar-container">
      <div class="dl-progress-bar-fill" style="width: ${item.percent}%; ${item.status === 'canceled' ? 'background: #EF4444;' : ''}"></div>
    </div>
    <div class="dl-meta">
      <span>${item.percent}% • ${item.connections || 32} koneksi paralel</span>
      <span>${item.status === 'completed' ? 'Tersimpan (Klik untuk Buka)' : (item.status === 'canceled' ? 'Gagal diunduh' : 'Sedang Mengunduh')}</span>
    </div>
  `;
}

ipcRenderer.on('prisma-download-started', (e, item) => {
  downloadsMap.set(item.id, item);
  updatePrismaBadge();
  renderDownloadItem(item);
});

ipcRenderer.on('prisma-download-progress', (e, item) => {
  downloadsMap.set(item.id, item);
  renderDownloadItem(item);
});

ipcRenderer.on('prisma-download-done', (e, item) => {
  downloadsMap.set(item.id, item);
  renderDownloadItem(item);
  setTimeout(() => {
    downloadsMap.delete(item.id);
    updatePrismaBadge();
  }, 10000);
});

const btnAutoPasteCurrentTab = document.getElementById('btnAutoPasteCurrentTab');

function getCurrentActiveUrl() {
  const activeTab = tabs.find(t => t.id === activeTabId);
  if (!activeTab || !activeTab.webview) return '';
  try {
    return activeTab.webview.getURL ? activeTab.webview.getURL() : (activeTab.url || '');
  } catch (err) {
    return activeTab.url || '';
  }
}

prismaBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  closeAllPopovers();
  const willShow = prismaPopover.style.display !== 'block';
  prismaPopover.style.display = willShow ? 'block' : 'none';
  if (willShow) {
    const curUrl = getCurrentActiveUrl();
    if (curUrl && (curUrl.includes('youtube.com') || curUrl.includes('youtu.be') || curUrl.includes('tiktok.com') || curUrl.includes('instagram.com'))) {
      prismaMediaUrlInput.value = curUrl;
      switchPrismaTab('grabber');
    }
  }
});

function switchPrismaTab(tabName) {
  [tabPrismaActive, tabPrismaGrabber, tabPrismaAdd].forEach(b => b.classList.remove('active'));
  [panelPrismaActive, panelPrismaGrabber, panelPrismaAdd].forEach(p => p.style.display = 'none');

  if (tabName === 'active') {
    tabPrismaActive.classList.add('active');
    panelPrismaActive.style.display = 'block';
  } else if (tabName === 'grabber') {
    tabPrismaGrabber.classList.add('active');
    panelPrismaGrabber.style.display = 'block';
    const curUrl = getCurrentActiveUrl();
    if (!prismaMediaUrlInput.value.trim() && curUrl && (curUrl.includes('youtube.com') || curUrl.includes('youtu.be') || curUrl.includes('tiktok.com') || curUrl.includes('instagram.com'))) {
      prismaMediaUrlInput.value = curUrl;
    }
  } else if (tabName === 'add') {
    tabPrismaAdd.classList.add('active');
    panelPrismaAdd.style.display = 'block';
  }
}

tabPrismaActive.addEventListener('click', () => switchPrismaTab('active'));
tabPrismaGrabber.addEventListener('click', () => switchPrismaTab('grabber'));
tabPrismaAdd.addEventListener('click', () => switchPrismaTab('add'));

if (btnAutoPasteCurrentTab) {
  btnAutoPasteCurrentTab.addEventListener('click', () => {
    const curUrl = getCurrentActiveUrl();
    if (curUrl && !curUrl.startsWith('data:') && !curUrl.startsWith('about:')) {
      prismaMediaUrlInput.value = curUrl;
    } else {
      alert('Tidak ada URL video aktif di tab saat ini.');
    }
  });
}

prismaAutoCaptureToggle.addEventListener('change', async (e) => {
  await ipcRenderer.invoke('toggle-prisma-autocapture', e.target.checked);
});

// Buka Folder Unduhan Button
btnOpenDownloadsFolder.addEventListener('click', () => {
  ipcRenderer.invoke('open-downloads-folder');
});

// Media Grabber button (Real yt-dlp Acceleration Engine)
btnGrabMedia.addEventListener('click', async () => {
  let url = prismaMediaUrlInput.value.trim();
  if (!url) {
    const curUrl = getCurrentActiveUrl();
    if (curUrl && (curUrl.includes('youtube.com') || curUrl.includes('youtu.be') || curUrl.includes('tiktok.com') || curUrl.includes('instagram.com'))) {
      url = curUrl;
      prismaMediaUrlInput.value = url;
    }
  }

  if (!url) {
    alert('Silakan masukkan atau tempel URL video YouTube/TikTok/IG terlebih dahulu!');
    return;
  }

  const selectedRadio = document.querySelector('input[name="mediaFormat"]:checked');
  const format = selectedRadio ? selectedRadio.value : 'bestvideo';

  switchPrismaTab('active');
  await ipcRenderer.invoke('start-media-download', { url, format });
  prismaMediaUrlInput.value = '';
});

btnStartDirectDownload.addEventListener('click', () => {
  const url = prismaDirectUrlInput.value.trim();
  if (!url) return;
  const activeTab = tabs.find(t => t.id === activeTabId);
  if (activeTab) activeTab.webview.loadURL(url);
  switchPrismaTab('active');
  prismaDirectUrlInput.value = '';
});

// 8. Settings & Extensions Popover
btnSettings.addEventListener('click', (e) => {
  e.stopPropagation();
  closeAllPopovers();
  settingsPopover.style.display = settingsPopover.style.display === 'block' ? 'none' : 'block';
});

closeSettingsBtn.addEventListener('click', () => {
  settingsPopover.style.display = 'none';
});

btnSettingOpenDownloads.addEventListener('click', () => {
  ipcRenderer.invoke('open-downloads-folder');
});

btnLoadCustomExt.addEventListener('click', async () => {
  const res = await ipcRenderer.invoke('load-custom-extension');
  if (res.success) {
    alert('Ekstensi berhasil dimuat ke dalam NEXA Kitt Browser!');
  } else if (res.error) {
    alert('Gagal memuat ekstensi: ' + res.error);
  }
});

btnOpenProfilePicker.addEventListener('click', () => {
  settingsPopover.style.display = 'none';
  openProfileChooser();
});

// 9. Profile Chooser & Chrome Import
async function openProfileChooser() {
  profileModalOverlay.style.display = 'flex';
  profileCardsGrid.innerHTML = '<div style="color:#94A3B8;padding:20px;grid-column:1/-1;text-align:center;">Memuat profil dari Google Chrome...</div>';

  const profiles = await ipcRenderer.invoke('get-chrome-profiles');
  profileCardsGrid.innerHTML = '';

  if (profiles.length === 0) {
    profileCardsGrid.innerHTML = '<div style="color:#94A3B8;padding:20px;grid-column:1/-1;text-align:center;">Tidak ada profil Chrome ditemukan. Menggunakan profil Standar.</div>';
    return;
  }

  profiles.forEach(p => {
    const card = document.createElement('div');
    card.className = 'profile-card';
    card.innerHTML = `
      <span class="profile-import-tag">Chrome</span>
      ${p.avatarUrl 
        ? `<img src="${p.avatarUrl}" class="profile-card-avatar" alt="${p.name}">` 
        : `<div class="profile-card-initial">${p.initial}</div>`
      }
      <strong class="profile-card-name" title="${p.name}">${p.name}</strong>
      <span class="profile-card-sub">${p.gaiaName || 'Profil Pengguna'}</span>
    `;

    card.addEventListener('click', async () => {
      await selectProfile(p);
      profileModalOverlay.style.display = 'none';
    });

    profileCardsGrid.appendChild(card);
  });
}

async function selectProfile(p) {
  await ipcRenderer.invoke('set-active-profile', p.id);
  activeProfileName.innerText = p.name;
  if (p.avatarUrl) {
    activeProfileAvatar.src = p.avatarUrl;
  }

  // Load Bookmarks from this Chrome profile
  const chromeBookmarks = await ipcRenderer.invoke('get-chrome-bookmarks', p.id);
  if (chromeBookmarks && chromeBookmarks.length > 0) {
    chromeBookmarks.forEach(bm => {
      if (!userBookmarks.some(b => b.url === bm.url)) {
        userBookmarks.push({ url: bm.url, title: bm.name });
      }
    });
    saveBookmarks();
  }
}

profilePickerBtn.addEventListener('click', openProfileChooser);
closeProfileModalBtn.addEventListener('click', () => {
  profileModalOverlay.style.display = 'none';
});

btnGuestMode.addEventListener('click', () => {
  activeProfileName.innerText = 'Mode Tamu';
  activeProfileAvatar.src = 'assets/nexa_logo.png';
  profileModalOverlay.style.display = 'none';
  createTab('https://www.google.com');
});

if (btnIncognitoMode) {
  btnIncognitoMode.addEventListener('click', () => {
    profileModalOverlay.style.display = 'none';
    createTab('https://www.google.com', true);
  });
}

if (btnOpenIncognitoTab) {
  btnOpenIncognitoTab.addEventListener('click', () => {
    settingsPopover.style.display = 'none';
    createTab('https://www.google.com', true);
  });
}

// ==========================================
// 10. Browsing History Engine
// ==========================================
function recordHistory(title, url, favicon) {
  if (!url || url.startsWith('data:') || url.startsWith('about:') || url.startsWith('chrome:')) return;
  try {
    let history = JSON.parse(localStorage.getItem('nexa_browser_history_v1') || '[]');
    
    // Check if the most recent entry has the exact same URL within 5 minutes
    const recentIndex = history.findIndex((h, idx) => idx < 10 && h.url === url);
    if (recentIndex !== -1) {
      history[recentIndex].timestamp = Date.now();
      if (title && title !== url) history[recentIndex].title = title;
      if (favicon) history[recentIndex].favicon = favicon;
      const item = history.splice(recentIndex, 1)[0];
      history.unshift(item);
    } else {
      history.unshift({
        id: 'hist_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
        title: title || url,
        url: url,
        favicon: favicon || null,
        timestamp: Date.now()
      });
      if (history.length > 500) history = history.slice(0, 500);
    }

    localStorage.setItem('nexa_browser_history_v1', JSON.stringify(history));
  } catch (err) {
    console.warn('[History] Error recording history:', err);
  }
}

function getHistory() {
  try {
    return JSON.parse(localStorage.getItem('nexa_browser_history_v1') || '[]');
  } catch (err) {
    return [];
  }
}

function deleteHistoryItem(id) {
  try {
    let history = getHistory();
    history = history.filter(h => h.id !== id);
    localStorage.setItem('nexa_browser_history_v1', JSON.stringify(history));
    renderHistoryList(historySearchInput ? historySearchInput.value.trim() : '');
  } catch (err) {
    console.warn('[History] Error deleting item:', err);
  }
}

function clearAllHistory() {
  if (confirm('Apakah Anda yakin ingin menghapus SEMUA riwayat penjelajahan?')) {
    localStorage.removeItem('nexa_browser_history_v1');
    renderHistoryList();
  }
}

function formatHistoryTime(timestamp) {
  const d = new Date(timestamp);
  const now = new Date();
  const isToday = d.toDateString() === now.toDateString();
  const timeStr = d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  
  if (isToday) {
    return `Hari Ini, ${timeStr}`;
  }
  const dateStr = d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
  return `${dateStr}, ${timeStr}`;
}

function renderHistoryList(filterQuery = '') {
  if (!historyListContainer) return;
  const history = getHistory();
  historyListContainer.innerHTML = '';

  const q = filterQuery.toLowerCase();
  const filtered = filterQuery 
    ? history.filter(h => (h.title && h.title.toLowerCase().includes(q)) || (h.url && h.url.toLowerCase().includes(q)))
    : history;

  if (filtered.length === 0) {
    historyListContainer.innerHTML = `
      <div class="history-empty-state">
        <span>🕒</span>
        <strong style="color:#F1F5F9;font-size:14px;margin-bottom:4px;">${filterQuery ? 'Tidak ada hasil yang cocok' : 'Belum ada riwayat'}</strong>
        <p style="margin:0;font-size:12px;color:var(--mac-text-muted);">${filterQuery ? 'Coba gunakan kata kunci pencarian lain' : 'Halaman yang Anda jelajahi akan muncul di sini'}</p>
      </div>
    `;
    return;
  }

  filtered.forEach(item => {
    const el = document.createElement('div');
    el.className = 'history-item';
    el.innerHTML = `
      <div class="history-item-left">
        <div class="history-favicon">
          ${item.favicon 
            ? `<img src="${item.favicon}" style="width:16px;height:16px;border-radius:2px;" onerror="this.outerHTML='🌐'">`
            : '🌐'
          }
        </div>
        <div class="history-info">
          <span class="history-title" title="${item.title}">${item.title || item.url}</span>
          <span class="history-url" title="${item.url}">${item.url}</span>
        </div>
      </div>
      <div class="history-item-right">
        <span class="history-time">${formatHistoryTime(item.timestamp)}</span>
        <button class="history-delete-btn" title="Hapus dari riwayat">✕</button>
      </div>
    `;

    el.querySelector('.history-item-left').addEventListener('click', () => {
      historyModalOverlay.style.display = 'none';
      const activeTab = tabs.find(t => t.id === activeTabId);
      if (activeTab && activeTab.webview) {
        activeTab.webview.loadURL(item.url);
      } else {
        createTab(item.url);
      }
    });

    el.querySelector('.history-delete-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      deleteHistoryItem(item.id);
    });

    historyListContainer.appendChild(el);
  });
}

function openHistoryModal() {
  closeAllPopovers();
  if (profileModalOverlay) profileModalOverlay.style.display = 'none';
  if (historyModalOverlay) {
    historyModalOverlay.style.display = 'flex';
    if (historySearchInput) historySearchInput.value = '';
    renderHistoryList();
    setTimeout(() => { if (historySearchInput) historySearchInput.focus(); }, 60);
  }
}

if (closeHistoryModalBtn) {
  closeHistoryModalBtn.addEventListener('click', () => {
    historyModalOverlay.style.display = 'none';
  });
}

if (btnClearAllHistory) {
  btnClearAllHistory.addEventListener('click', clearAllHistory);
}

if (historySearchInput) {
  historySearchInput.addEventListener('input', (e) => {
    renderHistoryList(e.target.value.trim());
  });
}

if (btnHistory) {
  btnHistory.addEventListener('click', openHistoryModal);
}

if (btnOpenHistoryFromSettings) {
  btnOpenHistoryFromSettings.addEventListener('click', () => {
    settingsPopover.style.display = 'none';
    openHistoryModal();
  });
}

// 11. KittDesk Drawer Toggle & APK Download
function toggleKittDeskDrawer() {
  isDrawerOpen = !isDrawerOpen;
  if (isDrawerOpen) {
    kittDeskDrawer.classList.remove('closed');
    kittDeskToggleBtn.classList.add('active-glow');
  } else {
    kittDeskDrawer.classList.add('closed');
    kittDeskToggleBtn.classList.remove('active-glow');
  }
}

kittDeskToggleBtn.addEventListener('click', toggleKittDeskDrawer);
closeDrawerBtn.addEventListener('click', toggleKittDeskDrawer);

btnDownloadApkDirect.addEventListener('click', async () => {
  const info = await ipcRenderer.invoke('get-kittdesk-apk-info');
  if (info.exists) {
    await ipcRenderer.invoke('open-file-in-folder', info.path);
    alert('File KittDesk.apk telah dibuka di folder penyimpanan lokal Anda!');
  } else {
    alert('File KittDesk.apk belum ditemukan di direktori.');
  }
});

// Context Menu IPC Handlers
ipcRenderer.on('open-new-tab', (e, url) => {
  if (url) createTab(url);
});

ipcRenderer.on('prisma-start-download', (e, url) => {
  if (url) {
    if (url.includes('youtube.com') || url.includes('youtu.be') || url.includes('tiktok.com') || url.includes('instagram.com')) {
      prismaMediaUrlInput.value = url;
      switchPrismaTab('grabber');
    } else {
      prismaDirectUrlInput.value = url;
      switchPrismaTab('add');
    }
    prismaPopover.style.display = 'block';
  }
});

// Popover helpers
function closeAllPopovers() {
  shieldPopover.style.display = 'none';
  vpnPopover.style.display = 'none';
  prismaPopover.style.display = 'none';
  settingsPopover.style.display = 'none';
}

document.addEventListener('click', (e) => {
  if (!shieldPopover.contains(e.target) && e.target !== shieldBtn) shieldPopover.style.display = 'none';
  if (!vpnPopover.contains(e.target) && e.target !== vpnBtn) vpnPopover.style.display = 'none';
  if (!prismaPopover.contains(e.target) && e.target !== prismaBtn) prismaPopover.style.display = 'none';
  if (!settingsPopover.contains(e.target) && e.target !== btnSettings) settingsPopover.style.display = 'none';
});

// Comprehensive Keyboard Shortcuts:
// - Ctrl + Shift + N -> Incognito Tab
// - Ctrl + H -> History
// - Ctrl + T -> New Tab
// - Ctrl + W -> Close Tab
// - Ctrl + R / F5 -> Reload Tab
// - Ctrl + L -> Omnibox Focus
// - Alt + K -> KittDesk Drawer
document.addEventListener('keydown', (e) => {
  const isCmdOrCtrl = e.ctrlKey || e.metaKey;

  // Ctrl + Shift + N -> Incognito Tab
  if (isCmdOrCtrl && e.shiftKey && e.key.toLowerCase() === 'n') {
    e.preventDefault();
    createTab('https://www.google.com', true);
    return;
  }

  // Ctrl + H -> Browsing History
  if (isCmdOrCtrl && !e.shiftKey && e.key.toLowerCase() === 'h') {
    e.preventDefault();
    openHistoryModal();
    return;
  }

  // Ctrl + T -> New Standard Tab
  if (isCmdOrCtrl && !e.shiftKey && e.key.toLowerCase() === 't') {
    e.preventDefault();
    createTab();
    return;
  }

  // Ctrl + W -> Close Current Tab
  if (isCmdOrCtrl && !e.shiftKey && e.key.toLowerCase() === 'w') {
    e.preventDefault();
    if (activeTabId) closeTab(activeTabId);
    return;
  }

  // Ctrl + R or F5 -> Reload Tab
  if ((isCmdOrCtrl && e.key.toLowerCase() === 'r') || e.key === 'F5') {
    e.preventDefault();
    const activeTab = tabs.find(t => t.id === activeTabId);
    if (activeTab && activeTab.webview) activeTab.webview.reload();
    return;
  }

  // Ctrl + L -> Select & Focus Address Bar
  if (isCmdOrCtrl && e.key.toLowerCase() === 'l') {
    e.preventDefault();
    urlInput.focus();
    urlInput.select();
    return;
  }

  // Alt + K -> KittDesk Drawer Toggle
  if (e.altKey && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    toggleKittDeskDrawer();
    return;
  }

  // Escape -> Close Modals & Popovers
  if (e.key === 'Escape') {
    if (historyModalOverlay && historyModalOverlay.style.display === 'flex') historyModalOverlay.style.display = 'none';
    if (profileModalOverlay && profileModalOverlay.style.display === 'flex') profileModalOverlay.style.display = 'none';
    closeAllPopovers();
  }
});

// App Initialization
window.addEventListener('DOMContentLoaded', async () => {
  loadBookmarks();
  createTab('https://www.google.com');
  refreshShieldStats();
  refreshVpnStatus();
  setInterval(refreshShieldStats, 3000);

  // Initialize active profile
  const activeProf = await ipcRenderer.invoke('get-active-profile');
  if (activeProf) {
    activeProfileName.innerText = activeProf.name;
    if (activeProf.avatarUrl) activeProfileAvatar.src = activeProf.avatarUrl;
  }
});
