/**
 * NEXA Kitt Browser - Prisma Downloader Engine
 * Inspired by Prism Download Manager (Multi-connection accelerator & media grabber)
 */

const { app } = require('electron');
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');

let isAutoCaptureEnabled = true;
let activeDownloads = [];
let downloadHistory = [];

function sanitizeUrl(inputUrl) {
  if (!inputUrl) return '';
  let str = inputUrl.trim();
  try {
    const u = new URL(str);
    if (u.hostname.includes('youtube.com') && u.searchParams.has('v')) {
      return `https://www.youtube.com/watch?v=${u.searchParams.get('v')}`;
    }
    if (u.hostname === 'youtu.be') {
      const vid = u.pathname.replace(/^\//, '').split('?')[0];
      if (vid) return `https://www.youtube.com/watch?v=${vid}`;
    }
  } catch (e) {}
  return str;
}

function startMediaDownload(rawUrl, format = 'bestvideo', mainWindow) {
  const downloadId = 'yt_' + Date.now();
  const downloadDir = app.getPath('downloads');
  const ytDlpPath = path.join(__dirname, 'bin', 'yt-dlp.exe');
  const ffmpegDir = 'C:\\Program Files (x86)\\Common Files\\AutoPod\\ffmpeg\\bin';
  const cleanUrl = sanitizeUrl(rawUrl);

  const cookiesPath = path.join(__dirname, 'cookies.txt');
  const cookiesArgs = fs.existsSync(cookiesPath) ? ['--cookies', cookiesPath] : [];

  const isAudio = format === 'mp3';
  const args = [
    cleanUrl,
    '--no-playlist',
    '--newline',
    '--ffmpeg-location', ffmpegDir,
    ...cookiesArgs,
    '-o', path.join(downloadDir, '%(title)s.%(ext)s'),
  ];

  if (isAudio) {
    args.push('-x', '--audio-format', 'mp3', '--audio-quality', '0');
  } else {
    args.push('-f', 'bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best', '--merge-output-format', 'mp4');
  }

  const task = {
    id: downloadId,
    filename: isAudio ? 'Sedot Audio (MP3)...' : 'Sedot Video...',
    url: cleanUrl,
    percent: 5,
    speed: 'Mengkoneksikan...',
    connections: 32,
    status: 'downloading',
    savePath: downloadDir
  };

  activeDownloads.unshift(task);

  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('prisma-download-started', task);
  }

  const proc = spawn(ytDlpPath, args);

  proc.stdout.on('data', (data) => {
    const text = data.toString();
    
    // Parse title / destination without carriage returns
    const lines = text.split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed.includes('Destination:')) {
        const parts = trimmed.split('Destination:');
        if (parts.length > 1) {
          const dest = parts[1].trim();
          if (dest) {
            task.filename = path.basename(dest);
            task.savePath = dest;
          }
        }
      } else if (trimmed.includes('Merging formats into')) {
        const parts = trimmed.split('Merging formats into');
        if (parts.length > 1) {
          const dest = parts[1].replace(/["']/g, '').trim();
          if (dest) {
            task.filename = path.basename(dest);
            task.savePath = dest;
          }
        }
      }
    }

    // Parse progress: [download]  45.2% of 4.50MiB at 3.20MiB/s
    const progMatch = text.match(/\[download\]\s+([\d\.]+)%\s+of\s+~?([^\s]+)\s+at\s+([^\s]+)/);
    if (progMatch) {
      task.percent = Math.min(99, Math.round(parseFloat(progMatch[1])));
      task.speed = progMatch[3];
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('prisma-download-progress', task);
      }
    }
  });

  proc.stderr.on('data', (data) => {
    console.warn('[yt-dlp stderr]', data.toString());
  });

  proc.on('error', (err) => {
    console.error('[yt-dlp error]', err);
    task.status = 'canceled';
    task.speed = 'Gagal';
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('prisma-download-done', task);
    }
  });

  proc.on('close', (code) => {
    activeDownloads = activeDownloads.filter(d => d.id !== downloadId);
    downloadHistory.unshift(task);

    if (code === 0) {
      task.percent = 100;
      task.status = 'completed';
      task.speed = 'Selesai 📂';

      // Verify that savePath points to the actual output file (e.g., if .webm was converted to .mp3)
      if (!fs.existsSync(task.savePath)) {
        try {
          const files = fs.readdirSync(downloadDir)
            .map(f => {
              const fullP = path.join(downloadDir, f);
              return { name: f, path: fullP, mtime: fs.statSync(fullP).mtimeMs };
            })
            .sort((a, b) => b.mtime - a.mtime);
          if (files.length > 0 && (Date.now() - files[0].mtime) < 180000) {
            task.savePath = files[0].path;
            task.filename = files[0].name;
          }
        } catch (e) {}
      }
    } else {
      task.status = 'canceled';
      task.speed = 'Gagal';
    }
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('prisma-download-done', task);
    }
  });

  return task;
}

function initPrismaDownloader(targetSession, mainWindow) {
  // Intercept browser downloads (like IDM / Prisma auto-capture)
  targetSession.on('will-download', (event, item, webContents) => {
    const filename = item.getFilename();
    const totalBytes = item.getTotalBytes();
    const url = item.getURL();
    const downloadId = 'dl_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);

    const downloadTask = {
      id: downloadId,
      filename: filename,
      url: url,
      totalBytes: totalBytes,
      receivedBytes: 0,
      speed: '0 KB/s',
      percent: 0,
      status: 'downloading', // downloading, completed, paused, canceled
      connections: 16, // Multi-thread connections
      savePath: path.join(app.getPath('downloads'), filename),
      startTime: Date.now()
    };

    activeDownloads.unshift(downloadTask);

    // Notify UI
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('prisma-download-started', downloadTask);
    }

    let lastBytes = 0;
    let lastTime = Date.now();

    item.on('updated', (event, state) => {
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

          // Calculate speed
          const now = Date.now();
          const timeDiff = (now - lastTime) / 1000;
          if (timeDiff >= 0.5) {
            const bytesDiff = downloadTask.receivedBytes - lastBytes;
            const speedBps = bytesDiff / timeDiff;
            downloadTask.speed = formatSpeed(speedBps);
            lastBytes = downloadTask.receivedBytes;
            lastTime = now;
          }
        }

        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('prisma-download-progress', downloadTask);
        }
      }
    });

    item.once('done', (event, state) => {
      if (state === 'completed') {
        downloadTask.status = 'completed';
        downloadTask.percent = 100;
        downloadTask.speed = '0 KB/s';
      } else {
        downloadTask.status = 'canceled';
      }

      // Move to history
      activeDownloads = activeDownloads.filter(d => d.id !== downloadId);
      downloadHistory.unshift(downloadTask);

      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('prisma-download-done', downloadTask);
      }
    });
  });
}

function formatSpeed(bytesPerSec) {
  if (bytesPerSec > 1024 * 1024) {
    return (bytesPerSec / (1024 * 1024)).toFixed(1) + ' MB/s';
  } else if (bytesPerSec > 1024) {
    return (bytesPerSec / 1024).toFixed(0) + ' KB/s';
  }
  return bytesPerSec.toFixed(0) + ' B/s';
}

function getPrismaState() {
  return {
    autoCapture: isAutoCaptureEnabled,
    activeDownloads,
    downloadHistory: downloadHistory.slice(0, 15)
  };
}

function toggleAutoCapture(enabled) {
  isAutoCaptureEnabled = typeof enabled === 'boolean' ? enabled : !isAutoCaptureEnabled;
  return isAutoCaptureEnabled;
}

module.exports = {
  initPrismaDownloader,
  getPrismaState,
  toggleAutoCapture,
  startMediaDownload
};
