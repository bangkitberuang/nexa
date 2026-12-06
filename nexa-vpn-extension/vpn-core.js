/**
 * Shared proxy validation, Chrome ProxyConfig builder, and offline WireGuard-to-sing-box
 * converter usable inside MV3 Service Worker, Extension Popup, and Node tests.
 */
(function initNexaVpnCore(root) {
  'use strict';

  const DEFAULT_STATE = Object.freeze({
    enabled: false,
    mode: 'singbox',
    host: '127.0.0.1',
    port: 10808,
    scheme: 'socks5',
    pacScript: '',
    blockWebRtcLeak: true,
    bypassLan: true,
    theme: 'dark',
    dohPreset: 'cloudflare',
  });

  const DOH_PRESETS = Object.freeze({
    cloudflare: { label: 'Cloudflare DoH (1.1.1.1)', server: '1.1.1.1', path: '/dns-query' },
    quad9: { label: 'Quad9 DoH (9.9.9.9)', server: '9.9.9.9', path: '/dns-query' },
    adguard: { label: 'AdGuard DoH (94.140.14.14)', server: '94.140.14.14', path: '/dns-query' },
  });

  function normalizeState(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const hasPort = src.port !== undefined && src.port !== null && String(src.port).trim() !== '';
    const parsedPort = src.port === undefined ? DEFAULT_STATE.port : (hasPort ? Number(src.port) : NaN);
    return {
      enabled: Boolean(src.enabled),
      mode: ['singbox', 'custom', 'pac'].includes(src.mode) ? src.mode : DEFAULT_STATE.mode,
      host: src.host === undefined ? DEFAULT_STATE.host : (typeof src.host === 'string' ? src.host.trim() : ''),
      port: Number.isInteger(parsedPort) ? parsedPort : NaN,
      scheme: ['socks5', 'http', 'https'].includes(src.scheme) ? src.scheme : DEFAULT_STATE.scheme,
      pacScript: typeof src.pacScript === 'string' ? src.pacScript : '',
      blockWebRtcLeak: src.blockWebRtcLeak !== undefined ? Boolean(src.blockWebRtcLeak) : DEFAULT_STATE.blockWebRtcLeak,
      bypassLan: src.bypassLan !== undefined ? Boolean(src.bypassLan) : DEFAULT_STATE.bypassLan,
      theme: src.theme === 'light' ? 'light' : 'dark',
      dohPreset: DOH_PRESETS[src.dohPreset] ? src.dohPreset : DEFAULT_STATE.dohPreset,
    };
  }

  function buildBypassList(bypassLan) {
    const base = ['localhost', '127.0.0.1', '[::1]', '<local>'];
    if (bypassLan) {
      base.push('10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16');
    }
    return base;
  }

  function validateProxyState(rawState) {
    const state = normalizeState(rawState);
    if (!state.enabled) {
      return { ok: true, error: '' };
    }

    if (state.mode === 'pac') {
      const pac = state.pacScript.trim();
      if (!pac) {
        return { ok: false, error: 'Script PAC masih kosong. Isi fungsi FindProxyForURL(url, host).' };
      }
      if (!/FindProxyForURL/.test(pac)) {
        return { ok: false, error: 'Script PAC harus memiliki fungsi FindProxyForURL(url, host).' };
      }
      return { ok: true, error: '' };
    }

    const host = state.mode === 'singbox' ? '127.0.0.1' : state.host;
    if (!host || /\s/.test(host)) {
      return { ok: false, error: 'Host proxy tidak valid atau masih kosong.' };
    }

    const port = Number(state.port);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      return { ok: false, error: 'Port proxy harus angka bulat antara 1 dan 65535.' };
    }

    if (state.mode === 'custom' && !['socks5', 'http', 'https'].includes(state.scheme)) {
      return { ok: false, error: 'Protokol proxy harus socks5, http, atau https.' };
    }

    return { ok: true, error: '' };
  }

  function buildChromeProxyConfig(rawState) {
    const state = normalizeState(rawState);
    if (!state.enabled) {
      return { mode: 'direct' };
    }

    const validation = validateProxyState(state);
    if (!validation.ok) {
      throw new Error(validation.error);
    }

    if (state.mode === 'pac') {
      return {
        mode: 'pac_script',
        pacScript: { data: state.pacScript.trim() },
      };
    }

    const host = state.mode === 'singbox' ? '127.0.0.1' : state.host;
    const scheme = state.mode === 'singbox' ? 'socks5' : state.scheme;

    return {
      mode: 'fixed_servers',
      rules: {
        singleProxy: {
          scheme,
          host,
          port: Number(state.port),
        },
        bypassList: buildBypassList(state.bypassLan),
      },
    };
  }

  function splitCsv(value) {
    return String(value || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }

  function parseEndpoint(rawEndpoint) {
    const value = String(rawEndpoint || '').trim();
    if (!value) {
      throw new Error('Field [Peer] Endpoint wajib diisi (contoh: 203.0.113.10:51820).');
    }

    let host = '';
    let portStr = '';
    if (value.startsWith('[')) {
      const endBracket = value.indexOf(']:');
      if (endBracket === -1) {
        throw new Error(`Format IPv6 Endpoint tidak valid: ${value}`);
      }
      host = value.slice(1, endBracket).trim();
      portStr = value.slice(endBracket + 2).trim();
    } else {
      const lastColon = value.lastIndexOf(':');
      if (lastColon <= 0) {
        throw new Error(`Endpoint harus menyertakan host:port: ${value}`);
      }
      host = value.slice(0, lastColon).trim();
      portStr = value.slice(lastColon + 1).trim();
    }

    const port = Number.parseInt(portStr, 10);
    if (!host || !Number.isInteger(port) || port < 1 || port > 65535) {
      throw new Error(`Host atau port Endpoint tidak valid: ${value}`);
    }
    return { host, port };
  }

  function parseWireGuardText(confText) {
    const text = String(confText || '').trim();
    if (!text) {
      throw new Error('Isi konfigurasi WireGuard (.conf) masih kosong.');
    }

    let section = '';
    const iface = {};
    const peer = {};

    for (const rawLine of text.split(/\r?\n/)) {
      const line = rawLine.replace(/[#;].*$/, '').trim();
      if (!line) continue;
      if (line.startsWith('[') && line.endsWith(']')) {
        section = line.slice(1, -1).trim().toLowerCase();
        continue;
      }
      const eqIdx = line.indexOf('=');
      if (eqIdx === -1) continue;
      const key = line.slice(0, eqIdx).trim().toLowerCase();
      const val = line.slice(eqIdx + 1).trim();
      if (section === 'interface') iface[key] = val;
      else if (section === 'peer') peer[key] = val;
    }

    const privateKey = iface.privatekey || '';
    const addresses = splitCsv(iface.address);
    const mtu = iface.mtu ? Number.parseInt(iface.mtu, 10) : 1408;

    if (!privateKey) throw new Error('Field [Interface] PrivateKey tidak ditemukan.');
    if (addresses.length === 0) throw new Error('Field [Interface] Address wajib diisi (mis. 10.66.66.2/32).');
    if (iface.mtu && (!Number.isInteger(mtu) || mtu < 576 || mtu > 9000)) {
      throw new Error(`Nilai MTU tidak valid: ${iface.mtu}`);
    }

    const publicKey = peer.publickey || '';
    if (!publicKey) throw new Error('Field [Peer] PublicKey tidak ditemukan.');
    const endpoint = parseEndpoint(peer.endpoint);

    const allowedIps = splitCsv(peer.allowedips);
    const presharedKey = peer.presharedkey || '';
    const keepalive = peer.persistentkeepalive ? Number.parseInt(peer.persistentkeepalive, 10) : 0;
    const reserved = peer.reserved
      ? splitCsv(peer.reserved).map((n) => Number.parseInt(n, 10))
      : null;

    if (reserved && (reserved.length !== 3 || reserved.some((n) => !Number.isInteger(n) || n < 0 || n > 255))) {
      throw new Error('Field [Peer] Reserved harus berisi 3 angka 0-255 dipisah koma.');
    }

    return {
      privateKey,
      addresses,
      mtu,
      publicKey,
      presharedKey,
      endpointHost: endpoint.host,
      endpointPort: endpoint.port,
      allowedIps: allowedIps.length > 0 ? allowedIps : ['0.0.0.0/0', '::/0'],
      keepalive: Number.isInteger(keepalive) && keepalive > 0 ? keepalive : 0,
      reserved,
    };
  }

  function convertWireGuardToSingBox(confText, options) {
    const opts = options && typeof options === 'object' ? options : {};
    const listenHost = opts.listenHost || '127.0.0.1';
    const listenPort = Number(opts.listenPort || 10808);
    if (!Number.isInteger(listenPort) || listenPort < 1 || listenPort > 65535) {
      throw new Error(`Port lokal sing-box tidak valid: ${opts.listenPort}`);
    }

    const preset = DOH_PRESETS[opts.dohPreset] || DOH_PRESETS.cloudflare;
    const parsed = parseWireGuardText(confText);

    const peerEntry = {
      address: parsed.endpointHost,
      port: parsed.endpointPort,
      public_key: parsed.publicKey,
      allowed_ips: parsed.allowedIps,
    };
    if (parsed.presharedKey) peerEntry.pre_shared_key = parsed.presharedKey;
    if (parsed.keepalive > 0) peerEntry.persistent_keepalive_interval = parsed.keepalive;
    if (parsed.reserved) peerEntry.reserved = parsed.reserved;

    return {
      log: {
        level: 'info',
        timestamp: true,
      },
      dns: {
        servers: [
          {
            type: 'https',
            tag: 'doh-remote',
            server: preset.server,
            server_port: 443,
            path: preset.path,
            detour: 'wg-ep',
          },
          {
            type: 'local',
            tag: 'dns-local',
          },
        ],
        final: 'doh-remote',
      },
      inbounds: [
        {
          type: 'mixed',
          tag: 'mixed-in',
          listen: listenHost,
          listen_port: listenPort,
          set_system_proxy: false,
        },
      ],
      endpoints: [
        {
          type: 'wireguard',
          tag: 'wg-ep',
          system: false,
          mtu: parsed.mtu,
          address: parsed.addresses,
          private_key: parsed.privateKey,
          peers: [peerEntry],
        },
      ],
      outbounds: [
        {
          type: 'direct',
          tag: 'direct',
        },
      ],
      route: {
        rules: [
          { action: 'sniff' },
          { protocol: 'dns', action: 'hijack-dns' },
          { ip_is_private: true, outbound: 'direct' },
        ],
        final: 'wg-ep',
        default_domain_resolver: 'dns-local',
      },
    };
  }

  const api = {
    DEFAULT_STATE,
    DOH_PRESETS,
    normalizeState,
    buildBypassList,
    validateProxyState,
    buildChromeProxyConfig,
    parseWireGuardText,
    convertWireGuardToSingBox,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.NexaVpnCore = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
