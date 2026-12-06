#!/usr/bin/env node
/**
 * Convert standard WireGuard `.conf` or upstream proxy URLs into verified
 * SagerNet/sing-box v1.14.8 JSON configuration for NEXA Kitt Browser.
 */

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const DOH_PRESETS = {
  cloudflare: { label: 'Cloudflare DoH (1.1.1.1)', server: '1.1.1.1', path: '/dns-query' },
  quad9: { label: 'Quad9 DoH (9.9.9.9)', server: '9.9.9.9', path: '/dns-query' },
  adguard: { label: 'AdGuard DoH (94.140.14.14)', server: '94.140.14.14', path: '/dns-query' },
};

function splitCsv(value) {
  return String(value || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function parseEndpoint(rawEndpoint) {
  const value = String(rawEndpoint || '').trim();
  if (!value) {
    throw new Error('WireGuard [Peer] Endpoint is required (e.g. 203.0.113.10:51820).');
  }

  let host = '';
  let portStr = '';
  if (value.startsWith('[')) {
    const endBracket = value.indexOf(']:');
    if (endBracket === -1) {
      throw new Error(`Invalid IPv6 Endpoint format: ${value}`);
    }
    host = value.slice(1, endBracket).trim();
    portStr = value.slice(endBracket + 2).trim();
  } else {
    const lastColon = value.lastIndexOf(':');
    if (lastColon <= 0) {
      throw new Error(`Endpoint must include host:port: ${value}`);
    }
    host = value.slice(0, lastColon).trim();
    portStr = value.slice(lastColon + 1).trim();
  }

  const port = Number.parseInt(portStr, 10);
  if (!host || !Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`Invalid Endpoint host or port: ${value}`);
  }
  return { host, port };
}

/**
 * Parse a standard WireGuard INI configuration string into structured fields.
 */
export function parseWireGuardConf(confText) {
  const text = String(confText || '').trim();
  if (!text) {
    throw new Error('WireGuard configuration is empty.');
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

    if (section === 'interface') {
      iface[key] = val;
    } else if (section === 'peer') {
      peer[key] = val;
    }
  }

  const privateKey = iface.privatekey || '';
  const addresses = splitCsv(iface.address);
  const dns = splitCsv(iface.dns);
  const mtu = iface.mtu ? Number.parseInt(iface.mtu, 10) : 1408;

  if (!privateKey) throw new Error('Missing [Interface] PrivateKey.');
  if (addresses.length === 0) throw new Error('Missing [Interface] Address (e.g. 10.66.66.2/32).');
  if (iface.mtu && (!Number.isInteger(mtu) || mtu < 576 || mtu > 9000)) {
    throw new Error(`Invalid [Interface] MTU: ${iface.mtu}`);
  }

  const publicKey = peer.publickey || '';
  if (!publicKey) throw new Error('Missing [Peer] PublicKey.');
  const { host: endpointHost, port: endpointPort } = parseEndpoint(peer.endpoint);

  const allowedIps = splitCsv(peer.allowedips);
  const presharedKey = peer.presharedkey || '';
  const keepalive = peer.persistentkeepalive ? Number.parseInt(peer.persistentkeepalive, 10) : 0;
  const reserved = peer.reserved
    ? splitCsv(peer.reserved).map((n) => Number.parseInt(n, 10))
    : null;

  if (reserved && (reserved.length !== 3 || reserved.some((n) => !Number.isInteger(n) || n < 0 || n > 255))) {
    throw new Error('WireGuard [Peer] Reserved must be 3 comma-separated bytes (e.g. 0,0,0).');
  }

  return {
    privateKey,
    addresses,
    dns,
    mtu,
    publicKey,
    presharedKey,
    endpointHost,
    endpointPort,
    allowedIps: allowedIps.length > 0 ? allowedIps : ['0.0.0.0/0', '::/0'],
    keepalive: Number.isInteger(keepalive) && keepalive > 0 ? keepalive : 0,
    reserved,
  };
}

function buildSharedSkeleton(dohPresetKey = 'cloudflare', listenHost = '127.0.0.1', listenPort = 10808, detourTag = 'wg-ep') {
  const preset = DOH_PRESETS[dohPresetKey] || DOH_PRESETS.cloudflare;
  const port = Number(listenPort);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`Invalid listen port: ${listenPort}`);
  }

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
          detour: detourTag,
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
        listen_port: port,
        set_system_proxy: false,
      },
    ],
  };
}

/**
 * Emit verified SagerNet/sing-box v1.14.8 config JSON for a WireGuard tunnel.
 */
export function buildSingBoxWireGuardConfig(parsed, options = {}) {
  const {
    listenHost = '127.0.0.1',
    listenPort = 10808,
    dohPreset = 'cloudflare',
  } = options;

  const base = buildSharedSkeleton(dohPreset, listenHost, listenPort, 'wg-ep');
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
    ...base,
    endpoints: [
      {
        type: 'wireguard',
        tag: 'wg-ep',
        system: false,
        mtu: parsed.mtu || 1408,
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

/**
 * Emit verified SagerNet/sing-box v1.14.8 config JSON wrapping an upstream SOCKS5/HTTP proxy.
 */
export function buildSingBoxProxyConfig(proxyUrl, options = {}) {
  const {
    listenHost = '127.0.0.1',
    listenPort = 10808,
    dohPreset = 'cloudflare',
  } = options;

  let u;
  try {
    u = new URL(String(proxyUrl || '').trim());
  } catch {
    throw new Error(`Invalid proxy URL: ${proxyUrl}`);
  }

  const scheme = u.protocol.replace(':', '').toLowerCase();
  if (!['socks5', 'socks', 'http'].includes(scheme)) {
    throw new Error(`Unsupported proxy scheme "${scheme}". Use socks5:// or http://.`);
  }
  const port = Number.parseInt(u.port, 10);
  if (!u.hostname || !Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`Proxy URL must specify valid host and port: ${proxyUrl}`);
  }

  const outbound = {
    type: scheme === 'http' ? 'http' : 'socks',
    tag: 'proxy-out',
    server: u.hostname,
    server_port: port,
  };
  if (u.username) outbound.username = decodeURIComponent(u.username);
  if (u.password) outbound.password = decodeURIComponent(u.password);

  const base = buildSharedSkeleton(dohPreset, listenHost, listenPort, 'proxy-out');
  return {
    ...base,
    outbounds: [
      outbound,
      { type: 'direct', tag: 'direct' },
    ],
    route: {
      rules: [
        { action: 'sniff' },
        { protocol: 'dns', action: 'hijack-dns' },
        { ip_is_private: true, outbound: 'direct' },
      ],
      final: 'proxy-out',
      default_domain_resolver: 'dns-local',
    },
  };
}

function parseCliArgs(argv) {
  const opts = {
    input: '',
    output: '',
    port: 10808,
    doh: 'cloudflare',
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if ((arg === '--input' || arg === '-i') && argv[i + 1]) {
      opts.input = path.resolve(argv[i + 1]);
      i += 1;
    } else if ((arg === '--output' || arg === '-o') && argv[i + 1]) {
      opts.output = path.resolve(argv[i + 1]);
      i += 1;
    } else if ((arg === '--port' || arg === '-p') && argv[i + 1]) {
      opts.port = Number.parseInt(argv[i + 1], 10);
      i += 1;
    } else if (arg === '--doh' && argv[i + 1]) {
      opts.doh = argv[i + 1].toLowerCase();
      i += 1;
    } else if (arg === '--help' || arg === '-h') {
      console.log('Usage: node wireguard-to-singbox.mjs --input wg0.conf [--output config.json] [--port 10808] [--doh cloudflare|quad9|adguard]');
      process.exit(0);
    } else {
      throw new Error(`Unknown CLI argument: ${arg}`);
    }
  }
  return opts;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const opts = parseCliArgs(process.argv.slice(2));
    if (!opts.input) {
      throw new Error('Missing required --input <wg0.conf> file.');
    }
    const raw = fs.readFileSync(opts.input, 'utf8');
    const parsed = parseWireGuardConf(raw);
    const cfg = buildSingBoxWireGuardConfig(parsed, {
      listenPort: opts.port,
      dohPreset: opts.doh,
    });
    const formatted = `${JSON.stringify(cfg, null, 2)}\n`;
    if (opts.output) {
      fs.mkdirSync(path.dirname(opts.output), { recursive: true });
      fs.writeFileSync(opts.output, formatted, 'utf8');
      console.log(`Wrote sing-box v1.14.8 config to ${opts.output}`);
    } else {
      process.stdout.write(formatted);
    }
  } catch (err) {
    console.error(`Error: ${err.message}`);
    process.exit(1);
  }
}
