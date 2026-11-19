/**
 * NEXA Kitt Shields - Ghostery & EasyList Industrial Grade AdBlocker
 */

const { ElectronBlocker } = require('@ghostery/adblocker-electron');
const fetchFn = globalThis.fetch;
const path = require('path');
const fs = require('fs');

let blockerInstance = null;
let isAdBlockEnabled = true;
let blockedStats = {
  adsBlocked: 0,
  trackersBlocked: 0,
  totalBlocked: 0
};

// Fallback high-speed domain regex list for immediate blocking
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
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content',
  'fbclid', 'gclid', 'gclsrc', 'dclid', 'msclkid', 'twclid', 'mc_cid', 'mc_eid'
];

async function initAdBlocker(targetSession) {
  try {
    // 1. Initialize Ghostery Industrial Blocker (Includes EasyList, EasyPrivacy, and Cosmetic Filters)
    blockerInstance = await ElectronBlocker.fromPrebuiltAdsAndTracking(fetch);
    blockerInstance.enableBlockingInSession(targetSession);

    blockerInstance.on('request-blocked', () => {
      blockedStats.adsBlocked++;
      blockedStats.totalBlocked++;
    });

    blockerInstance.on('request-redirected', () => {
      blockedStats.trackersBlocked++;
      blockedStats.totalBlocked++;
    });

    console.log('[NEXA Shields] Ghostery Industrial Blocker active with millions of filter rules.');
  } catch (err) {
    console.warn('[NEXA Shields] Initializing native rule-based fallback blocker:', err.message);
  }

  // 2. Extra Layer: Tracking Parameter Stripper & Native Fallback Interceptor
  targetSession.webRequest.onBeforeRequest({ urls: ['<all_urls>'] }, (details, callback) => {
    if (!isAdBlockEnabled) {
      return callback({ cancel: false });
    }

    const url = details.url;

    // Fast domain check
    const matchesAd = AD_PATTERNS.some(regex => regex.test(url));
    if (matchesAd) {
      blockedStats.adsBlocked++;
      blockedStats.totalBlocked++;
      return callback({ cancel: true });
    }

    // Strip tracking parameters
    try {
      const parsedUrl = new URL(url);
      let modified = false;
      for (const param of TRACKING_PARAMS) {
        if (parsedUrl.searchParams.has(param)) {
          parsedUrl.searchParams.delete(param);
          modified = true;
        }
      }
      if (modified) {
        blockedStats.trackersBlocked++;
        blockedStats.totalBlocked++;
        return callback({ redirectURL: parsedUrl.toString() });
      }
    } catch (e) {}

    return callback({ cancel: false });
  });
}

function getAdBlockStats() {
  return {
    enabled: isAdBlockEnabled,
    ...blockedStats
  };
}

function toggleAdBlock(enabled) {
  isAdBlockEnabled = typeof enabled === 'boolean' ? enabled : !isAdBlockEnabled;
  return isAdBlockEnabled;
}

module.exports = {
  initAdBlocker,
  getAdBlockStats,
  toggleAdBlock
};
