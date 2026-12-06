const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const shots = require('../screenshot-manager');

const TINY_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const TINY_PNG_DATA_URL = `data:image/png;base64,${TINY_PNG_BASE64}`;

test('screenshot-manager: builds safe filenames and sanitizes invalid characters', () => {
  const fixedDate = new Date(2026, 10, 21, 20, 35, 9);
  const name = shots.buildScreenshotFilename('GitHub: Pull Requests / #42', fixedDate);
  assert.equal(name, 'nexa-github-pull-requests-42-20261121-203509.png');

  assert.equal(shots.sanitizePngFilename('../../weird:name?.jpg'), 'weird_name_.jpg.png');
  assert.equal(shots.sanitizePngFilename('clean.png'), 'clean.png');
});

test('screenshot-manager: captures guest webview or mainWindow and copies to clipboard', async () => {
  const copiedImages = [];
  const fakeImg = {
    isEmpty: () => false,
    toDataURL: () => TINY_PNG_DATA_URL,
    toPNG: () => Buffer.from(TINY_PNG_BASE64, 'base64'),
    getSize: () => ({ width: 1280, height: 720 })
  };

  let capturedTarget = null;
  const fakeGuest = {
    isDestroyed: () => false,
    capturePage: async () => {
      capturedTarget = 'guest';
      return fakeImg;
    }
  };
  const fakeMainWindow = {
    isDestroyed: () => false,
    webContents: {
      capturePage: async () => {
        capturedTarget = 'window';
        return fakeImg;
      }
    }
  };
  const fakeWebContentsModule = {
    fromId: (id) => (id === 42 ? fakeGuest : undefined)
  };
  const fakeClipboard = {
    writeImage: (img) => copiedImages.push(img)
  };

  const pageShot = await shots.captureTarget({
    mode: 'page',
    webContentsId: 42,
    pageTitle: 'Example Site',
    webContentsModule: fakeWebContentsModule,
    mainWindow: fakeMainWindow,
    clipboard: fakeClipboard
  });
  assert.equal(pageShot.ok, true);
  assert.equal(capturedTarget, 'guest');
  assert.equal(pageShot.width, 1280);
  assert.equal(pageShot.height, 720);
  assert.equal(pageShot.copiedToClipboard, true);
  assert.equal(copiedImages.length, 1);

  const winShot = await shots.captureTarget({
    mode: 'window',
    webContentsId: 42,
    webContentsModule: fakeWebContentsModule,
    mainWindow: fakeMainWindow,
    clipboard: fakeClipboard
  });
  assert.equal(winShot.ok, true);
  assert.equal(capturedTarget, 'window');
  assert.equal(copiedImages.length, 2);
});

test('screenshot-manager: quick save avoids collisions, Save As writes PNG, and rejects invalid dataUrl', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexa-shots-'));

  const first = shots.saveScreenshotToDownloads({
    dataUrl: TINY_PNG_DATA_URL,
    filename: 'capture.png',
    downloadsDir: tmpDir
  });
  assert.equal(first.ok, true);
  assert.equal(first.filename, 'capture.png');
  assert.ok(fs.existsSync(first.filePath));

  const second = shots.saveScreenshotToDownloads({
    dataUrl: TINY_PNG_DATA_URL,
    filename: 'capture.png',
    downloadsDir: tmpDir
  });
  assert.equal(second.filename, 'capture-1.png');
  assert.ok(fs.existsSync(second.filePath));

  const saveAsPath = path.join(tmpDir, 'custom-export.png');
  const savedAs = await shots.saveScreenshotAs({
    dataUrl: TINY_PNG_DATA_URL,
    filename: 'capture.png',
    downloadsDir: tmpDir,
    dialog: { showSaveDialog: async () => ({ canceled: false, filePath: saveAsPath }) },
    mainWindow: {}
  });
  assert.equal(savedAs.ok, true);
  assert.ok(fs.existsSync(saveAsPath));

  assert.throws(
    () =>
      shots.saveScreenshotToDownloads({
        dataUrl: 'javascript:alert(1)',
        downloadsDir: tmpDir
      }),
    /tidak valid/
  );

  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('screenshot-manager: supports area crop rect, printPage, export PDF, and save HTML page', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexa-pageact-'));
  let receivedRect = null;
  let printed = false;
  let savedHtmlPath = null;

  const fakeImg = {
    isEmpty: () => false,
    toDataURL: () => TINY_PNG_DATA_URL,
    toPNG: () => Buffer.from(TINY_PNG_BASE64, 'base64'),
    getSize: () => ({ width: 320, height: 180 })
  };

  const fakeGuest = {
    isDestroyed: () => false,
    capturePage: async (rect) => {
      receivedRect = rect;
      return fakeImg;
    },
    print: () => { printed = true; },
    printToPDF: async () => Buffer.from('%PDF-1.4\n%test'),
    savePage: async (dest) => {
      savedHtmlPath = dest;
      fs.writeFileSync(dest, '<html><body>saved</body></html>', 'utf8');
    }
  };
  const wcMod = { fromId: (id) => (id === 7 ? fakeGuest : null) };

  const areaShot = await shots.captureTarget({
    mode: 'page',
    webContentsId: 7,
    pageTitle: 'Area Demo',
    rect: { x: 10.4, y: 20.6, width: 320, height: 180 },
    webContentsModule: wcMod,
    mainWindow: null,
    clipboard: { writeImage: () => {} }
  });
  assert.equal(areaShot.ok, true);
  assert.equal(areaShot.mode, 'area');
  assert.deepEqual(receivedRect, { x: 10, y: 21, width: 320, height: 180 });

  const printRes = shots.printPageTarget({ webContentsId: 7, webContentsModule: wcMod });
  assert.equal(printRes.ok, true);
  assert.equal(printed, true);

  const pdfPath = path.join(tmpDir, 'demo.pdf');
  const pdfRes = await shots.printTargetToPdf({
    webContentsId: 7,
    pageTitle: 'Demo Page',
    downloadsDir: tmpDir,
    webContentsModule: wcMod,
    mainWindow: {},
    dialog: { showSaveDialog: async () => ({ canceled: false, filePath: pdfPath }) }
  });
  assert.equal(pdfRes.ok, true);
  assert.ok(fs.existsSync(pdfPath));

  const htmlPath = path.join(tmpDir, 'demo.html');
  const htmlRes = await shots.saveTargetPageHtml({
    webContentsId: 7,
    pageTitle: 'Demo Page',
    downloadsDir: tmpDir,
    webContentsModule: wcMod,
    mainWindow: {},
    dialog: { showSaveDialog: async () => ({ canceled: false, filePath: htmlPath }) }
  });
  assert.equal(htmlRes.ok, true);
  assert.equal(savedHtmlPath, htmlPath);
  assert.ok(fs.existsSync(htmlPath));

  fs.rmSync(tmpDir, { recursive: true, force: true });
});
