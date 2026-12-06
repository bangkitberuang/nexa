/**
 * NEXA Kitt Browser - Network Privacy Manager
 * Real Encrypted DNS (DoH via Chromium HostResolver) & Custom Proxy (SOCKS5 / HTTP / HTTPS / PAC)
 */

const fs = require('fs');
const path = require('path');

const DOH_PROVIDERS = {
  off: {
    id: 'off',
    name: 'DNS Sistem (Standar)',
    badge: 'Default',
    description: 'Menggunakan resolver DNS bawaan sistem operasi.',
    server: null
  },
  cloudflare: {
    id: 'cloudflare',
    name: 'Cloudflare DoH (1.1.1.1)',
    badge: 'Cepat & Privat',
    description: 'DNS terenkripsi via Cloudflare HTTPS.',
    server: 'https://cloudflare-dns.com/dns-query'
  },
  quad9: {
    id: 'quad9',
    name: 'Quad9 Security (9.9.9.9)',
    badge: 'Blokir Malware',
    description: 'DNS terenkripsi dengan proteksi domain berbahaya.',
    server: 'https://dns.quad9.net/dns-query'
  },
  adguard: {
    id: 'adguard',
    name: 'AdGuard DoH',
    badge: 'Bebas Pelacak',
    description: 'DNS terenkripsi dengan penyaringan iklan tingkat DNS.',
    server: 'https://dns.adguard-dns.com/dns-query'
  },
  google: {
    id: 'google',
    name: 'Google Public DoH (8.8.8.8)',
    badge: 'Stabil',
    description: 'DNS terenkripsi via Google HTTPS.',
    server: 'https://dns.google/dns-query'
  }
};

let state = {
  dohEnabled: true,
  dohProvider: 'cloudflare',
  customDohUrl: '',
  proxyEnabled: false,
  proxyMode: 'manual', // 'manual' | 'pac'
  proxyUrl: '',
  proxyBypassRules: 'localhost,127.0.0.1,<local>',
  pacScript: ''
};

let configFilePath = null;
let electronAppRef = null;
const registeredSessions = new Set();

function validateProxyConfig(cfg = {}) {
  const mode = cfg.proxyMode === 'pac' ? 'pac' : 'manual';
  if (mode === 'pac') {
    const pac = (cfg.pacScript || '').trim();
    if (!pac) {
      return { valid: false, error: 'URL skrip PAC wajib diisi.' };
    }
    try {
      const parsed = new URL(pac);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return { valid: false, error: 'URL PAC harus diawali http:// atau https://.' };
      }
      return { valid: true, mode, pacScript: parsed.toString() };
    } catch {
      return { valid: false, error: 'Format URL PAC tidak valid.' };
    }
  }

  const rawProxy = (cfg.proxyUrl || '').trim();
  if (!rawProxy) {
    return { valid: false, error: 'Alamat proxy wajib diisi (contoh: socks5://127.0.0.1:1080).' };
  }

  // Allow schemes like socks5://, socks4://, http://, https:// or host:port
  const normalized = /^[a-z0-9+.-]+:\/\//i.test(rawProxy) ? rawProxy : `http://${rawProxy}`;
  try {
    const parsed = new URL(normalized);
    const allowed = ['http:', 'https:', 'socks4:', 'socks5:', 'socks:'];
    if (!allowed.includes(parsed.protocol)) {
      return { valid: false, error: `Protokol proxy tidak didukung: ${parsed.protocol}` };
    }
    if (!parsed.hostname) {
      return { valid: false, error: 'Hostname proxy tidak valid.' };
    }
    const bypass = (cfg.proxyBypassRules ?? state.proxyBypassRules ?? 'localhost,127.0.0.1').trim();
    return {
      valid: true,
      mode,
      proxyRules: normalized,
      proxyBypassRules: bypass
    };
  } catch {
    return { valid: false, error: 'Format alamat proxy tidak valid (contoh: socks5://127.0.0.1:1080).' };
  }
}

function buildElectronProxyConfig(currentState = state) {
  if (!currentState.proxyEnabled) {
    return { mode: 'direct' };
  }
  if (currentState.proxyMode === 'pac' && currentState.pacScript) {
    return { mode: 'pac_script', pacScript: currentState.pacScript };
  }
  if (currentState.proxyUrl) {
    return {
      mode: 'fixed_servers',
      proxyRules: currentState.proxyUrl,
      proxyBypassRules: currentState.proxyBypassRules || 'localhost,127.0.0.1,<local>'
    };
  }
  return { mode: 'direct' };
}

function loadPersistedState() {
  if (!configFilePath || !fs.existsSync(configFilePath)) return;
  try {
    const raw = JSON.parse(fs.readFileSync(configFilePath, 'utf8'));
    if (typeof raw.dohEnabled === 'boolean') state.dohEnabled = raw.dohEnabled;
    if (raw.dohProvider && (DOH_PROVIDERS[raw.dohProvider] || raw.dohProvider === 'custom')) {
      state.dohProvider = raw.dohProvider;
    }
    if (typeof raw.customDohUrl === 'string') state.customDohUrl = raw.customDohUrl;
    if (typeof raw.proxyEnabled === 'boolean') state.proxyEnabled = raw.proxyEnabled;
    if (raw.proxyMode === 'pac' || raw.proxyMode === 'manual') state.proxyMode = raw.proxyMode;
    if (typeof raw.proxyUrl === 'string') state.proxyUrl = raw.proxyUrl;
    if (typeof raw.proxyBypassRules === 'string') state.proxyBypassRules = raw.proxyBypassRules;
    if (typeof raw.pacScript === 'string') state.pacScript = raw.pacScript;
  } catch (err) {
    console.warn('[NEXA Network] Failed to load network config:', err.message);
  }
}

function persistState() {
  if (!configFilePath) return;
  try {
    fs.mkdirSync(path.dirname(configFilePath), { recursive: true });
    fs.writeFileSync(configFilePath, JSON.stringify(state, null, 2), 'utf8');
  } catch (err) {
    console.warn('[NEXA Network] Failed to save network config:', err.message);
  }
}

function getActiveDohServerUrl() {
  if (state.dohProvider === 'custom' && state.customDohUrl) {
    return state.customDohUrl;
  }
  const provider = DOH_PROVIDERS[state.dohProvider] || DOH_PROVIDERS.cloudflare;
  return provider.server;
}

function applyDohConfig() {
  if (!electronAppRef || typeof electronAppRef.configureHostResolver !== 'function') return;
  const serverUrl = getActiveDohServerUrl();
  try {
    if (state.dohEnabled && serverUrl) {
      electronAppRef.configureHostResolver({
        enableBuiltInResolver: true,
        secureDnsMode: 'secure',
        secureDnsServers: [serverUrl]
      });
    } else {
      electronAppRef.configureHostResolver({
        enableBuiltInResolver: true,
        secureDnsMode: 'off',
        secureDnsServers: []
      });
    }
  } catch (err) {
    console.warn('[NEXA Network] Failed to configure DoH:', err.message);
  }
}

async function applyProxyToSession(targetSession) {
  if (!targetSession || typeof targetSession.setProxy !== 'function') return;
  const proxyCfg = buildElectronProxyConfig(state);
  try {
    await targetSession.setProxy(proxyCfg);
  } catch (err) {
    console.warn('[NEXA Network] Failed to apply proxy to session:', err.message);
  }
}

async function applyProxyToAllSessions() {
  for (const sess of registeredSessions) {
    await applyProxyToSession(sess);
  }
}

function registerNetworkSession(targetSession) {
  if (!targetSession || registeredSessions.has(targetSession)) return;
  registeredSessions.add(targetSession);
  applyProxyToSession(targetSession);
}

async function initNetworkPrivacy(targetSession, options = {}) {
  electronAppRef = options.app || null;
  configFilePath = options.userDataDir
    ? path.join(options.userDataDir, 'network-privacy.json')
    : null;

  loadPersistedState();
  applyDohConfig();
  if (targetSession) {
    registerNetworkSession(targetSession);
  }
  return getNetworkStatus();
}

async function setDohConfig({ enabled, providerId, customDohUrl } = {}) {
  if (typeof customDohUrl === 'string') {
    const trimmed = customDohUrl.trim();
    if (trimmed) {
      try {
        const parsed = new URL(trimmed);
        if (parsed.protocol !== 'https:') {
          return { ok: false, error: 'URL DoH kustom harus menggunakan https://', ...getNetworkStatus() };
        }
        state.customDohUrl = parsed.toString();
      } catch {
        return { ok: false, error: 'Format URL DoH kustom tidak valid.', ...getNetworkStatus() };
      }
    } else {
      state.customDohUrl = '';
    }
  }
  if (typeof enabled === 'boolean') {
    state.dohEnabled = enabled;
  }
  if (providerId === 'custom') {
    state.dohProvider = 'custom';
  } else if (providerId && DOH_PROVIDERS[providerId] && providerId !== 'off') {
    state.dohProvider = providerId;
  } else if (providerId === 'off') {
    state.dohEnabled = false;
  }
  applyDohConfig();
  persistState();
  return { ok: true, ...getNetworkStatus() };
}

async function setProxyConfig(config = {}) {
  const nextEnabled = typeof config.enabled === 'boolean' ? config.enabled : state.proxyEnabled;

  if (nextEnabled) {
    const check = validateProxyConfig({
      proxyMode: config.proxyMode ?? state.proxyMode,
      proxyUrl: config.proxyUrl ?? state.proxyUrl,
      proxyBypassRules: config.proxyBypassRules ?? state.proxyBypassRules,
      pacScript: config.pacScript ?? state.pacScript
    });
    if (!check.valid) {
      return { ok: false, error: check.error, status: getNetworkStatus() };
    }
    state.proxyMode = check.mode;
    if (check.mode === 'pac') {
      state.pacScript = check.pacScript;
    } else {
      state.proxyUrl = check.proxyRules;
      state.proxyBypassRules = check.proxyBypassRules;
    }
  } else {
    if (typeof config.proxyUrl === 'string') state.proxyUrl = config.proxyUrl.trim();
    if (typeof config.pacScript === 'string') state.pacScript = config.pacScript.trim();
    if (typeof config.proxyBypassRules === 'string') state.proxyBypassRules = config.proxyBypassRules.trim();
    if (config.proxyMode === 'pac' || config.proxyMode === 'manual') state.proxyMode = config.proxyMode;
  }

  state.proxyEnabled = nextEnabled;
  await applyProxyToAllSessions();
  persistState();
  return { ok: true, status: getNetworkStatus() };
}

async function verifyProxyResolution(targetSession, testUrl = 'https://example.com') {
  if (!targetSession || typeof targetSession.resolveProxy !== 'function') {
    return { resolved: 'UNKNOWN' };
  }
  try {
    const resolved = await targetSession.resolveProxy(testUrl);
    let reachable = null;
    let statusCode = null;
    if (typeof targetSession.fetch === 'function') {
      try {
        const resp = await targetSession.fetch(testUrl, { method: 'HEAD' });
        reachable = resp.ok || resp.status < 500;
        statusCode = resp.status;
      } catch {
        reachable = false;
      }
    }
    return { resolved: resolved || 'DIRECT', reachable, statusCode };
  } catch (err) {
    return { resolved: 'ERROR', error: err.message };
  }
}

function getNetworkStatus() {
  const activeDoh = state.dohEnabled
    ? state.dohProvider === 'custom' && state.customDohUrl
      ? { id: 'custom', name: 'DoH Kustom', badge: 'Kustom', server: state.customDohUrl }
      : DOH_PROVIDERS[state.dohProvider] || DOH_PROVIDERS.cloudflare
    : DOH_PROVIDERS.off;
  return {
    dohEnabled: state.dohEnabled,
    dohProvider: state.dohProvider,
    customDohUrl: state.customDohUrl,
    activeDoh,
    availableDohProviders: Object.values(DOH_PROVIDERS).filter((p) => p.id !== 'off'),
    proxyEnabled: state.proxyEnabled,
    proxyMode: state.proxyMode,
    proxyUrl: state.proxyUrl,
    proxyBypassRules: state.proxyBypassRules,
    pacScript: state.pacScript
  };
}

module.exports = {
  DOH_PROVIDERS,
  initNetworkPrivacy,
  registerNetworkSession,
  setDohConfig,
  setProxyConfig,
  verifyProxyResolution,
  getNetworkStatus,
  validateProxyConfig,
  buildElectronProxyConfig
};
