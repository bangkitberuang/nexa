const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

test('UI contract: all getElementById calls in browser.js match IDs in index.html', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const js = fs.readFileSync(path.join(ROOT, 'browser.js'), 'utf8');

  const htmlIds = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
  const jsIds = [...js.matchAll(/document\.getElementById\(['"]([^'"]+)['"]\)/g)].map((m) => m[1]);

  assert.ok(jsIds.length > 30, 'Expected browser.js to reference DOM IDs');
  for (const id of jsIds) {
    assert.ok(htmlIds.has(id), `Missing id="${id}" in index.html`);
  }
});

test('Security contract: browser.js uses window.nexaAPI without Node integration or blocking dialogs', () => {
  const js = fs.readFileSync(path.join(ROOT, 'browser.js'), 'utf8');
  assert.equal(/\brequire\s*\(/.test(js), false, 'browser.js must not call require()');
  assert.equal(/\balert\s*\(/.test(js), false, 'browser.js must use toast instead of alert()');
  assert.equal(/\bconfirm\s*\(/.test(js), false, 'browser.js must not use blocking confirm()');

  const mainJs = fs.readFileSync(path.join(ROOT, 'main.js'), 'utf8');
  assert.match(mainJs, /nodeIntegration:\s*false/);
  assert.match(mainJs, /contextIsolation:\s*true/);
  assert.equal(/enableRemoteModule:\s*true/.test(mainJs), false);
});

test('IPC contract: preload.js APIs match browser.js calls and main.js handlers', () => {
  const browserJs = fs.readFileSync(path.join(ROOT, 'browser.js'), 'utf8');
  const preloadJs = fs.readFileSync(path.join(ROOT, 'preload.js'), 'utf8');
  const mainJs = fs.readFileSync(path.join(ROOT, 'main.js'), 'utf8');

  const exposedMethods = new Set([...preloadJs.matchAll(/^\s{2}([a-zA-Z0-9_]+):\s*\(/gm)].map((m) => m[1]));
  const calledMethods = [...browserJs.matchAll(/\bapi\.([a-zA-Z0-9_]+)\s*\(/g)].map((m) => m[1]);
  assert.ok(calledMethods.length > 15);
  for (const method of calledMethods) {
    assert.ok(exposedMethods.has(method), `Missing nexaAPI.${method} in preload.js`);
  }

  const preloadChannels = [
    ...preloadJs.matchAll(/ipcRenderer\.(?:invoke|send)\(\s*['"]([^'"]+)['"]/g)
  ].map((m) => m[1]);
  const mainHandlers = new Set([
    ...[...mainJs.matchAll(/ipcMain\.(?:handle|on)\(\s*['"]([^'"]+)['"]/g)].map((m) => m[1])
  ]);
  for (const ch of preloadChannels) {
    assert.ok(mainHandlers.has(ch), `Missing ipcMain handler for "${ch}" in main.js`);
  }
});

test('KittDesk sidepanel: storage fallback works without chrome.storage', () => {
  const sidepanelJs = fs.readFileSync(
    path.join(ROOT, 'kittdesk-extension', 'sidepanel.js'),
    'utf8'
  );
  assert.match(sidepanelJs, /function hasChromeStorage\(\)/);
  assert.match(sidepanelJs, /localStorage\.getItem/);
  assert.match(sidepanelJs, /localStorage\.setItem/);

  const stripped = sidepanelJs
    .replace(/if \(hasChromeStorage\(\)\) \{\s*chrome\.storage\.local\.get/g, '')
    .replace(/if \(hasChromeStorage\(\)\) \{\s*chrome\.storage\.local\.set/g, '');
  assert.equal(/chrome\.storage\.local\.(get|set)/.test(stripped), false, 'All chrome.storage.local calls must be guarded by hasChromeStorage()');
});

test('Anti-slop UI contract: zero emojis in chrome, zero transition:all, and modern accessibility rules present', () => {
  const emojiRegex = /\p{Extended_Pictographic}/u;
  for (const rel of ['index.html', 'newtab.html', 'browser.js']) {
    const content = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.equal(emojiRegex.test(content), false, `${rel} must not contain emojis in interface chrome`);
  }

  const stylesCss = fs.readFileSync(path.join(ROOT, 'styles.css'), 'utf8');
  const newtabHtml = fs.readFileSync(path.join(ROOT, 'newtab.html'), 'utf8');
  assert.equal(/transition\s*:\s*all\b/i.test(stylesCss), false, 'styles.css must not use transition: all');
  assert.equal(/transition\s*:\s*all\b/i.test(newtabHtml), false, 'newtab.html must not use transition: all');

  assert.match(stylesCss, /color-scheme:\s*dark/);
  assert.match(stylesCss, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
  assert.match(stylesCss, /@media\s*\(prefers-reduced-transparency:\s*reduce\)/);
  assert.match(stylesCss, /@media\s*\(forced-colors:\s*active\)/);
  assert.match(stylesCss, /scrollbar-color:/);
  assert.match(stylesCss, /@supports\s+not\s*\(scrollbar-color:\s*auto\)/);
  assert.ok(fs.existsSync(path.join(ROOT, 'assets', 'nexa_logo.png')), 'assets/nexa_logo.png must exist');
});

test('Versioning contract: package.json and package-lock.json stay in sync and UI displays live version', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const lock = JSON.parse(fs.readFileSync(path.join(ROOT, 'package-lock.json'), 'utf8'));
  assert.match(pkg.version, /^\d+\.\d+\.\d+$/);
  assert.equal(lock.version, pkg.version);
  assert.equal(lock.packages?.['']?.version, pkg.version);
  assert.ok(pkg.scripts?.bump, 'package.json should expose bump script');

  const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const newtabHtml = fs.readFileSync(path.join(ROOT, 'newtab.html'), 'utf8');
  const browserJs = fs.readFileSync(path.join(ROOT, 'browser.js'), 'utf8');
  assert.match(indexHtml, /id="nexaBrandVersion"/);
  assert.match(newtabHtml, /id="brandEdition"/);
  assert.match(browserJs, /nexaBrandVersion\.textContent/);
});
