const test = require('node:test');
const assert = require('node:assert/strict');
const EventEmitter = require('node:events');
const fs = require('node:fs');
const path = require('node:path');

const {
  resolveOwnerWindow,
  buildContextMenuTemplate,
  attachContextMenu
} = require('../context-menu');

test('context-menu: deduplicates listener attachment so menu.popup never fires twice', () => {
  const contents = new EventEmitter();
  contents.isDestroyed = () => false;
  contents.getType = () => 'window';
  contents.copy = () => {};
  contents.selectAll = () => {};
  contents.inspectElement = () => {};

  let popupCalls = 0;
  let preventDefaultCalls = 0;
  const fakeWin = { isDestroyed: () => false };
  const deps = {
    BrowserWindow: {
      fromWebContents: () => fakeWin,
      getFocusedWindow: () => fakeWin
    },
    Menu: {
      buildFromTemplate: (tpl) => ({
        template: tpl,
        popup: (opts) => {
          popupCalls++;
          assert.equal(opts.window, fakeWin);
        }
      })
    },
    clipboard: { readText: () => '', writeText: () => {} },
    sendToMain: () => {},
    getMainWindow: () => fakeWin
  };

  assert.equal(attachContextMenu(contents, deps), true);
  assert.equal(attachContextMenu(contents, deps), false); // 2nd call ignored!

  contents.emit(
    'context-menu',
    { preventDefault: () => preventDefaultCalls++ },
    { x: 10, y: 20, isEditable: false, selectionText: '' }
  );

  assert.equal(popupCalls, 1);
  assert.equal(preventDefaultCalls, 1);
});

test('context-menu: resolves owner BrowserWindow for <webview> via hostWebContents and mainWindow fallback', () => {
  const hostWebContents = { id: 1 };
  const hostWin = { id: 'host', isDestroyed: () => false };
  const mainWin = { id: 'main', isDestroyed: () => false };

  const webviewContents = {
    hostWebContents,
    // Even if an internal getOwnerBrowserWindow exists and returns null, resolveOwnerWindow must NOT return null!
    getOwnerBrowserWindow: () => null
  };

  const resolvedViaHost = resolveOwnerWindow(webviewContents, {
    BrowserWindow: {
      fromWebContents: (wc) => (wc === hostWebContents ? hostWin : null),
      getFocusedWindow: () => null
    },
    getMainWindow: () => mainWin
  });
  assert.equal(resolvedViaHost, hostWin);

  const resolvedViaFallback = resolveOwnerWindow({ hostWebContents: null }, {
    BrowserWindow: {
      fromWebContents: () => null,
      getFocusedWindow: () => null
    },
    getMainWindow: () => mainWin
  });
  assert.equal(resolvedViaFallback, mainWin);
});

test('context-menu: webview actions invoke contents methods directly (no host role:reload bug)', () => {
  const calls = [];
  const sent = [];
  const fakeContents = {
    undo: () => calls.push('undo'),
    redo: () => calls.push('redo'),
    cut: () => calls.push('cut'),
    copy: () => calls.push('copy'),
    paste: () => calls.push('paste'),
    selectAll: () => calls.push('selectAll'),
    canGoBack: () => true,
    canGoForward: () => false,
    goBack: () => calls.push('goBack'),
    goForward: () => calls.push('goForward'),
    reload: () => calls.push('reload'),
    copyImageAt: (x, y) => calls.push(`copyImage:${x},${y}`),
    downloadURL: (u) => calls.push(`download:${u}`),
    print: () => calls.push('print'),
    inspectElement: (x, y) => calls.push(`inspect:${x},${y}`)
  };

  const tpl = buildContextMenuTemplate(
    fakeContents,
    {
      x: 50,
      y: 60,
      isEditable: true,
      linkURL: 'https://example.com',
      mediaType: 'image',
      srcURL: 'https://example.com/pic.png',
      hasImageContents: true,
      pageURL: 'https://example.com/page',
      editFlags: { canUndo: true, canRedo: true, canCut: true, canCopy: true, canPaste: true, canSelectAll: true }
    },
    {
      clipboard: { readText: () => 'https://nexa.dev', writeText: (t) => calls.push(`clip:${t}`) },
      sendToMain: (ch, val) => sent.push([ch, val]),
      isWebview: true
    }
  );

  // Must NEVER use built-in { role: 'reload' } which reloads mainWindow instead of the webview
  assert.equal(tpl.some((item) => item.role === 'reload'), false);

  const findItem = (labelPart) => tpl.find((i) => i.label && i.label.includes(labelPart));
  findItem('Tempel (Paste)').click();
  findItem('Tempel dan Buka').click();
  findItem('Salin Gambar').click();
  findItem('Muat Ulang').click();
  findItem('Kembali').click();
  findItem('Periksa Elemen').click();

  assert.ok(calls.includes('paste'));
  assert.ok(calls.includes('copyImage:50,60'));
  assert.ok(calls.includes('reload'));
  assert.ok(calls.includes('goBack'));
  assert.ok(calls.includes('inspect:50,60'));
  assert.deepEqual(sent[0], ['paste-and-go', 'https://nexa.dev']);
});

test('context-menu: includes spellcheck suggestions, screenshot, save page, PDF, and background tab actions', () => {
  const calls = [];
  const sent = [];
  const fakeContents = {
    undo: () => {},
    redo: () => {},
    cut: () => {},
    copy: () => {},
    paste: () => {},
    pasteAndMatchStyle: () => calls.push('pastePlain'),
    selectAll: () => {},
    replaceMisspelling: (w) => calls.push(`spell:${w}`),
    canGoBack: () => false,
    canGoForward: () => false,
    reload: () => {},
    print: () => {},
    inspectElement: () => {},
    session: {
      addWordToSpellCheckerDictionary: (w) => calls.push(`dict:${w}`)
    }
  };

  const tpl = buildContextMenuTemplate(
    fakeContents,
    {
      x: 5,
      y: 5,
      isEditable: true,
      misspelledWord: 'browsr',
      dictionarySuggestions: ['browser', 'browses'],
      linkURL: 'https://example.org',
      pageURL: 'https://example.org/doc',
      editFlags: { canUndo: true, canRedo: true, canCut: true, canCopy: true, canPaste: true, canSelectAll: true }
    },
    {
      clipboard: { readText: () => '', writeText: () => {} },
      sendToMain: (ch, val) => sent.push([ch, val]),
      isWebview: true
    }
  );

  const findItem = (labelPart) => tpl.find((i) => i.label && i.label.includes(labelPart));
  findItem('browser').click();
  findItem('Tambahkan "browsr"').click();
  findItem('Tempel Tanpa Format').click();
  findItem('Latar Belakang').click();
  findItem('Tangkap Layar Halaman').click();
  findItem('Simpan Halaman Sebagai').click();
  findItem('Simpan sebagai PDF').click();

  assert.ok(calls.includes('spell:browser'));
  assert.ok(calls.includes('dict:browsr'));
  assert.ok(calls.includes('pastePlain'));
  assert.deepEqual(sent[0], ['open-new-tab', { url: 'https://example.org', background: true }]);
  assert.deepEqual(sent[1], ['shortcut-action', { action: 'screenshot-page' }]);
  assert.deepEqual(sent[2], ['shortcut-action', { action: 'save-page' }]);
  assert.deepEqual(sent[3], ['shortcut-action', { action: 'print-to-pdf' }]);
});

test('main.js: uses context-menu module, did-attach-webview, and avoids Windows titleBarStyle conflict', () => {
  const mainJs = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');
  assert.match(mainJs, /require\(['"]\.\/context-menu['"]\)/);
  assert.match(mainJs, /require\(['"]\.\/shortcut-router['"]\)/);
  assert.match(mainJs, /require\(['"]\.\/permissions-manager['"]\)/);
  assert.match(mainJs, /did-attach-webview/);
  assert.match(mainJs, /process\.platform === 'darwin'/);
});
