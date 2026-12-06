/**
 * NEXA Kitt Shields - Ghostery & EasyList AdBlocker + Tracking Parameter Stripper
 */

const { ElectronBlocker } = require('@ghostery/adblocker-electron');
const path = require('path');
const fs = require('fs');

let blockerInstance = null;
let engineLoaded = false;
let isAdBlockEnabled = true;
let isCosmeticEnabled = true;

const blockedStats = {
  adsBlocked: 0,
  trackersBlocked: 0,
  totalBlocked: 0
};

const attachedSessions = new Set();
let primarySession = null;

// Fallback domain regex list when offline on first boot before Ghostery cache exists
const AD_PATTERNS = [
  /doubleclick\.net/i, /googleadservices\.com/i, /googlesyndication\.com/i,
  /pagead2\.googlesyndication\.com/i, /adservice\.google\./i, /google-analytics\.com/i,
  /facebook\.com\/tr\//i, /fbevents\.js/i, /adnxs\.com/i, /advertising\.com/i,
  /criteo\.com/i, /outbrain\.com/i, /taboola\.com/i, /popads\.net/i, /propellerads\.com/i,
  /adroll\.com/i, /smartadserver\.com/i, /media\.net/i, /mgid\.com/i, /adsterra\.com/i,
  /hotjar\.com/i, /clarity\.ms/i, /innity\./i, /geniee\./i, /adman\./i,
  /youtube\.com\/api\/stats\/ads/i, /youtube\.com\/pagead\//i, /googlevideo\.com\/.*adformat/i
];

const TRACKING_PARAMS = [
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'utm_id',
  'fbclid', 'gclid', 'gclsrc', 'dclid', 'msclkid', 'twclid', 'mc_cid', 'mc_eid',
  'igshid', 'si'
];

const AUTH_BYPASS_HOSTS = [
  'accounts.google.com',
  'accounts.youtube.com',
  'myaccount.google.com',
  'gds.google.com',
  'ogs.google.com',
  'challenges.cloudflare.com',
  'login.microsoftonline.com',
  'login.live.com',
  'appleid.apple.com',
  'idmsa.apple.com'
];

function isAuthBypassUrl(rawUrl, referrerUrl = '') {
  const candidates = [rawUrl, referrerUrl].filter(Boolean);
  for (const candidate of candidates) {
    try {
      const parsed = new URL(candidate);
      const host = parsed.hostname.toLowerCase();
      if (AUTH_BYPASS_HOSTS.some((h) => host === h || host.endsWith(`.${h}`))) {
        return true;
      }
      if (host === 'www.google.com' && parsed.pathname.startsWith('/recaptcha')) {
        return true;
      }
    } catch {
      // ignore non-standard URLs
    }
  }
  return false;
}

/**
 * Remove known tracking query parameters from an HTTP(S) URL.
 * Returns the cleaned URL string if modified, or null if unchanged/invalid.
 */
function stripTrackingParams(rawUrl) {
  if (!rawUrl || (!rawUrl.startsWith('http://') && !rawUrl.startsWith('https://'))) {
    return null;
  }
  if (isAuthBypassUrl(rawUrl)) {
    return null;
  }
  try {
    const parsedUrl = new URL(rawUrl);
    let modified = false;
    for (const param of TRACKING_PARAMS) {
      if (parsedUrl.searchParams.has(param)) {
        parsedUrl.searchParams.delete(param);
        modified = true;
      }
    }
    return modified ? parsedUrl.toString() : null;
  } catch {
    return null;
  }
}

function matchesFallbackAdPattern(rawUrl) {
  if (!rawUrl) return false;
  return AD_PATTERNS.some((regex) => regex.test(rawUrl));
}

function createUnifiedBeforeRequestHandler() {
  return (details, callback) => {
    if (!isAdBlockEnabled) {
      return callback({ cancel: false });
    }

    const url = details.url || '';
    const referrer = details.referrer || '';

    // Never block or strip query params on authentication & challenge flows
    if (isAuthBypassUrl(url, referrer)) {
      return callback({ cancel: false });
    }

    // 1. Strip tracking query params on top-level/sub-frame GET navigation
    if (
      (details.resourceType === 'mainFrame' || details.resourceType === 'subFrame') &&
      (!details.method || details.method.toUpperCase() === 'GET')
    ) {
      const cleaned = stripTrackingParams(url);
      if (cleaned && cleaned !== url) {
        blockedStats.trackersBlocked++;
        blockedStats.totalBlocked++;
        return callback({ redirectURL: cleaned });
      }
    }

    // 2. Delegate to Ghostery ElectronBlocker when loaded (handles ads, trackers, redirects)
    if (blockerInstance && engineLoaded) {
      return blockerInstance.onBeforeRequest(details, callback);
    }

    // 3. Fallback regex blocker if Ghostery failed to initialize offline
    if (details.resourceType !== 'mainFrame' && matchesFallbackAdPattern(url)) {
      blockedStats.adsBlocked++;
      blockedStats.totalBlocked++;
      return callback({ cancel: true });
    }

    return callback({ cancel: false });
  };
}

function attachSessionHooks(targetSession) {
  if (!targetSession || attachedSessions.has(targetSession)) return;
  attachedSessions.add(targetSession);

  // Register Ghostery cosmetic + CSP hooks on primary session (ipcMain handlers are global)
  if (blockerInstance && engineLoaded) {
    if (!primarySession) {
      primarySession = targetSession;
      try {
        blockerInstance.enableBlockingInSession(targetSession);
      } catch (err) {
        console.warn('[NEXA Shields] enableBlockingInSession warning:', err.message);
      }
    } else if (blockerInstance.onHeadersReceived) {
      targetSession.webRequest.onHeadersReceived(
        { urls: ['<all_urls>'] },
        (details, callback) => {
          if (!isAdBlockEnabled) return callback({});
          return blockerInstance.onHeadersReceived(details, callback);
        }
      );
    }
  }

  // Register our unified onBeforeRequest AFTER enableBlockingInSession so Ghostery is NOT overwritten
  targetSession.webRequest.onBeforeRequest(
    { urls: ['<all_urls>'] },
    createUnifiedBeforeRequestHandler()
  );
}

async function initAdBlocker(targetSession, cacheDir = null) {
  const fetchImpl = globalThis.fetch;
  const caching = cacheDir
    ? {
        path: path.join(cacheDir, 'ghostery-adblocker-engine.bin'),
        read: (filePath) => fs.promises.readFile(filePath),
        write: (filePath, buffer) =>
          fs.promises.mkdir(path.dirname(filePath), { recursive: true }).then(() =>
            fs.promises.writeFile(filePath, buffer)
          )
      }
    : undefined;

  try {
    blockerInstance = await ElectronBlocker.fromPrebuiltAdsAndTracking(fetchImpl, caching);
    engineLoaded = true;

    blockerInstance.on('request-blocked', () => {
      blockedStats.adsBlocked++;
      blockedStats.totalBlocked++;
    });

    blockerInstance.on('request-redirected', () => {
      blockedStats.trackersBlocked++;
      blockedStats.totalBlocked++;
    });

    console.log('[NEXA Shields] Ghostery AdBlocker active (cached:', Boolean(cacheDir), ').');
  } catch (err) {
    engineLoaded = false;
    console.warn('[NEXA Shields] Ghostery unavailable, using fallback rule blocker:', err.message);
  }

  if (targetSession) {
    attachSessionHooks(targetSession);
  }
}

function getAdBlockStats() {
  return {
    enabled: isAdBlockEnabled,
    cosmeticEnabled: isCosmeticEnabled,
    engineLoaded,
    ...blockedStats
  };
}

function toggleAdBlock(enabled) {
  isAdBlockEnabled = typeof enabled === 'boolean' ? enabled : !isAdBlockEnabled;
  return getAdBlockStats();
}

function setCosmeticHiding(enabled) {
  isCosmeticEnabled = typeof enabled === 'boolean' ? enabled : !isCosmeticEnabled;
  return getAdBlockStats();
}

function resetStatsForTest() {
  blockedStats.adsBlocked = 0;
  blockedStats.trackersBlocked = 0;
  blockedStats.totalBlocked = 0;
  isAdBlockEnabled = true;
}

module.exports = {
  initAdBlocker,
  attachSessionHooks,
  getAdBlockStats,
  toggleAdBlock,
  setCosmeticHiding,
  isAuthBypassUrl,
  stripTrackingParams,
  matchesFallbackAdPattern,
  resetStatsForTest
};
