const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');

const adblocker = require('../adblocker');
const network = require('../vpn-manager');
const prisma = require('../prisma-manager');
const profiles = require('../profile-manager');

test('adblocker: strips tracking query params cleanly and bypasses auth flows', () => {
  const dirty = 'https://example.com/article?id=42&utm_source=x&fbclid=123&gclid=abc';
  const cleaned = adblocker.stripTrackingParams(dirty);
  assert.equal(cleaned, 'https://example.com/article?id=42');

  assert.equal(adblocker.stripTrackingParams('https://example.com/article?id=42'), null);
  assert.equal(adblocker.stripTrackingParams('file:///tmp/test.html?utm_source=x'), null);

  // Auth endpoints must never have params like `si` stripped or scripts blocked
  assert.equal(adblocker.isAuthBypassUrl('https://accounts.google.com/v3/signin?si=abc'), true);
  assert.equal(adblocker.stripTrackingParams('https://accounts.google.com/v3/signin?si=abc'), null);
  assert.equal(
    adblocker.isAuthBypassUrl('https://play.google.com/log', 'https://accounts.google.com/v3/signin'),
    true
  );
});

test('adblocker: toggleAdBlock & cosmetic hiding state', () => {
  adblocker.resetStatsForTest();
  assert.equal(adblocker.getAdBlockStats().enabled, true);

  adblocker.toggleAdBlock(false);
  assert.equal(adblocker.getAdBlockStats().enabled, false);

  adblocker.toggleAdBlock(true);
  assert.equal(adblocker.getAdBlockStats().enabled, true);

  adblocker.setCosmeticHiding(false);
  assert.equal(adblocker.getAdBlockStats().cosmeticEnabled, false);
  adblocker.setCosmeticHiding(true);
});

test('vpn-manager: validates manual proxy and PAC scripts', () => {
  const validSocks = network.validateProxyConfig({
    proxyMode: 'manual',
    proxyUrl: 'socks5://127.0.0.1:1080',
    proxyBypassRules: 'localhost'
  });
  assert.equal(validSocks.valid, true);
  assert.equal(validSocks.proxyRules, 'socks5://127.0.0.1:1080');

  const validBareHost = network.validateProxyConfig({
    proxyMode: 'manual',
    proxyUrl: '127.0.0.1:8080'
  });
  assert.equal(validBareHost.valid, true);
  assert.equal(validBareHost.proxyRules, 'http://127.0.0.1:8080');

  const invalid = network.validateProxyConfig({ proxyMode: 'manual', proxyUrl: '' });
  assert.equal(invalid.valid, false);

  const invalidPac = network.validateProxyConfig({ proxyMode: 'pac', pacScript: 'ftp://bad/pac' });
  assert.equal(invalidPac.valid, false);

  const validPac = network.validateProxyConfig({
    proxyMode: 'pac',
    pacScript: 'https://example.com/proxy.pac'
  });
  assert.equal(validPac.valid, true);
});

test('vpn-manager: DoH and Proxy persist and apply to registered sessions', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexa-net-'));
  const appliedProxies = [];
  const fakeSession = {
    setProxy: async (cfg) => {
      appliedProxies.push(cfg);
    },
    resolveProxy: async () => 'SOCKS5 127.0.0.1:1080'
  };
  const dohConfigs = [];
  const fakeApp = {
    configureHostResolver: (cfg) => dohConfigs.push(cfg)
  };

  await network.initNetworkPrivacy(fakeSession, { app: fakeApp, userDataDir: tmpDir });
  await network.setDohConfig({ enabled: true, providerId: 'quad9' });
  assert.equal(dohConfigs.at(-1).secureDnsMode, 'secure');
  assert.deepEqual(dohConfigs.at(-1).secureDnsServers, ['https://dns.quad9.net/dns-query']);

  const res = await network.setProxyConfig({
    enabled: true,
    proxyMode: 'manual',
    proxyUrl: 'socks5://127.0.0.1:1080'
  });
  assert.equal(res.ok, true);
  assert.equal(appliedProxies.at(-1).mode, 'fixed_servers');
  assert.equal(appliedProxies.at(-1).proxyRules, 'socks5://127.0.0.1:1080');

  const resolved = await network.verifyProxyResolution(fakeSession, 'https://example.com');
  assert.equal(resolved.resolved, 'SOCKS5 127.0.0.1:1080');

  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('prisma-manager: byte range computation and URL/filename sanitization', () => {
  assert.equal(
    prisma.sanitizeUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PL123'),
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ'
  );
  assert.equal(
    prisma.sanitizeUrl('https://youtu.be/dQw4w9WgXcQ?t=10'),
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ'
  );
  assert.equal(prisma.sanitizeFilename('../../evil:file?.zip'), 'evil_file_.zip');

  const small = prisma.computeByteRanges(100000, 8, 256 * 1024);
  assert.equal(small.length, 1);
  assert.deepEqual(small[0], { index: 0, start: 0, end: 99999 });

  const multi = prisma.computeByteRanges(4 * 1024 * 1024, 4, 256 * 1024);
  assert.equal(multi.length, 4);
  assert.equal(multi[0].start, 0);
  assert.equal(multi[3].end, 4 * 1024 * 1024 - 1);
});

test('prisma-manager: multi-connection HTTP range download works end-to-end', async () => {
  const payload = Buffer.alloc(1024 * 1024, 0x41); // 1 MB of 'A'
  payload.write('NEXA_PRISMA_TEST', 512 * 1024);

  const server = http.createServer((req, res) => {
    if (req.method === 'HEAD') {
      res.writeHead(200, {
        'Content-Length': payload.length,
        'Accept-Ranges': 'bytes',
        'Content-Disposition': 'attachment; filename="test-bundle.bin"'
      });
      return res.end();
    }
    const range = req.headers.range;
    if (range) {
      const m = /bytes=(\d+)-(\d+)/.exec(range);
      const start = parseInt(m[1], 10);
      const end = parseInt(m[2], 10);
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${payload.length}`,
        'Content-Length': end - start + 1
      });
      return res.end(payload.subarray(start, end + 1));
    }
    res.writeHead(200, { 'Content-Length': payload.length });
    res.end(payload);
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexa-dl-'));

  let doneTask = null;
  const fakeWindow = {
    isDestroyed: () => false,
    webContents: {
      send: (ch, data) => {
        if (ch === 'prisma-download-done') doneTask = data;
      }
    }
  };

  await prisma.startDirectDownload(`http://127.0.0.1:${port}/bundle.bin`, fakeWindow, {
    downloadDir: tmpDir,
    connections: 4
  });

  // Wait for async download completion
  for (let i = 0; i < 50 && !doneTask; i++) {
    await new Promise((r) => setTimeout(r, 30));
  }

  server.close();
  assert.ok(doneTask, 'Expected download-done event');
  assert.equal(doneTask.status, 'completed');
  assert.equal(doneTask.filename, 'test-bundle.bin');
  assert.equal(doneTask.connections, 4);
  const saved = fs.readFileSync(doneTask.savePath);
  assert.equal(Buffer.compare(saved, payload), 0);

  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('profile-manager: cross-platform candidates, bookmarks, and persistence', () => {
  assert.ok(
    profiles.getChromeUserDataCandidates('linux', '/home/u', {})[0].includes('.config/google-chrome')
  );
  assert.ok(
    profiles.getChromeUserDataCandidates('darwin', '/Users/u', {})[0].includes('Application Support')
  );
  assert.ok(
    profiles.getChromeUserDataCandidates('win32', 'C:\\Users\\u', { LOCALAPPDATA: 'D:\\Local' })[0].includes('D:\\Local')
  );

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexa-prof-'));
  const fakeChrome = path.join(tmpDir, 'chrome');
  fs.mkdirSync(path.join(fakeChrome, 'Profile 1'), { recursive: true });
  fs.writeFileSync(
    path.join(fakeChrome, 'Local State'),
    JSON.stringify({
      profile: {
        info_cache: {
          'Profile 1': { name: 'Kitt Work', gaia_given_name: 'Bangkit' }
        }
      }
    })
  );
  fs.writeFileSync(
    path.join(fakeChrome, 'Profile 1', 'Bookmarks'),
    JSON.stringify({
      roots: {
        bookmark_bar: {
          children: [{ type: 'url', name: 'GitHub', url: 'https://github.com' }]
        }
      }
    })
  );

  profiles.initProfileManager(tmpDir);
  const found = profiles.getChromeProfiles(fakeChrome);
  assert.equal(found.length, 1);
  assert.equal(found[0].name, 'Kitt Work');
  assert.equal(found[0].partition, 'persist:nexa_profile_Profile_1');

  const bms = profiles.getChromeBookmarks('Profile 1', fakeChrome);
  assert.deepEqual(bms, [{ name: 'GitHub', url: 'https://github.com' }]);

  profiles.setShowPickerOnStartup(true);
  profiles.setActiveProfile('Profile 1');
  assert.equal(profiles.getProfileSettings().showPickerOnStartup, true);
  assert.equal(profiles.getActiveProfile(fakeChrome).name, 'Kitt Work');

  fs.rmSync(tmpDir, { recursive: true, force: true });
});
