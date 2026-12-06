/* Background MV3 service worker for NEXA Shield VPN (sing-box). */
importScripts('vpn-core.js');

const STORAGE_KEY = 'nexaVpnState';

async function loadState() {
  const data = await chrome.storage.local.get(STORAGE_KEY);
  return self.NexaVpnCore.normalizeState(data[STORAGE_KEY]);
}

async function saveState(state) {
  await chrome.storage.local.set({ [STORAGE_KEY]: state });
}

function setBadge(enabled) {
  chrome.action.setBadgeText({ text: enabled ? 'ON' : '' });
  if (enabled) {
    chrome.action.setBadgeBackgroundColor({ color: '#059669' });
  }
}

async function applyNetworkSettings(rawState) {
  const state = self.NexaVpnCore.normalizeState(rawState);
  const validation = self.NexaVpnCore.validateProxyState(state);
  if (!validation.ok) {
    throw new Error(validation.error);
  }

  const proxyConfig = self.NexaVpnCore.buildChromeProxyConfig(state);
  await new Promise((resolve, reject) => {
    chrome.proxy.settings.set({ value: proxyConfig, scope: 'regular' }, () => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
      } else {
        resolve();
      }
    });
  });

  if (chrome.privacy && chrome.privacy.network && chrome.privacy.network.webRTCIPHandlingPolicy) {
    const policy = state.enabled && state.blockWebRtcLeak
      ? 'disable_non_proxied_udp'
      : 'default';
    await new Promise((resolve) => {
      chrome.privacy.network.webRTCIPHandlingPolicy.set(
        { value: policy, scope: 'regular' },
        () => resolve(),
      );
    });
  }

  await saveState(state);
  setBadge(state.enabled);
  return state;
}

chrome.runtime.onInstalled.addListener(async () => {
  try {
    const state = await loadState();
    await applyNetworkSettings(state);
  } catch {
    setBadge(false);
  }
});

chrome.runtime.onStartup.addListener(async () => {
  try {
    const state = await loadState();
    await applyNetworkSettings(state);
  } catch {
    setBadge(false);
  }
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || typeof message !== 'object') return false;

  if (message.type === 'GET_STATE') {
    loadState()
      .then((state) => sendResponse({ ok: true, state }))
      .catch((err) => sendResponse({ ok: false, error: err.message }));
    return true;
  }

  if (message.type === 'APPLY_VPN') {
    applyNetworkSettings(message.state)
      .then((state) => sendResponse({ ok: true, state }))
      .catch((err) => sendResponse({ ok: false, error: err.message }));
    return true;
  }

  if (message.type === 'DISCONNECT_VPN') {
    loadState()
      .then((curr) => applyNetworkSettings({ ...curr, enabled: false }))
      .then((state) => sendResponse({ ok: true, state }))
      .catch((err) => sendResponse({ ok: false, error: err.message }));
    return true;
  }

  return false;
});
