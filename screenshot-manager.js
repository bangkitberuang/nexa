/**
 * NEXA Kitt Browser - Native Screenshot Capture, Clipboard & PNG Export Manager
 * Uses Electron WebContents.capturePage() without requiring external screen-capture permissions.
 */

const fs = require('fs');
const path = require('path');

function buildScreenshotFilename(pageTitle = '', now = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  const slug = String(pageTitle || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  return slug ? `nexa-${slug}-${stamp}.png` : `nexa-screenshot-${stamp}.png`;
}

function sanitizePngFilename(rawName) {
  const base = path.basename(String(rawName || 'nexa-screenshot.png'))
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '_')
    .trim();
  const clean = base || 'nexa-screenshot.png';
  return clean.toLowerCase().endsWith('.png') ? clean : `${clean}.png`;
}

function resolveUniqueFilePath(dir, filename) {
  const safe = sanitizePngFilename(filename);
  const ext = path.extname(safe);
  const stem = safe.slice(0, -ext.length);
  let candidate = path.join(dir, safe);
  let counter = 1;
  while (fs.existsSync(candidate)) {
    candidate = path.join(dir, `${stem}-${counter}${ext}`);
    counter++;
  }
  return candidate;
}

function decodePngDataUrl(dataUrl, nativeImage) {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/png;base64,')) {
    throw new Error('Format gambar screenshot tidak valid.');
  }
  if (nativeImage && typeof nativeImage.createFromDataURL === 'function') {
    const img = nativeImage.createFromDataURL(dataUrl);
    if (!img || (typeof img.isEmpty === 'function' && img.isEmpty())) {
      throw new Error('Gambar screenshot kosong.');
    }
    return { img, buffer: img.toPNG() };
  }
  const base64 = dataUrl.slice('data:image/png;base64,'.length);
  const buffer = Buffer.from(base64, 'base64');
  if (!buffer.length) throw new Error('Gambar screenshot kosong.');
  return { img: null, buffer };
}

function normalizeCaptureRect(rect) {
  if (!rect || typeof rect !== 'object') return null;
  const x = Math.max(0, Math.round(Number(rect.x) || 0));
  const y = Math.max(0, Math.round(Number(rect.y) || 0));
  const width = Math.round(Number(rect.width) || 0);
  const height = Math.round(Number(rect.height) || 0);
  if (width < 4 || height < 4) return null;
  return { x, y, width, height };
}

function resolveTargetWebContents({ mode = 'page', webContentsId = null, webContentsModule, mainWindow } = {}) {
  let target = null;
  if (mode === 'window') {
    target = mainWindow && !mainWindow.isDestroyed() ? mainWindow.webContents : null;
  } else {
    if (Number.isInteger(webContentsId) && webContentsModule && typeof webContentsModule.fromId === 'function') {
      const guest = webContentsModule.fromId(webContentsId);
      if (guest && (!guest.isDestroyed || !guest.isDestroyed())) {
        target = guest;
      }
    }
    if (!target && mainWindow && !mainWindow.isDestroyed()) {
      target = mainWindow.webContents;
    }
  }
  return target;
}

async function captureTarget({
  mode = 'page',
  webContentsId = null,
  pageTitle = '',
  rect = null,
  webContentsModule,
  mainWindow,
  clipboard
} = {}) {
  const target = resolveTargetWebContents({ mode, webContentsId, webContentsModule, mainWindow });

  if (!target || typeof target.capturePage !== 'function') {
    return { ok: false, error: 'Tidak ada halaman aktif yang bisa ditangkap.' };
  }

  const normalizedRect = normalizeCaptureRect(rect);
  const image = normalizedRect ? await target.capturePage(normalizedRect) : await target.capturePage();
  if (!image || (typeof image.isEmpty === 'function' && image.isEmpty())) {
    return { ok: false, error: 'Tangkapan layar kosong. Tunggu halaman selesai dimuat.' };
  }

  let copiedToClipboard = false;
  if (clipboard && typeof clipboard.writeImage === 'function') {
    try {
      clipboard.writeImage(image);
      copiedToClipboard = true;
    } catch {
      copiedToClipboard = false;
    }
  }

  const size = typeof image.getSize === 'function' ? image.getSize() : { width: 0, height: 0 };
  return {
    ok: true,
    mode: normalizedRect ? 'area' : mode,
    dataUrl: image.toDataURL(),
    width: size.width || 0,
    height: size.height || 0,
    copiedToClipboard,
    suggestedFilename: buildScreenshotFilename(pageTitle)
  };
}

function sanitizeExportFilename(rawName, ext = '.pdf', fallback = 'nexa-page') {
  const slug = String(rawName || '')
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '_')
    .trim()
    .slice(0, 64);
  const stem = slug || fallback;
  return stem.toLowerCase().endsWith(ext) ? stem : `${stem}${ext}`;
}

function printPageTarget({ webContentsId = null, webContentsModule, mainWindow } = {}) {
  const target = resolveTargetWebContents({ mode: 'page', webContentsId, webContentsModule, mainWindow });
  if (!target || typeof target.print !== 'function') {
    return { ok: false, error: 'Tidak ada halaman aktif untuk dicetak.' };
  }
  target.print({ silent: false, printBackground: true });
  return { ok: true };
}

async function printTargetToPdf({
  webContentsId = null,
  pageTitle = '',
  downloadsDir,
  webContentsModule,
  mainWindow,
  dialog
} = {}) {
  const target = resolveTargetWebContents({ mode: 'page', webContentsId, webContentsModule, mainWindow });
  if (!target || typeof target.printToPDF !== 'function') {
    return { ok: false, error: 'Tidak ada halaman aktif untuk diekspor ke PDF.' };
  }
  const safeName = sanitizeExportFilename(pageTitle, '.pdf', 'nexa-halaman');
  const defaultPath = downloadsDir ? path.join(downloadsDir, safeName) : safeName;
  const result = await dialog.showSaveDialog(mainWindow, {
    title: 'Simpan Halaman sebagai PDF',
    defaultPath,
    filters: [{ name: 'PDF Document', extensions: ['pdf'] }]
  });
  if (result.canceled || !result.filePath) {
    return { canceled: true };
  }
  const pdfBuffer = await target.printToPDF({ printBackground: true, preferCSSPageSize: true });
  fs.writeFileSync(result.filePath, pdfBuffer);
  return { ok: true, filePath: result.filePath, filename: path.basename(result.filePath) };
}

async function saveTargetPageHtml({
  webContentsId = null,
  pageTitle = '',
  downloadsDir,
  webContentsModule,
  mainWindow,
  dialog
} = {}) {
  const target = resolveTargetWebContents({ mode: 'page', webContentsId, webContentsModule, mainWindow });
  if (!target || typeof target.savePage !== 'function') {
    return { ok: false, error: 'Tidak ada halaman aktif untuk disimpan.' };
  }
  const safeName = sanitizeExportFilename(pageTitle, '.html', 'nexa-halaman');
  const defaultPath = downloadsDir ? path.join(downloadsDir, safeName) : safeName;
  const result = await dialog.showSaveDialog(mainWindow, {
    title: 'Simpan Halaman Sebagai...',
    defaultPath,
    filters: [{ name: 'Halaman Web Lengkap (HTML)', extensions: ['html', 'htm'] }]
  });
  if (result.canceled || !result.filePath) {
    return { canceled: true };
  }
  await target.savePage(result.filePath, 'HTMLComplete');
  return { ok: true, filePath: result.filePath, filename: path.basename(result.filePath) };
}

function saveScreenshotToDownloads({ dataUrl, filename, downloadsDir, nativeImage } = {}) {
  if (!downloadsDir) throw new Error('Folder unduhan tidak tersedia.');
  const { buffer } = decodePngDataUrl(dataUrl, nativeImage);
  fs.mkdirSync(downloadsDir, { recursive: true });
  const filePath = resolveUniqueFilePath(downloadsDir, filename || buildScreenshotFilename());
  fs.writeFileSync(filePath, buffer);
  return { ok: true, filePath, filename: path.basename(filePath) };
}

async function saveScreenshotAs({ dataUrl, filename, downloadsDir, dialog, mainWindow, nativeImage } = {}) {
  const { buffer } = decodePngDataUrl(dataUrl, nativeImage);
  const safeName = sanitizePngFilename(filename || buildScreenshotFilename());
  const defaultPath = downloadsDir ? path.join(downloadsDir, safeName) : safeName;
  const result = await dialog.showSaveDialog(mainWindow, {
    title: 'Simpan Screenshot (PNG)',
    defaultPath,
    filters: [{ name: 'PNG Image', extensions: ['png'] }]
  });
  if (result.canceled || !result.filePath) {
    return { canceled: true };
  }
  fs.writeFileSync(result.filePath, buffer);
  return { ok: true, filePath: result.filePath, filename: path.basename(result.filePath) };
}

function copyScreenshotDataUrl({ dataUrl, clipboard, nativeImage } = {}) {
  if (!clipboard || typeof clipboard.writeImage !== 'function') {
    return { ok: false, error: 'Clipboard tidak tersedia.' };
  }
  const { img } = decodePngDataUrl(dataUrl, nativeImage);
  if (!img) return { ok: false, error: 'Gagal memproses gambar untuk clipboard.' };
  clipboard.writeImage(img);
  return { ok: true };
}

module.exports = {
  buildScreenshotFilename,
  sanitizePngFilename,
  normalizeCaptureRect,
  captureTarget,
  saveScreenshotToDownloads,
  saveScreenshotAs,
  copyScreenshotDataUrl,
  printPageTarget,
  printTargetToPdf,
  saveTargetPageHtml
};
