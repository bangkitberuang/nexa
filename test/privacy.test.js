const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const privacy = require('../privacy-manager');
const network = require('../vpn-manager');

test('privacy-manager: strips Electron & productName tokens from User-Agent, aligns Sec-CH-UA, and protects auth flows', () => {
  const rawPackaged =
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) NEXA Kitt Browser/1.0.0 Chrome/134.0.6998.205 Electron/35.7.5 Safari/537.36';
  const cleanWin = privacy.getCleanChromeUserAgent(rawPackaged);
  assert.equal(cleanWin.includes('Electron'), false);
  assert.equal(cleanWin.includes('NEXA'), false);
  assert.equal(cleanWin.includes('6998'), false);
  assert.equal(
    cleanWin,
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36'
  );

  const rawLinux =
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) nexa-kitt-browser/1.0.0 Chrome/134.0.0.0 Electron/35.7.5 Safari/537.36';
  const clean = privacy.getCleanChromeUserAgent(rawLinux);
  assert.equal(clean.includes('Electron'), false);
  assert.equal(clean.includes('nexa-kitt-browser'), false);
  assert.match(clean, /Chrome\/134\.0\.0\.0 Safari\/537\.36/);

  assert.equal(
    privacy.getCleanSecChUa('134'),
    '"Chromium";v="134", "Not:A-Brand";v="24", "Google Chrome";v="134"'
  );

  // Multi-part TLD parsing (.co.id) & 3P detection
  assert.equal(privacy.getRegistrableSite('https://www.google.co.id/search'), 'google.co.id');
  assert.equal(
    privacy.isThirdPartyRequest('https://tracker.doubleclick.net/pixel', 'https://news.example.com/read'),
    true
  );
  assert.equal(
    privacy.isThirdPartyRequest('https://cdn.example.com/app.js', 'https://www.example.com/home'),
    false
  );

  // Auth / SSO ecosystems must be exempted from 3P cookie stripping
  assert.equal(
    privacy.isAuthExemptRequest('https://accounts.google.com/CheckCookie', 'https://www.youtube.com/'),
    true
  );
  assert.equal(
    privacy.isAuthExemptRequest('https://accounts.youtube.com/accounts/SetSID', 'https://accounts.google.com/v3/signin'),
    true
  );
  assert.equal(
    privacy.isAuthExemptRequest('https://ads.tracker.net/hit', 'https://mysite.com/page'),
    false
  );
});

test('privacy-manager: persistence, WebRTC policy, 3P cookie stripping, and clearBrowsingData', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexa-priv-'));
  privacy.initPrivacyManager(tmpDir);

  let webrtcPolicy = null;
  let appliedSessionUa = null;
  let beforeSendCb = null;
  let clearedStorageArgs = null;
  let cacheCleared = false;
  const fakeCookies = [
    { name: 'sid', domain: '.example.com', path: '/', secure: true, httpOnly: true },
    { name: 'pref', domain: 'other.org', path: '/', secure: false, httpOnly: false }
  ];
  const removedCookies = [];

  const fakeSession = {
    getUserAgent: () =>
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) NEXA Kitt Browser/1.0.0 Chrome/134.0.6998.205 Electron/35.7.5 Safari/537.36',
    setUserAgent: (ua) => {
      appliedSessionUa = ua;
    },
    setWebRTCIPHandlingPolicy: (p) => {
      webrtcPolicy = p;
    },
    webRequest: {
      onBeforeSendHeaders: (_filter, cb) => {
        beforeSendCb = cb;
      }
    },
    clearStorageData: async (opts) => {
      clearedStorageArgs = opts;
    },
    clearCache: async () => {
      cacheCleared = true;
    },
    clearHostResolverCache: async () => {},
    cookies: {
      get: async () => fakeCookies,
      remove: async (url, name) => removedCookies.push({ url, name })
    }
  };

  privacy.attachPrivacyToSession(fakeSession);
  assert.equal(webrtcPolicy, 'disable_non_proxied_udp');
  assert.equal(typeof beforeSendCb, 'function');
  assert.equal(
    appliedSessionUa,
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36'
  );

  // Third-party request has Cookie stripped and Clean UA + Sec-CH-UA + Sec-GPC aligned
  let headerResult = null;
  beforeSendCb(
    {
      url: 'https://ads.tracker.net/hit',
      referrer: 'https://mysite.com/page',
      resourceType: 'script',
      requestHeaders: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) NEXA Kitt Browser/1.0.0 Chrome/134.0.6998.205 Electron/35.0.0 Safari/537.36',
        'sec-ch-ua': '"Not:A-Brand";v="24", "Chromium";v="134"',
        Cookie: 'secret=123'
      }
    },
    (res) => {
      headerResult = res.requestHeaders;
    }
  );
  assert.equal('Cookie' in headerResult, false);
  assert.equal(headerResult['Sec-GPC'], '1');
  assert.equal(headerResult['User-Agent'].includes('Electron'), false);
  assert.equal(headerResult['User-Agent'].includes('NEXA'), false);
  assert.match(headerResult['sec-ch-ua'], /Google Chrome/);

  // Google Sign-In cross-origin auth request keeps Cookie intact & aligns UA/Client Hints
  let googleHeaders = null;
  beforeSendCb(
    {
      url: 'https://accounts.youtube.com/accounts/CheckConnection',
      referrer: 'https://accounts.google.com/v3/signin',
      resourceType: 'xhr',
      requestHeaders: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) NEXA Kitt Browser/1.0.0 Chrome/134.0.6998.205 Electron/35.7.5 Safari/537.36',
        'Sec-CH-UA': '"Not:A-Brand";v="24", "Chromium";v="134"',
        Cookie: 'SID=valid_google_cookie'
      }
    },
    (res) => {
      googleHeaders = res.requestHeaders;
    }
  );
  assert.equal(googleHeaders.Cookie, 'SID=valid_google_cookie');
  assert.equal(googleHeaders['User-Agent'].includes('NEXA'), false);
  assert.match(googleHeaders['Sec-CH-UA'], /Google Chrome/);

  // Clear browsing data
  await privacy.clearBrowsingData({ cookies: true, cache: true, siteData: true });
  assert.ok(clearedStorageArgs.storages.includes('cookies'));
  assert.ok(clearedStorageArgs.storages.includes('localstorage'));
  assert.equal(cacheCleared, true);

  // Cookie listing & domain removal
  const listed = await privacy.listCookies(fakeSession, 'example');
  assert.equal(listed.length, 1);
  assert.equal(listed[0].name, 'sid');

  const removedCount = await privacy.deleteDomainCookies(fakeSession, 'example.com');
  assert.equal(removedCount, 1);
  assert.equal(removedCookies[0].name, 'sid');

  privacy.updatePrivacySettings({ webrtcProtection: false });
  assert.equal(webrtcPolicy, 'default');

  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('vpn-manager: supports custom DoH URL validation and defaults DoH enabled', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexa-doh-'));
  const dohConfigs = [];
  await network.initNetworkPrivacy(null, {
    app: { configureHostResolver: (cfg) => dohConfigs.push(cfg) },
    userDataDir: tmpDir
  });

  // Default on fresh install is DoH enabled (Cloudflare)
  assert.equal(network.getNetworkStatus().dohEnabled, true);
  assert.equal(dohConfigs.at(-1).secureDnsMode, 'secure');

  const bad = await network.setDohConfig({
    enabled: true,
    providerId: 'custom',
    customDohUrl: 'http://insecure.example/dns-query'
  });
  assert.equal(bad.ok, false);

  const good = await network.setDohConfig({
    enabled: true,
    providerId: 'custom',
    customDohUrl: 'https://dns.nextdns.io/abc123'
  });
  assert.equal(good.ok, true);
  assert.deepEqual(dohConfigs.at(-1).secureDnsServers, ['https://dns.nextdns.io/abc123']);

  fs.rmSync(tmpDir, { recursive: true, force: true });
});
