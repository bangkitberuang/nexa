/**
 * NEXA Kitt Browser - Prisma Downloader Engine
 * Real Multi-Connection HTTP Range Downloader + Cross-Platform yt-dlp Media Grabber
 */

const path = require('path');
const fs = require('fs');
const http = require('http');
const https = require('https');
const { spawn } = require('child_process');

let isAutoCaptureEnabled = true;
let activeDownloads = [];
let downloadHistory = [];
const activeControllers = new Map();
const attachedSessions = new Set();

function sanitizeUrl(inputUrl) {
  if (!inputUrl) return '';
  const str = String(inputUrl).trim();
  try {
    const u = new URL(str);
    if (u.hostname.includes('youtube.com') && u.searchParams.has('v')) {
      return `https://www.youtube.com/watch?v=${u.searchParams.get('v')}`;
    }
    if (u.hostname === 'youtu.be') {
      const vid = u.pathname.replace(/^\//, '').split('?')[0];
      if (vid) return `https://www.youtube.com/watch?v=${vid}`;
    }
  } catch {
    // ignore malformed URL
  }
  return str;
}

function sanitizeFilename(name, fallback = 'download.bin') {
  const base = path.basename(String(name || fallback)).replace(/[<>:"/\\|?*\x00-\x1F]/g, '_').trim();
  return base || fallback;
}

function getUniqueFilePath(dir, filename) {
  const safeName = sanitizeFilename(filename);
  const ext = path.extname(safeName);
  const stem = ext ? safeName.slice(0, -ext.length) : safeName;
  let candidate = path.join(dir, safeName);
  let counter = 1;
  while (fs.existsSync(candidate)) {
    candidate = path.join(dir, `${stem} (${counter})${ext}`);
    counter++;
  }
  return candidate;
}

function formatSpeed(bytesPerSec) {
  if (!Number.isFinite(bytesPerSec) || bytesPerSec <= 0) return '0 B/s';
  if (bytesPerSec >= 1024 * 1024) {
    return (bytesPerSec / (1024 * 1024)).toFixed(1) + ' MB/s';
  }
  if (bytesPerSec >= 1024) {
    return (bytesPerSec / 1024).toFixed(0) + ' KB/s';
  }
  return bytesPerSec.toFixed(0) + ' B/s';
}

function findBinary(binaryName, localBinDir) {
  const exeName = process.platform === 'win32' ? `${binaryName}.exe` : binaryName;
  if (localBinDir) {
    const localCandidate = path.join(localBinDir, exeName);
    if (fs.existsSync(localCandidate)) return localCandidate;
  }
  const pathDirs = (process.env.PATH || '').split(path.delimiter).filter(Boolean);
  for (const dir of pathDirs) {
    const full = path.join(dir, exeName);
    if (fs.existsSync(full)) return full;
  }
  return null;
}

function computeByteRanges(totalBytes, maxConnections = 8, minChunkSize = 256 * 1024) {
  if (!Number.isFinite(totalBytes) || totalBytes <= 0) return [];
  if (totalBytes < minChunkSize * 2 || maxConnections <= 1) {
    return [{ index: 0, start: 0, end: totalBytes - 1 }];
  }
  const count = Math.min(maxConnections, Math.floor(totalBytes / minChunkSize));
  const chunkSize = Math.floor(totalBytes / count);
  const ranges = [];
  for (let i = 0; i < count; i++) {
    const start = i * chunkSize;
    const end = i === count - 1 ? totalBytes - 1 : (i + 1) * chunkSize - 1;
    ranges.push({ index: i, start, end });
  }
  return ranges;
}

function emitTaskEvent(mainWindow, channel, task) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, { ...task });
  }
}

function finalizeTask(task, status, mainWindow) {
  task.status = status;
  activeControllers.delete(task.id);
  activeDownloads = activeDownloads.filter((d) => d.id !== task.id);
  downloadHistory.unshift({ ...task });
  if (downloadHistory.length > 50) downloadHistory = downloadHistory.slice(0, 50);
  emitTaskEvent(mainWindow, 'prisma-download-done', task);
}

function probeHttpResource(targetUrl, signal, maxRedirects = 5) {
  return new Promise((resolve, reject) => {
    if (maxRedirects < 0) return reject(new Error('Terlalu banyak pengalihan (redirect).'));
    let parsed;
    try {
      parsed = new URL(targetUrl);
    } catch {
      return reject(new Error('URL tidak valid.'));
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return reject(new Error('Hanya URL http:// atau https:// yang didukung.'));
    }

    const client = parsed.protocol === 'https:' ? https : http;
    const req = client.request(
      parsed,
      { method: 'HEAD', signal, headers: { 'User-Agent': 'NEXA-Kitt-Prisma/2.0' } },
      (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          res.resume();
          const nextUrl = new URL(res.headers.location, parsed).toString();
          return resolve(probeHttpResource(nextUrl, signal, maxRedirects - 1));
        }
        res.resume();
        const totalBytes = parseInt(res.headers['content-length'] || '0', 10) || 0;
        const acceptRanges = String(res.headers['accept-ranges'] || '').toLowerCase() === 'bytes';
        const disposition = String(res.headers['content-disposition'] || '');
        const match = disposition.match(/filename\*?=(?:UTF-8'')?"?([^";\n]+)"?/i);
        const headerName = match ? decodeURIComponent(match[1].trim()) : null;
        const urlName = path.basename(parsed.pathname) || 'download.bin';
        resolve({
          finalUrl: parsed.toString(),
          statusCode: res.statusCode,
          totalBytes,
          acceptRanges,
          filename: sanitizeFilename(headerName || urlName)
        });
      }
    );

    req.on('error', reject);
    req.end();
  });
}

function fetchStreamRange(targetUrl, rangeHeader, signal, onChunk, maxRedirects = 5) {
  return new Promise((resolve, reject) => {
    if (maxRedirects < 0) return reject(new Error('Terlalu banyak redirect.'));
    const parsed = new URL(targetUrl);
    const client = parsed.protocol === 'https:' ? https : http;
    const headers = { 'User-Agent': 'NEXA-Kitt-Prisma/2.0' };
    if (rangeHeader) headers.Range = rangeHeader;

    const req = client.request(parsed, { method: 'GET', signal, headers }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        const nextUrl = new URL(res.headers.location, parsed).toString();
        return resolve(fetchStreamRange(nextUrl, rangeHeader, signal, onChunk, maxRedirects - 1));
      }
      if (res.statusCode >= 400) {
        res.resume();
        return reject(new Error(`HTTP ${res.statusCode}`));
      }
      res.on('data', (chunk) => onChunk(chunk));
      res.on('end', () => resolve());
      res.on('error', reject);
    });
    req.on('error', reject);
    req.end();
  });
}

async function startDirectDownload(rawUrl, mainWindow, options = {}) {
  const cleanUrl = String(rawUrl || '').trim();
  const downloadDir = options.downloadDir;
  if (!downloadDir) throw new Error('downloadDir wajib disediakan.');

  let parsed;
  try {
    parsed = new URL(cleanUrl);
  } catch {
    throw new Error('URL unduhan tidak valid.');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Hanya mendukung protokol http:// atau https://.');
  }

  const downloadId = 'direct_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
  const controller = new AbortController();

  const task = {
    id: downloadId,
    filename: sanitizeFilename(path.basename(parsed.pathname) || 'download.bin'),
    url: cleanUrl,
    totalBytes: 0,
    receivedBytes: 0,
    percent: 0,
    speed: 'Menghubungkan...',
    connections: 1,
    status: 'downloading',
    savePath: downloadDir,
    errorMessage: null,
    startTime: Date.now()
  };

  activeDownloads.unshift(task);
  activeControllers.set(downloadId, () => controller.abort());
  emitTaskEvent(mainWindow, 'prisma-download-started', task);

  (async () => {
    let fileHandle = null;
    try {
      let probe;
      try {
        probe = await probeHttpResource(cleanUrl, controller.signal);
      } catch {
        probe = {
          finalUrl: cleanUrl,
          totalBytes: 0,
          acceptRanges: false,
          filename: task.filename
        };
      }

      task.filename = probe.filename || task.filename;
      task.totalBytes = probe.totalBytes || 0;
      const finalPath = getUniqueFilePath(downloadDir, task.filename);
      task.savePath = finalPath;
      task.filename = path.basename(finalPath);

      const maxConn = Math.min(Math.max(Number(options.connections) || 8, 1), 16);
      const ranges =
        probe.acceptRanges && task.totalBytes > 0
          ? computeByteRanges(task.totalBytes, maxConn)
          : [{ index: 0, start: 0, end: null }];

      task.connections = ranges.length;
      emitTaskEvent(mainWindow, 'prisma-download-progress', task);

      fileHandle = await fs.promises.open(finalPath, 'w');
      if (task.totalBytes > 0 && ranges.length > 1) {
        await fileHandle.truncate(task.totalBytes);
      }

      let lastBytes = 0;
      let lastTick = Date.now();

      const updateProgress = () => {
        const now = Date.now();
        const elapsed = (now - lastTick) / 1000;
        if (task.totalBytes > 0) {
          task.percent = Math.min(99, Math.round((task.receivedBytes / task.totalBytes) * 100));
        }
        if (elapsed >= 0.4) {
          task.speed = formatSpeed((task.receivedBytes - lastBytes) / elapsed);
          lastBytes = task.receivedBytes;
          lastTick = now;
          emitTaskEvent(mainWindow, 'prisma-download-progress', task);
        }
      };

      if (ranges.length === 1 && ranges[0].end === null) {
        let writeOffset = 0;
        await fetchStreamRange(probe.finalUrl, null, controller.signal, async (chunk) => {
          const offset = writeOffset;
          writeOffset += chunk.length;
          task.receivedBytes += chunk.length;
          await fileHandle.write(chunk, 0, chunk.length, offset);
          updateProgress();
        });
      } else {
        await Promise.all(
          ranges.map(async (r) => {
            let offset = r.start;
            await fetchStreamRange(
              probe.finalUrl,
              `bytes=${r.start}-${r.end}`,
              controller.signal,
              async (chunk) => {
                const pos = offset;
                offset += chunk.length;
                task.receivedBytes += chunk.length;
                await fileHandle.write(chunk, 0, chunk.length, pos);
                updateProgress();
              }
            );
          })
        );
      }

      await fileHandle.close();
      fileHandle = null;
      task.percent = 100;
      task.speed = 'Selesai';
      finalizeTask(task, 'completed', mainWindow);
    } catch (err) {
      if (fileHandle) {
        try {
          await fileHandle.close();
        } catch {}
      }
      if (task.savePath && fs.existsSync(task.savePath) && task.savePath !== downloadDir) {
        try {
          fs.unlinkSync(task.savePath);
        } catch {}
      }
      task.errorMessage = controller.signal.aborted ? 'Dibatalkan pengguna' : err.message;
      task.speed = controller.signal.aborted ? 'Dibatalkan' : 'Gagal';
      finalizeTask(task, 'canceled', mainWindow);
    }
  })();

  return task;
}

function startMediaDownload(rawUrl, format = 'bestvideo', mainWindow, options = {}) {
  const downloadId = 'yt_' + Date.now();
  const downloadDir = options.downloadDir;
  if (!downloadDir) throw new Error('downloadDir wajib disediakan.');

  const localBinDir = options.localBinDir || path.join(__dirname, 'bin');
  const ytDlpPath = findBinary('yt-dlp', localBinDir);
  const ffmpegPath = findBinary('ffmpeg', localBinDir);
  const cleanUrl = sanitizeUrl(rawUrl);
  const isAudio = format === 'mp3';

  const task = {
    id: downloadId,
    filename: isAudio ? 'Sedot Audio (MP3)...' : 'Sedot Video...',
    url: cleanUrl,
    percent: 0,
    speed: ytDlpPath ? 'Menyiapkan yt-dlp...' : 'yt-dlp tidak ditemukan',
    connections: 1,
    status: 'downloading',
    savePath: downloadDir,
    errorMessage: null,
    startTime: Date.now()
  };

  activeDownloads.unshift(task);
  emitTaskEvent(mainWindow, 'prisma-download-started', task);

  if (!ytDlpPath) {
    task.errorMessage =
      'yt-dlp tidak ditemukan di folder bin/ maupun PATH sistem. Pasang yt-dlp untuk mengunduh video/audio.';
    task.speed = 'yt-dlp belum terpasang';
    finalizeTask(task, 'canceled', mainWindow);
    return task;
  }

  const cookiesPath = path.join(__dirname, 'cookies.txt');
  const args = [
    cleanUrl,
    '--no-playlist',
    '--newline',
    ...(ffmpegPath ? ['--ffmpeg-location', path.dirname(ffmpegPath)] : []),
    ...(fs.existsSync(cookiesPath) ? ['--cookies', cookiesPath] : []),
    '-o',
    path.join(downloadDir, '%(title)s.%(ext)s')
  ];

  if (isAudio) {
    args.push('-x', '--audio-format', 'mp3', '--audio-quality', '0');
  } else {
    args.push('-f', 'bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best', '--merge-output-format', 'mp4');
  }

  const proc = spawn(ytDlpPath, args);
  activeControllers.set(downloadId, () => proc.kill('SIGTERM'));

  let lastErrorLine = '';

  proc.stdout.on('data', (data) => {
    const text = data.toString();
    const lines = text.split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed.includes('Destination:')) {
        const dest = trimmed.split('Destination:')[1]?.trim();
        if (dest) {
          task.filename = path.basename(dest);
          task.savePath = dest;
        }
      } else if (trimmed.includes('Merging formats into')) {
        const dest = trimmed.split('Merging formats into')[1]?.replace(/["']/g, '').trim();
        if (dest) {
          task.filename = path.basename(dest);
          task.savePath = dest;
        }
      }
    }

    const progMatch = text.match(/\[download\]\s+([\d.]+)%\s+of\s+~?([^\s]+)\s+at\s+([^\s]+)/);
    if (progMatch) {
      task.percent = Math.min(99, Math.round(parseFloat(progMatch[1])));
      task.speed = progMatch[3];
      emitTaskEvent(mainWindow, 'prisma-download-progress', task);
    }
  });

  proc.stderr.on('data', (data) => {
    const msg = data.toString().trim();
    if (msg) lastErrorLine = msg.split(/\r?\n/).pop();
  });

  proc.on('error', (err) => {
    task.errorMessage = err.message;
    task.speed = 'Gagal';
    finalizeTask(task, 'canceled', mainWindow);
  });

  proc.on('close', (code) => {
    if (code === 0) {
      task.percent = 100;
      task.speed = 'Selesai';
      if (!fs.existsSync(task.savePath)) {
        try {
          const files = fs
            .readdirSync(downloadDir)
            .map((f) => {
              const fullP = path.join(downloadDir, f);
              return { name: f, path: fullP, mtime: fs.statSync(fullP).mtimeMs };
            })
            .sort((a, b) => b.mtime - a.mtime);
          if (files.length > 0 && Date.now() - files[0].mtime < 180000) {
            task.savePath = files[0].path;
            task.filename = files[0].name;
          }
        } catch {}
      }
      finalizeTask(task, 'completed', mainWindow);
    } else {
      task.errorMessage = lastErrorLine || `yt-dlp keluar dengan kode ${code}`;
      task.speed = 'Gagal';
      finalizeTask(task, 'canceled', mainWindow);
    }
  });

  return task;
}

function cancelDownload(downloadId) {
  const cancelFn = activeControllers.get(downloadId);
  if (cancelFn) {
    cancelFn();
    return true;
  }
  return false;
}

function attachPrismaToSession(targetSession, getMainWindow, getDownloadDir) {
  if (!targetSession || attachedSessions.has(targetSession)) return;
  attachedSessions.add(targetSession);

  targetSession.on('will-download', (event, item) => {
    if (!isAutoCaptureEnabled) return;

    const mainWindow = typeof getMainWindow === 'function' ? getMainWindow() : getMainWindow;
    const downloadDir = typeof getDownloadDir === 'function' ? getDownloadDir() : getDownloadDir;
    const filename = sanitizeFilename(item.getFilename());
    const totalBytes = item.getTotalBytes();
    const url = item.getURL();
    const downloadId = 'dl_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
    const savePath = getUniqueFilePath(downloadDir, filename);

    item.setSavePath(savePath);

    const downloadTask = {
      id: downloadId,
      filename: path.basename(savePath),
      url,
      totalBytes,
      receivedBytes: 0,
      speed: '0 KB/s',
      percent: 0,
      status: 'downloading',
      connections: 1,
      savePath,
      errorMessage: null,
      startTime: Date.now()
    };

    activeDownloads.unshift(downloadTask);
    activeControllers.set(downloadId, () => item.cancel());
    emitTaskEvent(mainWindow, 'prisma-download-started', downloadTask);

    let lastBytes = 0;
    let lastTime = Date.now();

    item.on('updated', (ev, state) => {
      if (state === 'interrupted') {
        downloadTask.status = 'paused';
      } else if (state === 'progressing') {
        if (item.isPaused()) {
          downloadTask.status = 'paused';
        } else {
          downloadTask.status = 'downloading';
          downloadTask.receivedBytes = item.getReceivedBytes();
          if (totalBytes > 0) {
            downloadTask.percent = Math.round((downloadTask.receivedBytes / totalBytes) * 100);
          }
          const now = Date.now();
          const timeDiff = (now - lastTime) / 1000;
          if (timeDiff >= 0.4) {
            downloadTask.speed = formatSpeed((downloadTask.receivedBytes - lastBytes) / timeDiff);
            lastBytes = downloadTask.receivedBytes;
            lastTime = now;
          }
        }
        emitTaskEvent(mainWindow, 'prisma-download-progress', downloadTask);
      }
    });

    item.once('done', (ev, state) => {
      if (state === 'completed') {
        downloadTask.percent = 100;
        downloadTask.speed = 'Selesai';
        finalizeTask(downloadTask, 'completed', mainWindow);
      } else {
        downloadTask.errorMessage = state === 'cancelled' ? 'Dibatalkan pengguna' : `Status: ${state}`;
        downloadTask.speed = 'Dibatalkan';
        finalizeTask(downloadTask, 'canceled', mainWindow);
      }
    });
  });
}

function getPrismaState() {
  return {
    autoCapture: isAutoCaptureEnabled,
    ytDlpAvailable: Boolean(findBinary('yt-dlp', path.join(__dirname, 'bin'))),
    activeDownloads: activeDownloads.map((d) => ({ ...d })),
    downloadHistory: downloadHistory.slice(0, 20).map((d) => ({ ...d }))
  };
}

function toggleAutoCapture(enabled) {
  isAutoCaptureEnabled = typeof enabled === 'boolean' ? enabled : !isAutoCaptureEnabled;
  return isAutoCaptureEnabled;
}

function clearDownloadHistory() {
  downloadHistory = [];
  return getPrismaState();
}

module.exports = {
  sanitizeUrl,
  sanitizeFilename,
  computeByteRanges,
  formatSpeed,
  findBinary,
  attachPrismaToSession,
  startDirectDownload,
  startMediaDownload,
  cancelDownload,
  getPrismaState,
  toggleAutoCapture,
  clearDownloadHistory
};
