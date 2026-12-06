/**
 * NEXA Kitt Browser - Site Permissions, Screen Capture (getDisplayMedia) & External Protocol Manager
 * Provides Chrome-parity web permissions (camera, mic, notifications, geolocation, clipboard,
 * fullscreen, display-capture) with per-origin persistence and safe external protocol handling.
 */

const fs = require('fs');
const path = require('path');

const AUTO_ALLOW_PERMISSIONS = new Set([
  'fullscreen',
  'clipboard-sanitized-write',
  'mediaKeySystem',
  'pointerLock'
]);

const PROMPTABLE_PERMISSIONS = new Set([
  'media',
  'audioCapture',
  'videoCapture',
  'notifications',
  'geolocation',
  'clipboard-read',
  'display-capture',
  'midi',
  'midiSysex',
  'speaker-selection',
  'window-management',
  'openExternal'
]);

const ALLOWED_EXTERNAL_PROTOCOLS = new Set([
  'mailto:',
  'tel:',
  'tg:',
  'whatsapp:',
  'zoommtg:',
  'msteams:',
  'vscode:',
  'discord:',
  'slack:',
  'magnet:',
  'spotify:'
]);

const PERMISSION_LABELS_ID = {
  media: 'Kamera & Mikrofon',
  audioCapture: 'Mikrofon',
  videoCapture: 'Kamera',
  notifications: 'Notifikasi',
  geolocation: 'Lokasi (GPS)',
  'clipboard-read': 'Baca Clipboard',
  'display-capture': 'Berbagi Layar',
  midi: 'Perangkat MIDI',
  midiSysex: 'Perangkat MIDI (SysEx)',
  'speaker-selection': 'Pilihan Output Audio',
  'window-management': 'Pengelolaan Jendela',
  openExternal: 'Buka Aplikasi Eksternal'
};

let permissionsFilePath = null;
let storedPermissions = {}; // { origin: { permission: 'allow' | 'deny' } }
let requestCounter = 0;
const pendingRequests = new Map();
const attachedSessions = new WeakSet();
const ephemeralDecisions = new WeakMap(); // session -> { origin: { permission: 'allow' | 'deny' } }

function extractOrigin(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.origin;
    }
    return parsed.protocol;
  } catch {
    return '';
  }
}

function isAllowedExternalProtocol(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    const parsed = new URL(rawUrl);
    return ALLOWED_EXTERNAL_PROTOCOLS.has(parsed.protocol.toLowerCase());
  } catch {
    return false;
  }
}

function getPermissionLabel(permission, details = {}) {
  if (permission === 'media' && Array.isArray(details.mediaTypes)) {
    const hasAudio = details.mediaTypes.includes('audio');
    const hasVideo = details.mediaTypes.includes('video');
    if (hasAudio && hasVideo) return 'Kamera & Mikrofon';
    if (hasVideo) return 'Kamera';
    if (hasAudio) return 'Mikrofon';
  }
  return PERMISSION_LABELS_ID[permission] || permission;
}

function initPermissionsManager(userDataDir) {
  permissionsFilePath = userDataDir ? path.join(userDataDir, 'site-permissions.json') : null;
  storedPermissions = {};
  if (permissionsFilePath && fs.existsSync(permissionsFilePath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(permissionsFilePath, 'utf8'));
      if (parsed && typeof parsed === 'object') {
        storedPermissions = parsed;
      }
    } catch (err) {
      console.warn('[NEXA Permissions] Failed to read permissions file:', err.message);
    }
  }
  return getAllSitePermissions();
}

function persistPermissions() {
  if (!permissionsFilePath) return;
  try {
    fs.mkdirSync(path.dirname(permissionsFilePath), { recursive: true });
    fs.writeFileSync(permissionsFilePath, JSON.stringify(storedPermissions, null, 2), 'utf8');
  } catch (err) {
    console.warn('[NEXA Permissions] Failed to save permissions file:', err.message);
  }
}

function isEphemeralSession(targetSession) {
  if (!targetSession) return false;
  if (typeof targetSession.isPersistent === 'function') {
    return !targetSession.isPersistent();
  }
  return Boolean(targetSession.__incognito);
}

function getDecision(targetSession, origin, permission) {
  if (!origin) return null;
  if (isEphemeralSession(targetSession)) {
    const mem = ephemeralDecisions.get(targetSession);
    return mem?.[origin]?.[permission] || null;
  }
  return storedPermissions?.[origin]?.[permission] || null;
}

function saveDecision(targetSession, origin, permission, decision) {
  if (!origin || (decision !== 'allow' && decision !== 'deny')) return;
  if (isEphemeralSession(targetSession)) {
    let mem = ephemeralDecisions.get(targetSession);
    if (!mem) {
      mem = {};
      ephemeralDecisions.set(targetSession, mem);
    }
    if (!mem[origin]) mem[origin] = {};
    mem[origin][permission] = decision;
    return;
  }
  if (!storedPermissions[origin]) storedPermissions[origin] = {};
  storedPermissions[origin][permission] = decision;
  persistPermissions();
}

function getAllSitePermissions() {
  return JSON.parse(JSON.stringify(storedPermissions));
}

function clearSitePermission(origin, permission = null) {
  if (!origin) {
    storedPermissions = {};
    persistPermissions();
    return true;
  }
  if (!storedPermissions[origin]) return false;
  if (permission) {
    delete storedPermissions[origin][permission];
    if (Object.keys(storedPermissions[origin]).length === 0) {
      delete storedPermissions[origin];
    }
  } else {
    delete storedPermissions[origin];
  }
  persistPermissions();
  return true;
}

function resolvePermissionPrompt(requestId, { allow = false, remember = true } = {}) {
  const entry = pendingRequests.get(requestId);
  if (!entry) return false;
  pendingRequests.delete(requestId);
  if (entry.timeoutId) clearTimeout(entry.timeoutId);

  if (remember && entry.origin) {
    saveDecision(entry.session, entry.origin, entry.permission, allow ? 'allow' : 'deny');
  }
  try {
    entry.callback(Boolean(allow));
  } catch {}
  return true;
}

function attachPermissionsToSession(targetSession, deps = {}) {
  if (!targetSession || attachedSessions.has(targetSession)) return false;
  attachedSessions.add(targetSession);

  const { sendToMain, desktopCapturer, promptTimeoutMs = 30000 } = deps;

  if (typeof targetSession.setPermissionCheckHandler === 'function') {
    targetSession.setPermissionCheckHandler((webContents, permission, requestingOrigin) => {
      if (AUTO_ALLOW_PERMISSIONS.has(permission)) return true;
      const origin = extractOrigin(requestingOrigin || (webContents?.getURL ? webContents.getURL() : ''));
      const saved = getDecision(targetSession, origin, permission);
      if (saved === 'allow') return true;
      if (saved === 'deny') return false;
      return PROMPTABLE_PERMISSIONS.has(permission);
    });
  }

  if (typeof targetSession.setPermissionRequestHandler === 'function') {
    targetSession.setPermissionRequestHandler((webContents, permission, callback, details = {}) => {
      if (AUTO_ALLOW_PERMISSIONS.has(permission)) {
        return callback(true);
      }

      const rawUrl = details.requestingUrl || (webContents?.getURL ? webContents.getURL() : '');
      const origin = extractOrigin(rawUrl);

      const saved = getDecision(targetSession, origin, permission);
      if (saved === 'allow') return callback(true);
      if (saved === 'deny') return callback(false);

      if (!PROMPTABLE_PERMISSIONS.has(permission) || typeof sendToMain !== 'function') {
        return callback(false);
      }

      requestCounter++;
      const requestId = `perm_${Date.now()}_${requestCounter}`;
      const timeoutId = setTimeout(() => {
        if (pendingRequests.has(requestId)) {
          pendingRequests.delete(requestId);
          try {
            callback(false);
          } catch {}
        }
      }, promptTimeoutMs);

      pendingRequests.set(requestId, {
        session: targetSession,
        origin,
        permission,
        callback,
        timeoutId
      });

      sendToMain('permission-prompt', {
        requestId,
        origin: origin || 'Situs ini',
        permission,
        label: getPermissionLabel(permission, details),
        isIncognito: isEphemeralSession(targetSession)
      });
    });
  }

  // Enable web-based screen sharing & screenshot web apps (navigator.mediaDevices.getDisplayMedia)
  if (typeof targetSession.setDisplayMediaRequestHandler === 'function' && desktopCapturer) {
    targetSession.setDisplayMediaRequestHandler(async (request, callback) => {
      try {
        const origin = extractOrigin(request.frame?.url || '');
        const saved = getDecision(targetSession, origin, 'display-capture');
        if (saved === 'deny') {
          return callback({});
        }
        const sources = await desktopCapturer.getSources({ types: ['screen', 'window'] });
        if (!sources || sources.length === 0) {
          return callback({});
        }
        callback({ video: sources[0] });
      } catch (err) {
        console.warn('[NEXA Permissions] Display media capture error:', err.message);
        callback({});
      }
    });
  }

  return true;
}

module.exports = {
  AUTO_ALLOW_PERMISSIONS,
  PROMPTABLE_PERMISSIONS,
  ALLOWED_EXTERNAL_PROTOCOLS,
  extractOrigin,
  isAllowedExternalProtocol,
  getPermissionLabel,
  initPermissionsManager,
  getAllSitePermissions,
  clearSitePermission,
  resolvePermissionPrompt,
  attachPermissionsToSession
};
