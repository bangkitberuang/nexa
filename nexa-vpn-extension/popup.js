(function initPopup() {
  'use strict';

  const core = window.NexaVpnCore;
  const LOCAL_STORAGE_KEY = 'nexaVpnPopupFallback';

  const themeToggleBtn = document.getElementById('themeToggleBtn');
  const themeIconSun = document.getElementById('themeIconSun');
  const themeIconMoon = document.getElementById('themeIconMoon');

  const tabTunnelBtn = document.getElementById('tabTunnelBtn');
  const tabWireGuardBtn = document.getElementById('tabWireGuardBtn');
  const panelTunnel = document.getElementById('panelTunnel');
  const panelWireGuard = document.getElementById('panelWireGuard');

  const statusCard = document.getElementById('statusCard');
  const statusLabel = document.getElementById('statusLabel');
  const endpointSummary = document.getElementById('endpointSummary');
  const statusDetail = document.getElementById('statusDetail');
  const feedbackBox = document.getElementById('feedbackBox');
  const toggleVpnBtn = document.getElementById('toggleVpnBtn');

  const modeSelect = document.getElementById('modeSelect');
  const customProxyFields = document.getElementById('customProxyFields');
  const schemeSelect = document.getElementById('schemeSelect');
  const hostInput = document.getElementById('hostInput');
  const portInput = document.getElementById('portInput');
  const singboxPortField = document.getElementById('singboxPortField');
  const singboxPortInput = document.getElementById('singboxPortInput');
  const pacFields = document.getElementById('pacFields');
  const pacInput = document.getElementById('pacInput');
  const webrtcToggle = document.getElementById('webrtcToggle');
  const bypassLanToggle = document.getElementById('bypassLanToggle');
  const leakTestLink = document.getElementById('leakTestLink');

  const wgFileInput = document.getElementById('wgFileInput');
  const wgFileName = document.getElementById('wgFileName');
  const wgConfInput = document.getElementById('wgConfInput');
  const wgDohSelect = document.getElementById('wgDohSelect');
  const wgPortInput = document.getElementById('wgPortInput');
  const wgGenerateBtn = document.getElementById('wgGenerateBtn');
  const wgFeedbackBox = document.getElementById('wgFeedbackBox');
  const wgOutputWrap = document.getElementById('wgOutputWrap');
  const wgOutputArea = document.getElementById('wgOutputArea');
  const wgCopyBtn = document.getElementById('wgCopyBtn');
  const wgDownloadBtn = document.getElementById('wgDownloadBtn');

  let currentState = { ...core.DEFAULT_STATE };
  let generatedConfigText = '';

  const hasChromeRuntime = Boolean(
    typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage,
  );

  function showFeedback(el, kind, text) {
    if (!text) {
      el.hidden = true;
      el.textContent = '';
      delete el.dataset.kind;
      return;
    }
    el.dataset.kind = kind;
    el.textContent = text;
    el.hidden = false;
  }

  function applyTheme(theme) {
    const resolved = theme === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', resolved);
    themeIconSun.toggleAttribute('hidden', resolved === 'light');
    themeIconMoon.toggleAttribute('hidden', resolved === 'dark');
    currentState.theme = resolved;
  }

  function readFormIntoState(enabledOverride) {
    const mode = modeSelect.value;
    const port = mode === 'singbox'
      ? Number.parseInt(singboxPortInput.value, 10)
      : Number.parseInt(portInput.value, 10);

    return core.normalizeState({
      ...currentState,
      enabled: enabledOverride !== undefined ? enabledOverride : currentState.enabled,
      mode,
      scheme: schemeSelect.value,
      host: hostInput.value,
      port: Number.isInteger(port) ? port : '',
      pacScript: pacInput.value,
      blockWebRtcLeak: webrtcToggle.checked,
      bypassLan: bypassLanToggle.checked,
      dohPreset: wgDohSelect.value,
    });
  }

  function syncModeVisibility() {
    const mode = modeSelect.value;
    customProxyFields.hidden = mode !== 'custom';
    singboxPortField.hidden = mode !== 'singbox';
    pacFields.hidden = mode !== 'pac';
  }

  function renderState(state, errorMessage) {
    currentState = core.normalizeState(state);
    applyTheme(currentState.theme);

    modeSelect.value = currentState.mode;
    schemeSelect.value = currentState.scheme;
    hostInput.value = currentState.host;
    const displayPort = Number.isInteger(currentState.port) ? String(currentState.port) : '10808';
    portInput.value = displayPort;
    singboxPortInput.value = displayPort;
    wgPortInput.value = displayPort;
    pacInput.value = currentState.pacScript;
    webrtcToggle.checked = currentState.blockWebRtcLeak;
    bypassLanToggle.checked = currentState.bypassLan;
    wgDohSelect.value = currentState.dohPreset;

    syncModeVisibility();

    if (errorMessage) {
      statusCard.dataset.state = 'error';
      statusLabel.textContent = 'Error';
      endpointSummary.textContent = 'Gagal menerapkan aturan';
      statusDetail.textContent = errorMessage;
      toggleVpnBtn.textContent = 'Coba Aktifkan Lagi';
      toggleVpnBtn.classList.remove('is-disconnect');
      return;
    }

    if (currentState.enabled) {
      statusCard.dataset.state = 'connected';
      statusLabel.textContent = 'Terhubung';
      if (currentState.mode === 'pac') {
        endpointSummary.textContent = 'PAC Script Aktif';
      } else if (currentState.mode === 'singbox') {
        endpointSummary.textContent = `SOCKS5 127.0.0.1:${currentState.port}`;
      } else {
        endpointSummary.textContent = `${currentState.scheme.toUpperCase()} ${currentState.host}:${currentState.port}`;
      }
      statusDetail.textContent = currentState.blockWebRtcLeak
        ? 'Traffic browser dirutekan melalui tunnel dan proteksi WebRTC non-proxied UDP aktif.'
        : 'Traffic browser dirutekan melalui tunnel (proteksi WebRTC nonaktif).';
      toggleVpnBtn.textContent = 'Putuskan VPN';
      toggleVpnBtn.classList.add('is-disconnect');
    } else {
      statusCard.dataset.state = 'disconnected';
      statusLabel.textContent = 'Terputus';
      endpointSummary.textContent = 'Langsung (Tanpa Proxy)';
      statusDetail.textContent = 'Aktifkan setelah sing-box.exe berjalan di port lokal 10808 atau pilih mode Proxy Custom.';
      toggleVpnBtn.textContent = 'Aktifkan VPN';
      toggleVpnBtn.classList.remove('is-disconnect');
    }
  }

  function saveFallbackLocal(state) {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage errors in restricted previews
    }
  }

  function loadFallbackLocal() {
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      return raw ? core.normalizeState(JSON.parse(raw)) : { ...core.DEFAULT_STATE };
    } catch {
      return { ...core.DEFAULT_STATE };
    }
  }

  async function sendBackground(message) {
    if (!hasChromeRuntime) {
      if (message.type === 'GET_STATE') {
        return { ok: true, state: loadFallbackLocal() };
      }
      if (message.type === 'APPLY_VPN') {
        const check = core.validateProxyState(message.state);
        if (!check.ok) return { ok: false, error: check.error };
        const next = core.normalizeState(message.state);
        saveFallbackLocal(next);
        return { ok: true, state: next };
      }
      if (message.type === 'DISCONNECT_VPN') {
        const next = core.normalizeState({ ...loadFallbackLocal(), enabled: false });
        saveFallbackLocal(next);
        return { ok: true, state: next };
      }
    }

    return new Promise((resolve) => {
      chrome.runtime.sendMessage(message, (resp) => {
        if (chrome.runtime.lastError) {
          resolve({ ok: false, error: chrome.runtime.lastError.message });
        } else {
          resolve(resp || { ok: false, error: 'Tidak ada respons dari background worker.' });
        }
      });
    });
  }

  function switchTab(target) {
    const isTunnel = target === 'tunnel';
    tabTunnelBtn.classList.toggle('active', isTunnel);
    tabTunnelBtn.setAttribute('aria-selected', String(isTunnel));
    panelTunnel.hidden = !isTunnel;

    tabWireGuardBtn.classList.toggle('active', !isTunnel);
    tabWireGuardBtn.setAttribute('aria-selected', String(!isTunnel));
    panelWireGuard.hidden = isTunnel;
  }

  tabTunnelBtn.addEventListener('click', () => switchTab('tunnel'));
  tabWireGuardBtn.addEventListener('click', () => switchTab('wireguard'));

  themeToggleBtn.addEventListener('click', async () => {
    const nextTheme = currentState.theme === 'dark' ? 'light' : 'dark';
    const next = { ...currentState, theme: nextTheme };
    applyTheme(nextTheme);
    const resp = await sendBackground({ type: 'APPLY_VPN', state: next });
    if (resp.ok && resp.state) currentState = resp.state;
  });

  modeSelect.addEventListener('change', () => {
    syncModeVisibility();
    showFeedback(feedbackBox, '', '');
  });

  toggleVpnBtn.addEventListener('click', async () => {
    showFeedback(feedbackBox, '', '');
    const targetEnabled = !currentState.enabled;
    const candidate = readFormIntoState(targetEnabled);
    const validation = core.validateProxyState(candidate);
    if (!validation.ok) {
      renderState(currentState, validation.error);
      showFeedback(feedbackBox, 'error', validation.error);
      return;
    }

    statusCard.dataset.state = 'loading';
    statusLabel.textContent = 'Menerapkan...';

    const resp = await sendBackground({ type: 'APPLY_VPN', state: candidate });
    if (!resp.ok) {
      renderState(currentState, resp.error);
      showFeedback(feedbackBox, 'error', resp.error);
      return;
    }
    renderState(resp.state);
    showFeedback(
      feedbackBox,
      'success',
      resp.state.enabled ? 'Pengaturan proxy & WebRTC berhasil diaktifkan.' : 'VPN diputuskan. Kembali ke koneksi langsung.',
    );
  });

  wgFileInput.addEventListener('change', async (evt) => {
    const file = evt.target.files && evt.target.files[0];
    if (!file) return;
    wgFileName.textContent = file.name;
    try {
      const content = await file.text();
      wgConfInput.value = content;
      showFeedback(wgFeedbackBox, 'success', `File ${file.name} berhasil dimuat.`);
    } catch {
      showFeedback(wgFeedbackBox, 'error', 'Gagal membaca file konfigurasi.');
    }
  });

  wgGenerateBtn.addEventListener('click', () => {
    showFeedback(wgFeedbackBox, '', '');
    try {
      const port = Number.parseInt(wgPortInput.value, 10) || 10808;
      const cfg = core.convertWireGuardToSingBox(wgConfInput.value, {
        listenPort: port,
        dohPreset: wgDohSelect.value,
      });
      generatedConfigText = `${JSON.stringify(cfg, null, 2)}\n`;
      wgOutputArea.value = generatedConfigText;
      wgOutputWrap.hidden = false;
      singboxPortInput.value = String(port);
      showFeedback(
        wgFeedbackBox,
        'success',
        `Valid. Simpan sebagai vpn\\config.json lalu jalankan sing-box di port ${port}.`,
      );
    } catch (err) {
      wgOutputWrap.hidden = true;
      showFeedback(wgFeedbackBox, 'error', err.message);
    }
  });

  wgCopyBtn.addEventListener('click', async () => {
    if (!generatedConfigText) return;
    try {
      await navigator.clipboard.writeText(generatedConfigText);
      showFeedback(wgFeedbackBox, 'success', 'JSON config.json disalin ke clipboard.');
    } catch {
      wgOutputArea.select();
      document.execCommand('copy');
      showFeedback(wgFeedbackBox, 'success', 'JSON disalin ke clipboard.');
    }
  });

  wgDownloadBtn.addEventListener('click', () => {
    if (!generatedConfigText) return;
    const blob = new Blob([generatedConfigText], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'config.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showFeedback(wgFeedbackBox, 'success', 'config.json diunduh. Letakkan di folder vpn\\config.json.');
  });

  leakTestLink.addEventListener('click', (evt) => {
    if (!hasChromeRuntime) return;
    if (chrome.tabs && chrome.tabs.create) {
      evt.preventDefault();
      chrome.tabs.create({ url: leakTestLink.href });
    }
  });

  (async function bootstrap() {
    const resp = await sendBackground({ type: 'GET_STATE' });
    if (resp.ok && resp.state) {
      renderState(resp.state);
    } else {
      renderState(core.DEFAULT_STATE, resp.error);
    }
  })();
})();
