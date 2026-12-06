/**
 * KittDesk - Side Panel Script
 * Implements PROTOCOL.md v1
 */

// Configuration & Constants
const PROTOCOL_VERSION = 1;
const DEFAULT_PORT = 8765;
const DEFAULT_CHUNK_SIZE = 65536; // 64 KB
const MAX_UNACKED_CHUNKS = 32;
const PING_INTERVAL_MS = 10000;
const PONG_TIMEOUT_MS = 25000;

// State
let ws = null;
let isConnected = false;
let isConnecting = false;
let pingTimer = null;
let pongWatchdog = null;
let lastPongTime = 0;
let connectedDevice = null;

// Active Transfers State
// For sending: { id, file, totalChunks, sentChunks, ackedUpto, resolveAck, cancelled }
let activeSending = null;
// For receiving: Map of transferId -> { id, name, size, mime, sha256, chunkCount, chunks: [], receivedBytes, isDone }
const activeReceivingMap = new Map();

// History List in memory
let transferHistory = [];
let currentFilter = 'all';

// DOM Elements
const statusBar = document.getElementById('statusBar');
const statusDot = document.getElementById('statusDot');
const statusText = document.getElementById('statusText');
const devicePill = document.getElementById('devicePill');
const deviceName = document.getElementById('deviceName');

const toggleSettingsBtn = document.getElementById('toggleSettingsBtn');
const settingsPanel = document.getElementById('settingsPanel');
const ipInput = document.getElementById('ipInput');
const portInput = document.getElementById('portInput');
const tokenInput = document.getElementById('tokenInput');
const genTokenBtn = document.getElementById('genTokenBtn');
const autoConnectCheckbox = document.getElementById('autoConnectCheckbox');
const connectBtn = document.getElementById('connectBtn');
const disconnectBtn = document.getElementById('disconnectBtn');
const showQrBtn = document.getElementById('showQrBtn');
const qrContainer = document.getElementById('qrContainer');
const qrCanvas = document.getElementById('qrCanvas');
const qrTokenLabel = document.getElementById('qrTokenLabel');

const transferBanner = document.getElementById('transferBanner');
const transferFilename = document.getElementById('transferFilename');
const transferPercent = document.getElementById('transferPercent');
const progressBarFill = document.getElementById('progressBarFill');
const transferSize = document.getElementById('transferSize');
const cancelTransferBtn = document.getElementById('cancelTransferBtn');

const dropzone = document.getElementById('dropzone');
const browseFileBtn = document.getElementById('browseFileBtn');
const fileInput = document.getElementById('fileInput');

const textInput = document.getElementById('textInput');
const charCount = document.getElementById('charCount');
const sendTextBtn = document.getElementById('sendTextBtn');

const historyTabs = document.querySelectorAll('.tab-btn');
const clearHistoryBtn = document.getElementById('clearHistoryBtn');
const historyList = document.getElementById('historyList');
const emptyState = document.getElementById('emptyState');
const toastEl = document.getElementById('toast');

// Screen Mirroring DOM Elements (Tahap 2)
const mirrorSection = document.getElementById('mirrorSection');
const mirrorResolutionBadge = document.getElementById('mirrorResolutionBadge');
const screenshotBtn = document.getElementById('screenshotBtn');
const toggleMirrorBtn = document.getElementById('toggleMirrorBtn');
const mirrorCanvasWrapper = document.getElementById('mirrorCanvasWrapper');
const mirrorCanvas = document.getElementById('mirrorCanvas');
const mirrorCtx = mirrorCanvas.getContext('2d');
const mirrorHud = document.getElementById('mirrorHud');
const mirrorFps = document.getElementById('mirrorFps');
const mirrorLatency = document.getElementById('mirrorLatency');
const mirrorPlaceholder = document.getElementById('mirrorPlaceholder');

// Remote Control DOM Elements (Tahap 3)
const mirrorControlBar = document.getElementById('mirrorControlBar');
const toggleRemoteControl = document.getElementById('toggleRemoteControl');
const controlBadge = document.getElementById('controlBadge');
const btnNavBack = document.getElementById('btnNavBack');
const btnNavHome = document.getElementById('btnNavHome');
const btnNavRecents = document.getElementById('btnNavRecents');
const btnNavNotif = document.getElementById('btnNavNotif');

// Screen Mirroring State (Tahap 2)
let isMirroring = false;
let videoDecoder = null;
let currentCodec = 'avc1.42E01F'; // Default AVC Baseline Level 3.1
let screenWidth = 720;
let screenHeight = 1600;
let screenRotation = 0;
let frameCount = 0;
let currentFps = 0;
let fpsTimer = null;
let statsTimer = null;
let estimatedLatencyMs = 28;
let lastFrameArrivedTime = performance.now();
let hasReceivedKeyframe = false;

// Remote Control State (Tahap 3)
let isControlEnabled = false;
let isControlPaused = false;
let isServerControlReady = false;
let isMouseDown = false;
let dragStartX = 0;
let dragStartY = 0;
let dragStartTime = 0;
let longPressTimer = null;
let didTriggerLongPress = false;
const LONG_PRESS_TIMEOUT_MS = 600;
const TAP_DISTANCE_THRESHOLD = 0.02; // in normalized coords (0..1)

// --- Helper Functions ---

function showToast(message, durationMs = 2800) {
  toastEl.textContent = message;
  toastEl.classList.add('show');
  setTimeout(() => {
    toastEl.classList.remove('show');
  }, durationMs);
}

function playNotificationSound(type = 'success') {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    
    if (type === 'success') {
      osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
      osc.frequency.setValueAtTime(880.00, ctx.currentTime + 0.08); // A5
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.25);
    } else {
      osc.frequency.setValueAtTime(329.63, ctx.currentTime); // E4
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.2);
    }
  } catch (e) {
    // Audio context may require prior interaction
  }
}

function formatBytes(bytes, decimals = 1) {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

function formatTime(timestamp) {
  const d = new Date(timestamp);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function generateRandomToken() {
  const arr = new Uint8Array(16);
  crypto.getRandomValues(arr);
  return Array.from(arr, b => b.toString(16).padStart(2, '0')).join('');
}

function sanitizeFilename(filename) {
  return filename.replace(/[/\\:*?"<>|]/g, '_').replace(/\.\./g, '_');
}

// Compute SHA-256 as Hex String
async function computeSha256(arrayBuffer) {
  const hashBuffer = await crypto.subtle.digest('SHA-256', arrayBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

// --- Persistence ---

function hasChromeStorage() {
  return typeof chrome !== 'undefined' && Boolean(chrome.storage && chrome.storage.local);
}

function getStorageItems(keys) {
  return new Promise((resolve) => {
    if (hasChromeStorage()) {
      chrome.storage.local.get(keys, resolve);
      return;
    }
    const result = {};
    for (const key of keys) {
      try {
        const raw = localStorage.getItem(key);
        if (raw !== null) result[key] = JSON.parse(raw);
      } catch {
        // ignore parse errors
      }
    }
    resolve(result);
  });
}

function setStorageItems(items) {
  if (hasChromeStorage()) {
    chrome.storage.local.set(items);
    return;
  }
  for (const [key, val] of Object.entries(items)) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch {
      // ignore storage quota errors
    }
  }
}

async function loadSettings() {
  const data = await getStorageItems([
    'kittdesk_ip', 'kittdesk_port', 'kittdesk_token', 'kittdesk_autoconnect', 'kittdesk_history',
    'deskdrop_ip', 'deskdrop_port', 'deskdrop_token', 'deskdrop_autoconnect', 'deskdrop_history'
  ]);

  const savedIp = data.kittdesk_ip || data.deskdrop_ip;
  const savedPort = data.kittdesk_port || data.deskdrop_port;
  const savedToken = data.kittdesk_token || data.deskdrop_token;
  const savedAuto = data.kittdesk_autoconnect !== undefined ? data.kittdesk_autoconnect : data.deskdrop_autoconnect;
  const savedHistory = data.kittdesk_history || data.deskdrop_history;

  if (savedIp) ipInput.value = savedIp;
  if (savedPort) portInput.value = savedPort;
  else portInput.value = DEFAULT_PORT;

  if (savedToken) {
    tokenInput.value = savedToken;
  } else {
    tokenInput.value = generateRandomToken();
    saveSettings();
  }

  if (savedAuto !== undefined) {
    autoConnectCheckbox.checked = savedAuto;
  }

  if (savedHistory && Array.isArray(savedHistory)) {
    transferHistory = savedHistory;
    renderHistory();
  }

  return data;
}

function saveSettings() {
  setStorageItems({
    kittdesk_ip: ipInput.value.trim(),
    kittdesk_port: portInput.value.trim() || DEFAULT_PORT,
    kittdesk_token: tokenInput.value.trim(),
    kittdesk_autoconnect: autoConnectCheckbox.checked,
    kittdesk_history: transferHistory.slice(0, 50),
    deskdrop_ip: ipInput.value.trim(),
    deskdrop_port: portInput.value.trim() || DEFAULT_PORT,
    deskdrop_token: tokenInput.value.trim(),
    deskdrop_autoconnect: autoConnectCheckbox.checked,
    deskdrop_history: transferHistory.slice(0, 50)
  });
}

// --- WebSocket Connection Management ---

function updateConnectionUI(state) {
  statusDot.className = 'status-dot';
  if (state === 'connected') {
    statusDot.classList.add('connected');
    statusText.textContent = 'Terhubung';
    connectBtn.style.display = 'none';
    disconnectBtn.style.display = 'inline-flex';
    settingsPanel.style.display = 'none'; // collapse settings when connected
    if (connectedDevice) {
      deviceName.textContent = connectedDevice.device || 'HP Android';
      devicePill.style.display = 'flex';
    }
  } else if (state === 'connecting') {
    statusDot.classList.add('connecting');
    statusText.textContent = 'Menghubungkan...';
    connectBtn.disabled = true;
    disconnectBtn.style.display = 'none';
  } else {
    statusText.textContent = 'Terputus';
    connectBtn.disabled = false;
    connectBtn.style.display = 'inline-flex';
    disconnectBtn.style.display = 'none';
    devicePill.style.display = 'none';
    connectedDevice = null;
    isControlEnabled = false;
    isControlPaused = false;
    isServerControlReady = false;
    updateControlUI(false, false, 'disconnected');
  }
}

function connect() {
  const ip = ipInput.value.trim();
  const port = portInput.value.trim() || DEFAULT_PORT;
  const token = tokenInput.value.trim();

  if (!ip) {
    showToast('Silakan masukkan IP HP terlebih dahulu!');
    settingsPanel.style.display = 'block';
    ipInput.focus();
    return;
  }

  if (!token) {
    showToast('Token pairing tidak boleh kosong!');
    settingsPanel.style.display = 'block';
    tokenInput.focus();
    return;
  }

  saveSettings();

  if (ws) {
    try { ws.close(); } catch (e) {}
    ws = null;
  }

  isConnecting = true;
  updateConnectionUI('connecting');

  const wsUrl = `ws://${ip}:${port}/ws`;
  console.log(`Connecting to ${wsUrl}...`);

  try {
    ws = new WebSocket(wsUrl);
    ws.binaryType = 'arraybuffer';
  } catch (err) {
    console.error('WebSocket creation failed:', err);
    isConnecting = false;
    updateConnectionUI('disconnected');
    showToast(`Gagal membuka koneksi ke ${wsUrl}`);
    return;
  }

  ws.onopen = () => {
    console.log('WebSocket connected. Sending hello...');
    // Pesan pertama WAJIB hello sesuai PROTOCOL.md
    const helloMsg = {
      t: 'hello',
      v: PROTOCOL_VERSION,
      token: token,
      client: 'chrome-ext',
      name: 'Laptop'
    };
    sendJson(helloMsg);

    startKeepalive();
  };

  ws.onmessage = (event) => {
    if (typeof event.data === 'string') {
      try {
        const msg = JSON.parse(event.data);
        handleControlMessage(msg);
      } catch (e) {
        console.warn('Invalid JSON message received:', event.data, e);
      }
    } else if (event.data instanceof ArrayBuffer) {
      handleBinaryMessage(event.data);
    }
  };

  ws.onerror = (err) => {
    console.warn('WebSocket error:', err);
  };

  ws.onclose = (event) => {
    console.log('WebSocket closed:', event.code, event.reason);
    stopKeepalive();
    isConnected = false;
    isConnecting = false;
    updateConnectionUI('disconnected');
    
    // Clean active send if any
    if (activeSending) {
      activeSending.cancelled = true;
      hideTransferBanner();
      activeSending = null;
    }

    stopScreenMirroringUI('disconnected');

    if (event.code === 1000) {
      showToast('Koneksi ditutup');
    } else {
      showToast('Koneksi ke HP terputus');
    }
  };
}

function disconnect() {
  stopScreenMirroringUI('disconnected');
  if (ws) {
    try { ws.close(1000, 'User disconnect'); } catch (e) {}
    ws = null;
  }
  stopKeepalive();
  isConnected = false;
  isConnecting = false;
  updateConnectionUI('disconnected');
}

function sendJson(obj) {
  if (!ws || ws.readyState !== WebSocket.OPEN) {
    console.warn('Cannot send JSON: WebSocket is not open');
    return false;
  }
  ws.send(JSON.stringify(obj));
  return true;
}

// Keepalive Ping/Pong according to PROTOCOL.md
function startKeepalive() {
  stopKeepalive();
  lastPongTime = Date.now();

  pingTimer = setInterval(() => {
    if (ws && ws.readyState === WebSocket.OPEN) {
      sendJson({ t: 'ping', ts: Date.now() });
    }
  }, PING_INTERVAL_MS);

  pongWatchdog = setInterval(() => {
    if (Date.now() - lastPongTime > PONG_TIMEOUT_MS) {
      console.warn('Keepalive timeout: no pong received within 25 seconds');
      disconnect();
      if (autoConnectCheckbox.checked) {
        setTimeout(connect, 3000);
      }
    }
  }, 5000);
}

function stopKeepalive() {
  if (pingTimer) clearInterval(pingTimer);
  if (pongWatchdog) clearInterval(pongWatchdog);
  pingTimer = null;
  pongWatchdog = null;
}

// --- Protocol Message Handlers ---

function handleControlMessage(msg) {
  switch (msg.t) {
    case 'hello_ok':
      isConnected = true;
      isConnecting = false;
      connectedDevice = msg;
      updateConnectionUI('connected');
      playNotificationSound('success');
      showToast(`Terhubung ke ${msg.device || 'HP Android'}`);
      if (msg.caps && msg.caps.includes('control')) {
        isServerControlReady = true;
        if (controlBadge) {
          controlBadge.textContent = 'Siap';
          controlBadge.className = 'control-badge';
        }
      }
      break;

    case 'pong':
      lastPongTime = Date.now();
      break;

    case 'error':
      console.error('Server error received:', msg);
      showToast(`Error dari HP: ${msg.msg || msg.code}`);
      if (msg.fatal) {
        disconnect();
      }
      break;

    case 'text':
      handleIncomingText(msg);
      break;

    case 'text_ok':
      // Acknowledged by phone
      console.log('Text acknowledged by phone:', msg.id);
      break;

    case 'file_offer':
      handleIncomingFileOffer(msg);
      break;

    case 'file_accept':
      if (activeSending && activeSending.id === msg.id) {
        console.log('File offer accepted by phone. Starting chunk transfer...');
        startSendingChunks();
      }
      break;

    case 'file_reject':
      if (activeSending && activeSending.id === msg.id) {
        showToast(`HP menolak file: ${msg.code || 'Alasan tidak diketahui'}`);
        cancelActiveSend();
      }
      break;

    case 'file_ack':
      if (activeSending && activeSending.id === msg.id) {
        activeSending.ackedUpto = msg.upto;
        if (activeSending.resolveAck) {
          activeSending.resolveAck();
        }
      }
      break;

    case 'file_done':
      handleIncomingFileDone(msg);
      break;

    case 'file_result':
      if (activeSending && activeSending.id === msg.id) {
        if (msg.ok) {
          playNotificationSound('success');
          showToast(`File "${activeSending.file.name}" berhasil terkirim ke HP!`);
          addHistoryItem({
            type: 'file',
            direction: 'outgoing',
            name: activeSending.file.name,
            size: activeSending.file.size,
            mime: activeSending.file.type,
            status: 'success',
            timestamp: Date.now()
          });
        } else {
          showToast(`Transfer gagal di HP: ${msg.code || 'Error'}`);
          addHistoryItem({
            type: 'file',
            direction: 'outgoing',
            name: activeSending.file.name,
            size: activeSending.file.size,
            status: 'failed',
            timestamp: Date.now()
          });
        }
        hideTransferBanner();
        activeSending = null;
      }
      break;

    case 'file_cancel':
      if (activeSending && activeSending.id === msg.id) {
        showToast('Pengiriman dibatalkan oleh HP');
        cancelActiveSend();
      }
      const rec = activeReceivingMap.get(msg.id);
      if (rec) {
        activeReceivingMap.delete(msg.id);
        hideTransferBanner();
        showToast('Penerimaan file dibatalkan oleh pengirim');
      }
      break;

    // Tahap 2: Mirroring Layar Handlers
    case 'screen_info':
      handleScreenInfo(msg);
      break;

    case 'screen_ended':
      handleScreenEnded(msg);
      break;

    // Tahap 3: Kontrol HP Handlers
    case 'control_state':
      handleControlState(msg);
      break;

    case 'input_result':
      handleInputResult(msg);
      break;

    default:
      console.log('Unknown message received:', msg);
  }
}

// --- Text Transfer ---

function sendTextMessage(text) {
  if (!text || !text.trim()) return;
  if (!isConnected) {
    showToast('Belum terhubung ke HP! Silakan hubungkan terlebih dahulu.');
    settingsPanel.style.display = 'block';
    return;
  }

  const id = 'txt_' + Date.now().toString(36) + '_' + Math.random().toString(36).substr(2, 5);
  const textPayload = text.trim();

  const msg = {
    t: 'text',
    id: id,
    text: textPayload
  };

  sendJson(msg);
  textInput.value = '';
  charCount.textContent = '0 karakter';

  addHistoryItem({
    type: 'text',
    direction: 'outgoing',
    id: id,
    text: textPayload,
    status: 'success',
    timestamp: Date.now()
  });

  showToast('Teks terkirim ke HP');
}

function handleIncomingText(msg) {
  // Balas text_ok sesuai PROTOCOL.md
  sendJson({ t: 'text_ok', id: msg.id });

  playNotificationSound('success');
  
  addHistoryItem({
    type: 'text',
    direction: 'incoming',
    id: msg.id,
    text: msg.text,
    status: 'success',
    timestamp: Date.now()
  });

  showToast('Teks baru diterima dari HP!');

  // Desktop notification if supported
  if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
    chrome.runtime.sendMessage({
      type: 'SHOW_NOTIFICATION',
      title: 'Teks dari HP',
      message: msg.text.length > 60 ? msg.text.substring(0, 57) + '...' : msg.text
    });
  }
}

// --- File Transfer (Laptop -> Phone) ---

async function initiateFileSend(file) {
  if (!file) return;
  if (!isConnected) {
    showToast('Belum terhubung ke HP! Silakan hubungkan terlebih dahulu.');
    settingsPanel.style.display = 'block';
    return;
  }

  if (activeSending) {
    showToast('Masih ada transfer file yang sedang berjalan!');
    return;
  }

  showToast(`Mempersiapkan pengiriman "${file.name}"...`);

  // Read file as ArrayBuffer to compute SHA-256
  const arrayBuffer = await file.arrayBuffer();
  const sha256Hex = await computeSha256(arrayBuffer);

  const transferId = Math.floor(Math.random() * 0x7FFFFFFF) + 1;
  const totalChunks = Math.ceil(file.size / DEFAULT_CHUNK_SIZE) || 1;

  activeSending = {
    id: transferId,
    file: file,
    buffer: arrayBuffer,
    totalChunks: totalChunks,
    sentChunks: 0,
    ackedUpto: -1,
    resolveAck: null,
    cancelled: false
  };

  showTransferBanner(`Mengirim ${file.name}`, file.size);

  const offer = {
    t: 'file_offer',
    id: transferId,
    name: sanitizeFilename(file.name),
    size: file.size,
    mime: file.type || 'application/octet-stream',
    sha256: sha256Hex,
    chunk: DEFAULT_CHUNK_SIZE
  };

  sendJson(offer);
}

async function startSendingChunks() {
  if (!activeSending || activeSending.cancelled) return;

  const { id, buffer, totalChunks } = activeSending;
  const startTime = Date.now();

  for (let chunkIdx = 0; chunkIdx < totalChunks; chunkIdx++) {
    if (!activeSending || activeSending.cancelled) {
      console.log('Sending was cancelled');
      return;
    }

    // Flow control: unacknowledged chunks check
    // "Pengirim tidak boleh melebihi 32 potongan yang belum dikonfirmasi"
    while (chunkIdx - (activeSending.ackedUpto + 1) >= MAX_UNACKED_CHUNKS) {
      if (activeSending.cancelled || !isConnected) return;
      await new Promise((resolve) => {
        activeSending.resolveAck = resolve;
        setTimeout(resolve, 200); // timeout fallback
      });
    }

    const startByte = chunkIdx * DEFAULT_CHUNK_SIZE;
    const endByte = Math.min(startByte + DEFAULT_CHUNK_SIZE, buffer.byteLength);
    const chunkData = new Uint8Array(buffer.slice(startByte, endByte));

    // Build binary frame:
    // byte 0: 0x01
    // byte 1-4: transferId (uint32 BE)
    // byte 5-8: chunkIndex (uint32 BE)
    // byte 9-...: data
    const packet = new Uint8Array(9 + chunkData.byteLength);
    const view = new DataView(packet.buffer);
    packet[0] = 0x01; // file chunk type
    view.setUint32(1, id, false); // big-endian
    view.setUint32(5, chunkIdx, false); // big-endian
    packet.set(chunkData, 9);

    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(packet.buffer);
      activeSending.sentChunks = chunkIdx + 1;
    } else {
      showToast('Koneksi terputus saat mengirim file');
      cancelActiveSend();
      return;
    }

    // Update UI progress
    const bytesSent = endByte;
    const percent = Math.min(100, Math.round((bytesSent / buffer.byteLength) * 100));
    updateTransferProgress(percent, bytesSent, buffer.byteLength);

    // Yield small breathing room for UI / event loop
    if (chunkIdx % 8 === 0) {
      await new Promise(r => setTimeout(r, 0));
    }
  }

  // All chunks sent, send file_done
  console.log(`All ${totalChunks} chunks sent. Sending file_done...`);
  sendJson({ t: 'file_done', id: id });
}

function cancelActiveSend() {
  if (activeSending) {
    activeSending.cancelled = true;
    sendJson({ t: 'file_cancel', id: activeSending.id });
    hideTransferBanner();
    activeSending = null;
  }
}

// --- File Transfer (Phone -> Laptop) ---

function handleIncomingFileOffer(msg) {
  console.log('Incoming file offer from phone:', msg);

  // Auto accept offer
  const totalChunks = Math.ceil(msg.size / (msg.chunk || DEFAULT_CHUNK_SIZE)) || 1;
  const transferState = {
    id: msg.id,
    name: sanitizeFilename(msg.name || 'file_download'),
    size: msg.size,
    mime: msg.mime || 'application/octet-stream',
    sha256: msg.sha256,
    chunkSize: msg.chunk || DEFAULT_CHUNK_SIZE,
    totalChunks: totalChunks,
    chunks: new Array(totalChunks),
    receivedChunksCount: 0,
    receivedBytes: 0
  };

  activeReceivingMap.set(msg.id, transferState);
  showTransferBanner(`Menerima ${transferState.name}`, msg.size);

  sendJson({ t: 'file_accept', id: msg.id });
}

function handleBinaryMessage(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer);
  if (bytes.length < 9) return;

  const frameType = bytes[0];
  if (frameType === 0x01) {
    // File Chunk
    const view = new DataView(arrayBuffer);
    const transferId = view.getUint32(1, false); // big-endian
    const chunkIdx = view.getUint32(5, false); // big-endian
    const chunkData = bytes.slice(9);

    const rec = activeReceivingMap.get(transferId);
    if (!rec) {
      console.warn('Received chunk for unknown transfer ID:', transferId);
      return;
    }

    if (!rec.chunks[chunkIdx]) {
      rec.chunks[chunkIdx] = chunkData;
      rec.receivedChunksCount++;
      rec.receivedBytes += chunkData.byteLength;
    }

    // Konfirmasi berkala (file_ack) tiap 16 potongan atau di potongan terakhir
    if (chunkIdx % 16 === 15 || chunkIdx === rec.totalChunks - 1) {
      sendJson({ t: 'file_ack', id: transferId, upto: chunkIdx });
    }

    // Update Progress
    const percent = Math.min(100, Math.round((rec.receivedBytes / rec.size) * 100));
    updateTransferProgress(percent, rec.receivedBytes, rec.size);
  } else if (frameType === 0x02) {
    // Video Frame (Tahap 2)
    handleIncomingVideoFrame(arrayBuffer);
  }
}

async function handleIncomingFileDone(msg) {
  const rec = activeReceivingMap.get(msg.id);
  if (!rec) return;

  console.log(`File done received for transfer ${msg.id}. Assembling chunks & verifying hash...`);

  // Assemble Blob
  const blob = new Blob(rec.chunks, { type: rec.mime });
  const arrayBuffer = await blob.arrayBuffer();
  const calculatedSha256 = await computeSha256(arrayBuffer);

  if (calculatedSha256.toLowerCase() === rec.sha256.toLowerCase()) {
    console.log('SHA-256 match! Confirming file_result ok:true');
    sendJson({ t: 'file_result', id: msg.id, ok: true });

    // Download via chrome.downloads API
    const blobUrl = URL.createObjectURL(blob);
    triggerDownload(blobUrl, rec.name, rec);

    playNotificationSound('success');
    showToast(`File "${rec.name}" berhasil diterima!`);
  } else {
    console.error(`SHA-256 mismatch! Expected ${rec.sha256}, got ${calculatedSha256}`);
    sendJson({ t: 'file_result', id: msg.id, ok: false, code: 'hash_mismatch' });
    showToast(`Gagal verifikasi file "${rec.name}" (Hash Mismatch)`);

    addHistoryItem({
      type: 'file',
      direction: 'incoming',
      name: rec.name,
      size: rec.size,
      status: 'failed',
      timestamp: Date.now()
    });
  }

  activeReceivingMap.delete(msg.id);
  hideTransferBanner();
}

function triggerDownload(blobUrl, filename, metadata) {
  const downloadPath = `KittDesk/${filename}`;
  
  if (typeof chrome !== 'undefined' && chrome.downloads && chrome.downloads.download) {
    chrome.downloads.download({
      url: blobUrl,
      filename: downloadPath,
      saveAs: false,
      conflictAction: 'uniquify'
    }, (downloadId) => {
      if (chrome.runtime.lastError) {
        console.warn('chrome.downloads error, fallback to anchor tag:', chrome.runtime.lastError);
        downloadViaAnchor(blobUrl, filename);
      } else {
        console.log(`Download started with ID ${downloadId} to ${downloadPath}`);
      }

      addHistoryItem({
        type: 'file',
        direction: 'incoming',
        name: filename,
        size: metadata.size,
        mime: metadata.mime,
        blobUrl: blobUrl,
        downloadId: downloadId,
        status: 'success',
        timestamp: Date.now()
      });
    });
  } else {
    downloadViaAnchor(blobUrl, filename);
    addHistoryItem({
      type: 'file',
      direction: 'incoming',
      name: filename,
      size: metadata.size,
      mime: metadata.mime,
      blobUrl: blobUrl,
      status: 'success',
      timestamp: Date.now()
    });
  }
}

function downloadViaAnchor(url, filename) {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

// --- Screen Mirroring (Tahap 2: WebCodecs VideoDecoder) ---

function initVideoDecoder(codec = 'avc1.42E01F') {
  if (videoDecoder) {
    try { videoDecoder.close(); } catch (e) {}
    videoDecoder = null;
  }

  if (!window.VideoDecoder) {
    showToast('Browser Anda tidak mendukung WebCodecs VideoDecoder');
    return false;
  }

  try {
    hasReceivedKeyframe = false;
    videoDecoder = new VideoDecoder({
      output: handleDecodedFrame,
      error: (err) => {
        console.warn('VideoDecoder error callback:', err);
        requestKeyframe();
      }
    });

    videoDecoder.configure({
      codec: codec,
      optimizeForLatency: true
    });

    console.log(`VideoDecoder dikonfigurasi dengan codec: ${codec}`);
    return true;
  } catch (err) {
    console.error('Gagal menginisialisasi VideoDecoder:', err);
    showToast('Gagal inisialisasi decoder video');
    return false;
  }
}

function handleScreenInfo(msg) {
  console.log('Menerima screen_info dari HP:', msg);
  screenWidth = msg.w || 720;
  screenHeight = msg.h || 1600;
  screenRotation = msg.rot || 0;
  currentCodec = msg.codec || 'avc1.42E01F';

  mirrorCanvas.width = screenWidth;
  mirrorCanvas.height = screenHeight;

  mirrorResolutionBadge.textContent = `${screenWidth}x${screenHeight}${screenRotation ? ' (' + screenRotation + '°)' : ''}`;
  mirrorResolutionBadge.style.display = 'inline-block';

  initVideoDecoder(currentCodec);
  requestKeyframe();
}

function handleIncomingVideoFrame(arrayBuffer) {
  if (!isMirroring || !videoDecoder) return;

  const bytes = new Uint8Array(arrayBuffer);
  if (bytes.length < 10) return;

  // Header 10 bytes:
  // byte 0      : 0x02
  // byte 1      : flag (bit0 = keyframe: 1/0, bit1 = config disertakan)
  // byte 2-9    : timestamp mikrodetik (uint64 BE)
  // byte 10-... : data H.264 Annex B
  const flag = bytes[1];
  const isKeyframe = (flag & 0x01) !== 0;

  if (!hasReceivedKeyframe) {
    if (!isKeyframe) {
      // Tunggu keyframe pertama sebelum memproses delta frame
      return;
    }
    hasReceivedKeyframe = true;
  }

  const view = new DataView(arrayBuffer);
  const high = view.getUint32(2, false);
  const low = view.getUint32(6, false);
  const timestampUs = (BigInt(high) << 32n) | BigInt(low);

  const h264Payload = bytes.slice(10);

  if (videoDecoder.state === 'configured') {
    try {
      const chunk = new EncodedVideoChunk({
        type: isKeyframe ? 'key' : 'delta',
        timestamp: Number(timestampUs),
        data: h264Payload
      });

      videoDecoder.decode(chunk);

      // Hitung estimasi latensi
      const now = performance.now();
      const deltaMs = Math.round(now - lastFrameArrivedTime);
      lastFrameArrivedTime = now;
      if (deltaMs > 0 && deltaMs < 500) {
        estimatedLatencyMs = Math.round(estimatedLatencyMs * 0.85 + deltaMs * 0.15);
        updateLatencyDisplay();
      }
    } catch (e) {
      console.warn('Decode frame error:', e);
      requestKeyframe();
    }
  } else if (videoDecoder.state === 'closed') {
    initVideoDecoder(currentCodec);
    requestKeyframe();
  }
}

function handleDecodedFrame(videoFrame) {
  if (!mirrorCanvas || !mirrorCtx) {
    videoFrame.close();
    return;
  }

  // Sesuaikan dimensi canvas jika berbeda
  if (mirrorCanvas.width !== videoFrame.displayWidth || mirrorCanvas.height !== videoFrame.displayHeight) {
    mirrorCanvas.width = videoFrame.displayWidth;
    mirrorCanvas.height = videoFrame.displayHeight;
  }

  mirrorCtx.drawImage(videoFrame, 0, 0, mirrorCanvas.width, mirrorCanvas.height);
  videoFrame.close();

  frameCount++;
}

function requestKeyframe() {
  if (isConnected) {
    sendJson({ t: 'request_keyframe' });
  }
}

function startScreenMirroring() {
  if (!isConnected) {
    showToast('Hubungkan ke HP terlebih dahulu!');
    settingsPanel.style.display = 'block';
    return;
  }

  isMirroring = true;
  initVideoDecoder(currentCodec);

  mirrorPlaceholder.style.display = 'none';
  mirrorCanvasWrapper.style.display = 'flex';
  screenshotBtn.style.display = 'inline-flex';
  toggleMirrorBtn.textContent = 'Hentikan Mirroring';
  toggleMirrorBtn.classList.remove('btn-primary');
  toggleMirrorBtn.classList.add('btn-danger');

  // Kirim perintah screen_start ke HP sesuai PROTOCOL.md
  sendJson({
    t: 'screen_start',
    maxSide: 1280,
    fps: 30,
    bitrate: 3500000
  });

  // Mulai timer kalkulasi FPS
  frameCount = 0;
  lastFpsTime = performance.now();
  if (fpsTimer) clearInterval(fpsTimer);
  fpsTimer = setInterval(() => {
    currentFps = frameCount;
    frameCount = 0;
    mirrorFps.textContent = `${currentFps} FPS`;
  }, 1000);

  // Kirim laporan statistik tiap 2 detik
  if (statsTimer) clearInterval(statsTimer);
  statsTimer = setInterval(() => {
    if (isMirroring && isConnected) {
      sendJson({
        t: 'stats',
        fps: currentFps,
        decodeMs: estimatedLatencyMs,
        dropped: 0
      });
    }
  }, 2000);

  showToast('Memulai mirroring layar...');
}

function stopScreenMirroring(reason = 'user_stopped') {
  if (!isMirroring) return;

  if (isConnected && reason === 'user_stopped') {
    sendJson({ t: 'screen_stop' });
  }

  stopScreenMirroringUI(reason);
}

function stopScreenMirroringUI(reason = '') {
  isMirroring = false;

  if (fpsTimer) clearInterval(fpsTimer);
  if (statsTimer) clearInterval(statsTimer);
  fpsTimer = null;
  statsTimer = null;

  if (videoDecoder) {
    try { videoDecoder.close(); } catch (e) {}
    videoDecoder = null;
  }

  mirrorCanvasWrapper.style.display = 'none';
  mirrorPlaceholder.style.display = 'flex';
  screenshotBtn.style.display = 'none';
  mirrorResolutionBadge.style.display = 'none';

  toggleMirrorBtn.textContent = 'Mulai Mirroring';
  toggleMirrorBtn.classList.remove('btn-danger');
  toggleMirrorBtn.classList.add('btn-primary');

  if (reason && reason !== 'user_stopped') {
    showToast(`Mirroring dihentikan: ${reason}`);
  }
}

function handleScreenEnded(msg) {
  console.log('Screen ended message received:', msg);
  stopScreenMirroringUI(msg.reason || 'Selesai');
}

function updateLatencyDisplay() {
  mirrorLatency.textContent = `~${estimatedLatencyMs} ms`;
}

function takeScreenshot() {
  if (!mirrorCanvas || mirrorCanvas.width === 0 || mirrorCanvas.height === 0) {
    showToast('Tidak ada frame layar untuk di-screenshot');
    return;
  }

  try {
    mirrorCanvas.toBlob((blob) => {
      if (!blob) {
        showToast('Gagal membuat screenshot');
        return;
      }

      const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      const filename = `Screenshot_${timestamp}.png`;
      const blobUrl = URL.createObjectURL(blob);

      triggerDownload(blobUrl, filename, { size: blob.size, mime: 'image/png' });
      playNotificationSound('success');
      showToast('Screenshot disimpan ke Download/KittDesk!');
    }, 'image/png');
  } catch (err) {
    console.error('Screenshot error:', err);
    showToast('Gagal mengambil screenshot');
  }
}

// --- Remote Control Functions (Tahap 3) ---

function handleControlState(msg) {
  console.log('Control state update:', msg);
  isControlEnabled = !!msg.on;
  isControlPaused = (msg.reason === 'paused_on_phone');
  isServerControlReady = (msg.reason !== 'service_off');
  
  updateControlUI(isControlEnabled, isControlPaused, msg.reason);
  
  if (msg.reason === 'service_off') {
    showToast('Aksesibilitas belum aktif di HP. Buka Pengaturan di HP.');
  } else if (msg.reason === 'paused_on_phone') {
    showToast('Kontrol sedang dijeda oleh pengguna di HP.');
  } else if (isControlEnabled) {
    showToast('Kontrol HP aktif! Klik, geser, atau ketik pada layar.');
  } else {
    showToast('Kontrol HP dinonaktifkan.');
  }
}

function updateControlUI(enabled, paused, reason) {
  if (toggleRemoteControl) {
    toggleRemoteControl.checked = enabled && !paused;
  }
  
  if (controlBadge) {
    if (paused) {
      controlBadge.textContent = 'Dijeda di HP';
      controlBadge.className = 'control-badge paused';
    } else if (enabled) {
      controlBadge.textContent = 'Aktif';
      controlBadge.className = 'control-badge active';
    } else if (reason === 'service_off') {
      controlBadge.textContent = 'Aksesibilitas Mati';
      controlBadge.className = 'control-badge';
    } else if (isServerControlReady) {
      controlBadge.textContent = 'Siap';
      controlBadge.className = 'control-badge';
    } else {
      controlBadge.textContent = 'Mati';
      controlBadge.className = 'control-badge';
    }
  }

  if (mirrorCanvas) {
    if (enabled && !paused) {
      mirrorCanvas.classList.remove('control-disabled');
    } else {
      mirrorCanvas.classList.add('control-disabled');
    }
  }

  const buttonsDisabled = !enabled || paused;
  if (btnNavBack) btnNavBack.disabled = buttonsDisabled;
  if (btnNavHome) btnNavHome.disabled = buttonsDisabled;
  if (btnNavRecents) btnNavRecents.disabled = buttonsDisabled;
  if (btnNavNotif) btnNavNotif.disabled = buttonsDisabled;
}

function handleInputResult(msg) {
  if (!msg.ok) {
    console.warn('Input execution result:', msg);
    if (msg.code === 'not_supported') {
      showToast(`Aksi gagal: ${msg.msg || 'Aplikasi tidak merespons (FLAG_SECURE atau tidak ada field fokus)'}`);
    } else if (msg.code === 'control_disabled') {
      showToast('Kontrol HP sedang nonaktif');
    }
  }
}

function sendKeyAction(name) {
  if (!isConnected || !isControlEnabled || isControlPaused) {
    showToast('Kontrol HP belum aktif');
    return false;
  }
  return sendJson({ t: 'key', name: name });
}

function getNormalizedCoords(e) {
  const rect = mirrorCanvas.getBoundingClientRect();
  if (!rect || rect.width === 0 || rect.height === 0) {
    return { x: 0, y: 0 };
  }
  const clientX = e.clientX;
  const clientY = e.clientY;
  
  const x = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  const y = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
  
  return {
    x: parseFloat(x.toFixed(4)),
    y: parseFloat(y.toFixed(4))
  };
}

// --- UI Banner & Progress ---

function showTransferBanner(title, totalSize) {
  transferFilename.textContent = title;
  transferPercent.textContent = '0%';
  progressBarFill.style.width = '0%';
  transferSize.textContent = `0 B / ${formatBytes(totalSize)}`;
  transferBanner.style.display = 'flex';
}

function updateTransferProgress(percent, currentBytes, totalBytes) {
  transferPercent.textContent = `${percent}%`;
  progressBarFill.style.width = `${percent}%`;
  transferSize.textContent = `${formatBytes(currentBytes)} / ${formatBytes(totalBytes)}`;
}

function hideTransferBanner() {
  transferBanner.style.display = 'none';
}

// --- History Management ---

function addHistoryItem(item) {
  transferHistory.unshift(item);
  if (transferHistory.length > 50) {
    transferHistory.pop();
  }
  saveSettings();
  renderHistory();
}

function renderHistory() {
  historyList.innerHTML = '';

  const filtered = transferHistory.filter(item => {
    if (currentFilter === 'all') return true;
    return item.type === currentFilter;
  });

  if (filtered.length === 0) {
    emptyState.style.display = 'flex';
    historyList.appendChild(emptyState);
    return;
  }

  emptyState.style.display = 'none';

  filtered.forEach((item, index) => {
    const card = document.createElement('div');
    card.className = 'history-card draggable';
    card.setAttribute('draggable', 'true');

    // Drag-out support to web page or file fields
    card.addEventListener('dragstart', (e) => {
      if (item.type === 'text') {
        e.dataTransfer.setData('text/plain', item.text);
      } else {
        e.dataTransfer.setData('text/plain', item.name);
        if (item.blobUrl) {
          // Standard DownloadURL format (MIME:filename:URL)
          const downloadUrlVal = `${item.mime || 'application/octet-stream'}:${item.name}:${item.blobUrl}`;
          e.dataTransfer.setData('DownloadURL', downloadUrlVal);
        }
      }
      e.dataTransfer.effectAllowed = 'copyMove';
    });

    const isIncoming = item.direction === 'incoming';
    const directionIcon = isIncoming
      ? `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"></line><polyline points="19 12 12 19 5 12"></polyline></svg>`
      : `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="19" x2="12" y2="5"></line><polyline points="5 12 12 5 19 12"></polyline></svg>`;

    if (item.type === 'text') {
      card.innerHTML = `
        <div class="history-card-top">
          <div class="item-main">
            <div class="item-icon text ${item.direction}">
              ${directionIcon}
            </div>
            <div class="item-details">
              <div class="item-title">${isIncoming ? 'Teks Diterima dari HP' : 'Teks Dikirim ke HP'}</div>
              <div class="item-meta">
                <span>${formatTime(item.timestamp)}</span>
                <span>•</span>
                <span>${item.text.length} karakter</span>
              </div>
            </div>
          </div>
          <div class="item-actions">
            <button class="btn btn-secondary btn-sm copy-text-btn" data-text="${encodeURIComponent(item.text)}">
              Salin
            </button>
          </div>
        </div>
        <div class="item-text-body">${escapeHtml(item.text)}</div>
      `;
    } else {
      // File card
      card.innerHTML = `
        <div class="history-card-top">
          <div class="item-main">
            <div class="item-icon file ${item.direction}">
              ${directionIcon}
            </div>
            <div class="item-details">
              <div class="item-title" title="${escapeHtml(item.name)}">${escapeHtml(item.name)}</div>
              <div class="item-meta">
                <span>${formatBytes(item.size)}</span>
                <span>•</span>
                <span>${formatTime(item.timestamp)}</span>
                <span>•</span>
                <span class="${item.status === 'success' ? 'text-success' : 'text-danger'}">${item.status === 'success' ? 'Sukses' : 'Gagal'}</span>
              </div>
            </div>
          </div>
          <div class="item-actions">
            ${item.blobUrl ? `<button class="btn btn-secondary btn-sm redownload-btn" data-url="${item.blobUrl}" data-name="${escapeHtml(item.name)}">Unduh</button>` : ''}
            <button class="btn btn-outline btn-sm copy-name-btn" data-name="${escapeHtml(item.name)}" title="Salin Nama File">Salin</button>
          </div>
        </div>
      `;
    }

    historyList.appendChild(card);
  });

  // Attach event handlers to card buttons
  attachHistoryCardEvents();
}

function attachHistoryCardEvents() {
  document.querySelectorAll('.copy-text-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const rawText = decodeURIComponent(btn.getAttribute('data-text'));
      navigator.clipboard.writeText(rawText).then(() => {
        const origText = btn.textContent;
        btn.textContent = 'Tersalin!';
        btn.classList.add('btn-primary');
        setTimeout(() => {
          btn.textContent = origText;
          btn.classList.remove('btn-primary');
        }, 1500);
        showToast('Teks disalin ke clipboard');
      }).catch(err => {
        showToast('Gagal menyalin teks');
      });
    });
  });

  document.querySelectorAll('.copy-name-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const name = btn.getAttribute('data-name');
      navigator.clipboard.writeText(name).then(() => {
        showToast(`Nama file "${name}" disalin`);
      });
    });
  });

  document.querySelectorAll('.redownload-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const url = btn.getAttribute('data-url');
      const filename = btn.getAttribute('data-name');
      downloadViaAnchor(url, filename);
      showToast(`Mengunduh ulang "${filename}"`);
    });
  });
}

function escapeHtml(str) {
  if (!str) return '';
  return str.replace(/[&<>"']/g, (m) => {
    return {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#039;'
    }[m];
  });
}

// --- Event Listeners ---

// Settings Toggle
toggleSettingsBtn.addEventListener('click', () => {
  if (settingsPanel.style.display === 'none') {
    settingsPanel.style.display = 'block';
  } else {
    settingsPanel.style.display = 'none';
  }
});

// Generate Token Button
genTokenBtn.addEventListener('click', () => {
  tokenInput.value = generateRandomToken();
  saveSettings();
  showToast('Token baru dibuat');
  if (qrContainer.style.display !== 'none') {
    renderQrToken();
  }
});

// Show Extension QR Code
showQrBtn.addEventListener('click', () => {
  if (qrContainer.style.display === 'none') {
    qrContainer.style.display = 'flex';
    renderQrToken();
  } else {
    qrContainer.style.display = 'none';
  }
});

function renderQrToken() {
  const token = tokenInput.value.trim() || generateRandomToken();
  tokenInput.value = token;
  const qrPayload = JSON.stringify({
    v: PROTOCOL_VERSION,
    token: token,
    client: 'chrome-ext'
  });

  if (window.renderQRCode) {
    window.renderQRCode(qrCanvas, qrPayload, 160);
    qrTokenLabel.textContent = `Token: ${token.substring(0, 16)}...`;
  }
}

// Connect / Disconnect Buttons
connectBtn.addEventListener('click', connect);
disconnectBtn.addEventListener('click', disconnect);

// Cancel Transfer Button
cancelTransferBtn.addEventListener('click', () => {
  cancelActiveSend();
});

// Text Composer Events
textInput.addEventListener('input', () => {
  charCount.textContent = `${textInput.value.length} karakter`;
});

textInput.addEventListener('keydown', (e) => {
  if (e.ctrlKey && e.key === 'Enter') {
    e.preventDefault();
    sendTextMessage(textInput.value);
  }
});

sendTextBtn.addEventListener('click', () => {
  sendTextMessage(textInput.value);
});

// Dropzone Events
browseFileBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  fileInput.click();
});

dropzone.addEventListener('click', () => {
  fileInput.click();
});

fileInput.addEventListener('change', () => {
  if (fileInput.files && fileInput.files.length > 0) {
    for (let i = 0; i < fileInput.files.length; i++) {
      initiateFileSend(fileInput.files[i]);
    }
    fileInput.value = ''; // reset
  }
});

// Drag and drop handling on dropzone
['dragenter', 'dragover'].forEach(name => {
  dropzone.addEventListener(name, (e) => {
    e.preventDefault();
    e.stopPropagation();
    dropzone.classList.add('dragover');
  });
});

['dragleave', 'drop'].forEach(name => {
  dropzone.addEventListener(name, (e) => {
    e.preventDefault();
    e.stopPropagation();
    dropzone.classList.remove('dragover');
  });
});

dropzone.addEventListener('drop', (e) => {
  const dt = e.dataTransfer;
  if (!dt) return;

  // Check if files dropped
  if (dt.files && dt.files.length > 0) {
    for (let i = 0; i < dt.files.length; i++) {
      initiateFileSend(dt.files[i]);
    }
    return;
  }

  // Check if text dropped
  const droppedText = dt.getData('text/plain');
  if (droppedText && droppedText.trim()) {
    sendTextMessage(droppedText);
  }
});

// Also allow dropping onto the whole side panel window
window.addEventListener('dragover', (e) => e.preventDefault());
window.addEventListener('drop', (e) => {
  if (!dropzone.contains(e.target)) {
    e.preventDefault();
    const dt = e.dataTransfer;
    if (dt && dt.files && dt.files.length > 0) {
      for (let i = 0; i < dt.files.length; i++) {
        initiateFileSend(dt.files[i]);
      }
    }
  }
});

// History filter tabs
historyTabs.forEach(tab => {
  tab.addEventListener('click', () => {
    historyTabs.forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    currentFilter = tab.getAttribute('data-filter');
    renderHistory();
  });
});

clearHistoryBtn.addEventListener('click', () => {
  if (confirm('Hapus semua riwayat transfer?')) {
    transferHistory = [];
    saveSettings();
    renderHistory();
    showToast('Riwayat dibersihkan');
  }
});

// Screen Mirroring Event Listeners (Tahap 2)
toggleMirrorBtn.addEventListener('click', () => {
  if (isMirroring) {
    stopScreenMirroring('user_stopped');
  } else {
    startScreenMirroring();
  }
});

screenshotBtn.addEventListener('click', () => {
  takeScreenshot();
});

// Remote Control Event Listeners (Tahap 3)
if (toggleRemoteControl) {
  toggleRemoteControl.addEventListener('change', () => {
    if (!isConnected) {
      showToast('Hubungkan ke HP terlebih dahulu!');
      toggleRemoteControl.checked = false;
      return;
    }
    sendJson({
      t: 'control_set',
      on: toggleRemoteControl.checked
    });
  });
}

if (btnNavBack) {
  btnNavBack.addEventListener('click', () => {
    if (sendKeyAction('back')) showToast('Back', 800);
  });
}

if (btnNavHome) {
  btnNavHome.addEventListener('click', () => {
    if (sendKeyAction('home')) showToast('Home', 800);
  });
}

if (btnNavRecents) {
  btnNavRecents.addEventListener('click', () => {
    if (sendKeyAction('recents')) showToast('Recents', 800);
  });
}

if (btnNavNotif) {
  btnNavNotif.addEventListener('click', () => {
    if (sendKeyAction('notifications')) showToast('Notifikasi', 800);
  });
}

// Right click on canvas acts as Back button (opsional sesuai instruksi)
mirrorCanvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  if (!isControlEnabled || isControlPaused || !isConnected) return;
  sendKeyAction('back');
  showToast('Back', 800);
});

// Mouse gestures (Tap, Long Press, Swipe)
mirrorCanvas.addEventListener('mousedown', (e) => {
  if (e.button !== 0) return; // Only left-click
  if (!isControlEnabled || isControlPaused || !isConnected) return;
  
  mirrorCanvas.focus();
  const coords = getNormalizedCoords(e);
  isMouseDown = true;
  dragStartX = coords.x;
  dragStartY = coords.y;
  dragStartTime = performance.now();
  didTriggerLongPress = false;
  
  if (longPressTimer) clearTimeout(longPressTimer);
  longPressTimer = setTimeout(() => {
    if (isMouseDown && !didTriggerLongPress) {
      didTriggerLongPress = true;
      sendJson({
        t: 'long_press',
        x: dragStartX,
        y: dragStartY,
        ms: LONG_PRESS_TIMEOUT_MS
      });
      showToast('Tekan lama...', 600);
    }
  }, LONG_PRESS_TIMEOUT_MS);
});

mirrorCanvas.addEventListener('mousemove', (e) => {
  if (!isMouseDown || didTriggerLongPress) return;
  const coords = getNormalizedCoords(e);
  const dist = Math.hypot(coords.x - dragStartX, coords.y - dragStartY);
  if (dist > TAP_DISTANCE_THRESHOLD) {
    if (longPressTimer) {
      clearTimeout(longPressTimer);
      longPressTimer = null;
    }
  }
});

window.addEventListener('mouseup', (e) => {
  if (!isMouseDown) return;
  isMouseDown = false;
  if (longPressTimer) {
    clearTimeout(longPressTimer);
    longPressTimer = null;
  }
  if (didTriggerLongPress) {
    return;
  }
  if (!isControlEnabled || isControlPaused || !isConnected) return;
  
  const coords = getNormalizedCoords(e);
  const dist = Math.hypot(coords.x - dragStartX, coords.y - dragStartY);
  const duration = Math.max(100, Math.min(1000, Math.round(performance.now() - dragStartTime)));
  
  if (dist < TAP_DISTANCE_THRESHOLD) {
    // Tap
    sendJson({
      t: 'tap',
      x: coords.x,
      y: coords.y
    });
  } else {
    // Swipe
    sendJson({
      t: 'swipe',
      x1: dragStartX,
      y1: dragStartY,
      x2: coords.x,
      y2: coords.y,
      ms: duration
    });
  }
});

// Scroll via mouse wheel
mirrorCanvas.addEventListener('wheel', (e) => {
  if (!isControlEnabled || isControlPaused || !isConnected) return;
  e.preventDefault();
  const coords = getNormalizedCoords(e);
  const dx = parseFloat(Math.max(-0.6, Math.min(0.6, e.deltaX / 300)).toFixed(3));
  const dy = parseFloat(Math.max(-0.6, Math.min(0.6, e.deltaY / 300)).toFixed(3));
  sendJson({
    t: 'scroll',
    x: coords.x,
    y: coords.y,
    dx: dx,
    dy: dy
  });
}, { passive: false });

// Keyboard input onto canvas
mirrorCanvas.addEventListener('keydown', (e) => {
  if (!isControlEnabled || isControlPaused || !isConnected) return;
  
  if (e.key === 'Escape') {
    e.preventDefault();
    sendKeyAction('back');
    return;
  }
  
  if (e.key === 'Enter') {
    e.preventDefault();
    sendJson({ t: 'text_input', value: '\n' });
    return;
  }

  if (e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey) {
    e.preventDefault();
    sendJson({ t: 'text_input', value: e.key });
  }
});

// Clipboard paste directly onto focused canvas
mirrorCanvas.addEventListener('paste', (e) => {
  if (!isControlEnabled || isControlPaused || !isConnected) return;
  const pastedText = e.clipboardData ? e.clipboardData.getData('text') : '';
  if (pastedText) {
    e.preventDefault();
    sendJson({ t: 'text_input', value: pastedText });
    showToast(`Mengetik teks tempel (${pastedText.length} huruf)...`, 1200);
  }
});

// Auto initialize on load
document.addEventListener('DOMContentLoaded', async () => {
  await loadSettings();
  if (autoConnectCheckbox.checked && ipInput.value.trim() && tokenInput.value.trim()) {
    connect();
  }
});
