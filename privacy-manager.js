/**
 * NEXA Kitt Browser - Privacy, Stealth & Clear Browsing Data Manager
 * - Clean Chrome User-Agent & aligned Sec-CH-UA Client Hints (removes Electron & app name tokens)
 * - Cookie & Site Data inspection / deletion
 * - Third-party cookie blocking with multi-part TLD & auth/SSO flow preservation
 * - WebRTC IP leak protection & Sec-GPC header
 * - Fingerprint protection script (auth-safe so sign-in verification never breaks)
 */

const fs = require('fs');
const path = require('path');

let configFilePath = null;
const trackedSessions = new Set();
const hookedHeadersSessions = new WeakSet();
const originalSessionUserAgents = new WeakMap();

const DEFAULT_CHROME_MAJOR = '134';

const DEFAULT_PRIVACY_SETTINGS = {
  cleanUserAgent: true,
  blockThirdPartyCookies: true,
  webrtcProtection: true,
  fingerprintShield: true,
  sendGpc: true
};

const MULTI_PART_TLDS = new Set([
  'co.id', 'or.id', 'ac.id', 'go.id', 'web.id', 'my.id', 'sch.id',
  'co.uk', 'org.uk', 'gov.uk', 'ac.uk',
  'com.au', 'net.au', 'org.au',
  'co.jp', 'ne.jp', 'or.jp',
  'com.sg', 'com.my', 'com.br', 'co.kr', 'com.tw', 'com.hk', 'co.in', 'co.nz'
]);

const AUTH_EXEMPT_HOSTS = [
  'accounts.google.com',
  'accounts.youtube.com',
  'myaccount.google.com',
  'gds.google.com',
  'ogs.google.com',
  'login.microsoftonline.com',
  'login.live.com',
  'appleid.apple.com',
  'idmsa.apple.com',
  'challenges.cloudflare.com'
];

const GOOGLE_AUTH_ECOSYSTEM_SUFFIXES = [
  'google.com',
  'youtube.com',
  'youtu.be',
  'gstatic.com',
  'googleapis.com',
  'googleusercontent.com',
  'gmail.com',
  'gvt1.com'
];

let privacySettings = { ...DEFAULT_PRIVACY_SETTINGS };

function initPrivacyManager(userDataDir) {
  configFilePath = userDataDir ? path.join(userDataDir, 'privacy-settings.json') : null;
  if (configFilePath && fs.existsSync(configFilePath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(configFilePath, 'utf8'));
      privacySettings = { ...DEFAULT_PRIVACY_SETTINGS, ...parsed };
    } catch (err) {
      console.warn('[NEXA Privacy] Failed to read privacy settings:', err.message);
    }
  }
  return getPrivacySettings();
}

function savePrivacySettings() {
  if (!configFilePath) return;
  try {
    fs.mkdirSync(path.dirname(configFilePath), { recursive: true });
    fs.writeFileSync(configFilePath, JSON.stringify(privacySettings, null, 2), 'utf8');
  } catch (err) {
    console.warn('[NEXA Privacy] Failed to save privacy settings:', err.message);
  }
}

function getPrivacySettings() {
  return { ...privacySettings };
}

function getChromeMajorVersion(rawUa = '') {
  const match = String(rawUa || '').match(/Chrome\/(\d+)/i);
  if (match && match[1]) return match[1];
  if (typeof process !== 'undefined' && process.versions && process.versions.chrome) {
    const procMajor = String(process.versions.chrome).split('.')[0];
    if (/^\d+$/.test(procMajor)) return procMajor;
  }
  return DEFAULT_CHROME_MAJOR;
}

function getCleanChromeUserAgent(rawUa = '') {
  const major = getChromeMajorVersion(rawUa);
  if (!rawUa || typeof rawUa !== 'string') {
    return `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${major}.0.0.0 Safari/537.36`;
  }
  const platformMatch = rawUa.match(/Mozilla\/5\.0\s*\(([^)]+)\)/i);
  const platform = platformMatch ? platformMatch[1] : 'Windows NT 10.0; Win64; x64';
  return `Mozilla/5.0 (${platform}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${major}.0.0.0 Safari/537.36`;
}

function getCleanSecChUa(majorVersion = DEFAULT_CHROME_MAJOR) {
  const major = String(majorVersion || DEFAULT_CHROME_MAJOR);
  return `"Chromium";v="${major}", "Not:A-Brand";v="24", "Google Chrome";v="${major}"`;
}

function getCleanSecChUaFullVersionList(majorVersion = DEFAULT_CHROME_MAJOR) {
  const major = String(majorVersion || DEFAULT_CHROME_MAJOR);
  return `"Chromium";v="${major}.0.0.0", "Not:A-Brand";v="24.0.0.0", "Google Chrome";v="${major}.0.0.0"`;
}

function findHeaderKey(headers, targetLower) {
  return Object.keys(headers).find((k) => k.toLowerCase() === targetLower) || null;
}

function getHostnameSafe(rawUrl) {
  try {
    return new URL(rawUrl).hostname.toLowerCase();
  } catch {
    return '';
  }
}

function getRegistrableSite(rawUrl) {
  const host = getHostnameSafe(rawUrl);
  if (!host) return '';
  const parts = host.split('.').filter(Boolean);
  if (parts.length <= 2) return host;
  const lastTwo = parts.slice(-2).join('.');
  if (MULTI_PART_TLDS.has(lastTwo) && parts.length >= 3) {
    return parts.slice(-3).join('.');
  }
  return lastTwo;
}

function isGoogleEcosystemHost(host) {
  if (!host) return false;
  if (/^([a-z0-9-]+\.)*google\.[a-z]{2,3}(\.[a-z]{2})?$/i.test(host)) return true;
  return GOOGLE_AUTH_ECOSYSTEM_SUFFIXES.some((suffix) => host === suffix || host.endsWith(`.${suffix}`));
}

function isAuthHost(host) {
  if (!host) return false;
  return AUTH_EXEMPT_HOSTS.some((h) => host === h || host.endsWith(`.${h}`));
}

function isAuthExemptRequest(requestUrl, referrerUrl) {
  const reqHost = getHostnameSafe(requestUrl);
  const refHost = getHostnameSafe(referrerUrl);
  if (isAuthHost(reqHost) || isAuthHost(refHost)) return true;
  if (isGoogleEcosystemHost(reqHost) && isGoogleEcosystemHost(refHost)) return true;
  return false;
}

function isThirdPartyRequest(requestUrl, referrerUrl) {
  if (!requestUrl || !referrerUrl) return false;
  const reqSite = getRegistrableSite(requestUrl);
  const refSite = getRegistrableSite(referrerUrl);
  if (!reqSite || !refSite) return false;
  return reqSite !== refSite;
}

function applyWebRtcPolicyToSession(sess) {
  if (!sess || typeof sess.setWebRTCIPHandlingPolicy !== 'function') return;
  try {
    sess.setWebRTCIPHandlingPolicy(
      privacySettings.webrtcProtection ? 'disable_non_proxied_udp' : 'default'
    );
  } catch (err) {
    console.warn('[NEXA Privacy] WebRTC policy warning:', err.message);
  }
}

function applyUserAgentToSession(sess) {
  if (!sess || typeof sess.setUserAgent !== 'function') return;
  try {
    if (!originalSessionUserAgents.has(sess) && typeof sess.getUserAgent === 'function') {
      originalSessionUserAgents.set(sess, sess.getUserAgent());
    }
    const baseUa = originalSessionUserAgents.get(sess) || (typeof sess.getUserAgent === 'function' ? sess.getUserAgent() : '');
    if (privacySettings.cleanUserAgent) {
      sess.setUserAgent(getCleanChromeUserAgent(baseUa));
    } else if (baseUa) {
      sess.setUserAgent(baseUa);
    }
  } catch (err) {
    console.warn('[NEXA Privacy] setUserAgent warning:', err.message);
  }
}

function attachPrivacyToSession(sess) {
  if (!sess) return;
  trackedSessions.add(sess);
  applyWebRtcPolicyToSession(sess);
  applyUserAgentToSession(sess);

  if (hookedHeadersSessions.has(sess) || !sess.webRequest) return;
  hookedHeadersSessions.add(sess);

  sess.webRequest.onBeforeSendHeaders({ urls: ['<all_urls>'] }, (details, callback) => {
    const headers = { ...(details.requestHeaders || {}) };

    if (privacySettings.cleanUserAgent) {
      const uaKey = findHeaderKey(headers, 'user-agent') || 'User-Agent';
      const rawUa = headers[uaKey] || '';
      const major = getChromeMajorVersion(rawUa);
      if (rawUa) {
        headers[uaKey] = getCleanChromeUserAgent(rawUa);
      }

      const chUaKey = findHeaderKey(headers, 'sec-ch-ua');
      if (chUaKey) {
        headers[chUaKey] = getCleanSecChUa(major);
      }

      const chFullKey = findHeaderKey(headers, 'sec-ch-ua-full-version-list');
      if (chFullKey) {
        headers[chFullKey] = getCleanSecChUaFullVersionList(major);
      }
    }

    if (privacySettings.sendGpc && !isAuthExemptRequest(details.url, details.referrer)) {
      headers['Sec-GPC'] = '1';
      headers['DNT'] = '1';
    }

    if (
      privacySettings.blockThirdPartyCookies &&
      details.resourceType !== 'mainFrame' &&
      !isAuthExemptRequest(details.url, details.referrer) &&
      isThirdPartyRequest(details.url, details.referrer)
    ) {
      const cookieKey = findHeaderKey(headers, 'cookie');
      if (cookieKey) delete headers[cookieKey];
    }

    callback({ requestHeaders: headers });
  });
}

function updatePrivacySettings(updates = {}) {
  for (const key of Object.keys(DEFAULT_PRIVACY_SETTINGS)) {
    if (typeof updates[key] === 'boolean') {
      privacySettings[key] = updates[key];
    }
  }
  savePrivacySettings();
  for (const sess of trackedSessions) {
    applyWebRtcPolicyToSession(sess);
    applyUserAgentToSession(sess);
  }
  return getPrivacySettings();
}

async function clearBrowsingData(options = {}) {
  const {
    cookies = false,
    cache = false,
    siteData = false,
    origin = null
  } = options;

  const storages = [];
  if (cookies) storages.push('cookies');
  if (siteData) {
    storages.push('localstorage', 'indexdb', 'serviceworkers', 'cachestorage', 'websql');
  }
  if (cache) {
    storages.push('shadercache');
  }

  let sessionsCleared = 0;
  for (const sess of trackedSessions) {
    try {
      if (storages.length > 0 && typeof sess.clearStorageData === 'function') {
        const cfg = origin ? { storages, origin } : { storages };
        await sess.clearStorageData(cfg);
      }
      if (cache && typeof sess.clearCache === 'function') {
        await sess.clearCache();
      }
      if ((cache || cookies) && typeof sess.clearHostResolverCache === 'function') {
        await sess.clearHostResolverCache();
      }
      sessionsCleared++;
    } catch (err) {
      console.warn('[NEXA Privacy] clearStorageData warning:', err.message);
    }
  }

  return { ok: true, sessionsCleared, storages };
}

async function listCookies(targetSession, filterDomain = '') {
  if (!targetSession || !targetSession.cookies) return [];
  const all = await targetSession.cookies.get({});
  const q = String(filterDomain || '').trim().toLowerCase();
  const filtered = q
    ? all.filter((c) => (c.domain || '').toLowerCase().includes(q) || (c.name || '').toLowerCase().includes(q))
    : all;

  return filtered.slice(0, 300).map((c) => ({
    name: c.name,
    domain: c.domain,
    path: c.path || '/',
    secure: Boolean(c.secure),
    httpOnly: Boolean(c.httpOnly),
    expirationDate: c.expirationDate || null,
    url: `${c.secure ? 'https' : 'http'}://${String(c.domain || '').replace(/^\./, '')}${c.path || '/'}`
  }));
}

async function deleteCookie(targetSession, url, name) {
  if (!targetSession || !targetSession.cookies) return false;
  await targetSession.cookies.remove(url, name);
  return true;
}

async function deleteDomainCookies(targetSession, domain) {
  if (!targetSession || !targetSession.cookies || !domain) return 0;
  const cleanDomain = String(domain).toLowerCase().replace(/^\./, '');
  const all = await targetSession.cookies.get({});
  let removed = 0;
  for (const c of all) {
    const cDom = String(c.domain || '').toLowerCase().replace(/^\./, '');
    if (cDom === cleanDomain || cDom.endsWith(`.${cleanDomain}`)) {
      const url = `${c.secure ? 'https' : 'http'}://${cDom}${c.path || '/'}`;
      await targetSession.cookies.remove(url, c.name);
      removed++;
    }
  }
  return removed;
}

function getStealthPageScript(settings = privacySettings) {
  if (!settings.fingerprintShield && !settings.cleanUserAgent) return '';
  return `
    (function() {
      const marker = Symbol.for('nexa.privacy.init');
      if (window[marker]) return;
      Object.defineProperty(window, marker, { value: true, enumerable: false, configurable: false });

      const host = (location && location.hostname ? location.hostname : '').toLowerCase();
      const isAuthDomain = /^(accounts|myaccount|gds|ogs)\\.google\\.com$|^(accounts\\.youtube\\.com|login\\.microsoftonline\\.com|login\\.live\\.com|appleid\\.apple\\.com|idmsa\\.apple\\.com|challenges\\.cloudflare\\.com)$/.test(host);

      try {
        if (navigator.webdriver === true) {
          Object.defineProperty(navigator, 'webdriver', { get: () => undefined, configurable: true });
        }
      } catch {}

      ${settings.fingerprintShield ? `
      if (!isAuthDomain) {
        try {
          if (!window.chrome) {
            Object.defineProperty(window, 'chrome', { value: { runtime: {} }, configurable: true });
          }
          const origToDataURL = HTMLCanvasElement.prototype.toDataURL;
          HTMLCanvasElement.prototype.toDataURL = function(...args) {
            try {
              const ctx = this.getContext && this.getContext('2d');
              if (ctx && this.width > 0 && this.height > 0 && this.width <= 512 && this.height <= 512) {
                const img = ctx.getImageData(0, 0, 1, 1);
                img.data[3] = img.data[3] ^ 1;
                ctx.putImageData(img, 0, 0);
              }
            } catch {}
            return origToDataURL.apply(this, args);
          };
        } catch {}
      }
      ` : ''}
    })();
  `;
}

module.exports = {
  initPrivacyManager,
  getPrivacySettings,
  updatePrivacySettings,
  getChromeMajorVersion,
  getCleanChromeUserAgent,
  getCleanSecChUa,
  getCleanSecChUaFullVersionList,
  getRegistrableSite,
  isAuthExemptRequest,
  isThirdPartyRequest,
  attachPrivacyToSession,
  clearBrowsingData,
  listCookies,
  deleteCookie,
  deleteDomainCookies,
  getStealthPageScript
};
