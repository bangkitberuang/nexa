const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const vpnCore = require('../nexa-vpn-extension/vpn-core.js');

let parseWireGuardConf;
let buildSingBoxWireGuardConfig;
let buildSingBoxProxyConfig;

test.before(async () => {
  ({
    parseWireGuardConf,
    buildSingBoxWireGuardConfig,
    buildSingBoxProxyConfig,
  } = await import('../brave-engine/vpn/wireguard-to-singbox.mjs'));
});

const SAMPLE_WG_CONF = `
[Interface]
PrivateKey = cPrivateKeySampleBase64ValueHere1234567890=
Address = 10.66.66.2/32, fd42:42:42::2/128
DNS = 1.1.1.1
MTU = 1380

[Peer]
PublicKey = pPublicKeySampleBase64ValueHere1234567890A=
PresharedKey = sPresharedKeySampleBase64ValueHere1234567=
Endpoint = 203.0.113.42:51820
AllowedIPs = 0.0.0.0/0, ::/0
PersistentKeepalive = 25
Reserved = 1, 2, 3
`;

test('vpn-engine.json and nexa-vpn-extension manifest stay pinned and version-synced', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const vpnMeta = JSON.parse(fs.readFileSync(path.join(ROOT, 'brave-engine/vpn/vpn-engine.json'), 'utf8'));
  const extManifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'nexa-vpn-extension/manifest.json'), 'utf8'));

  assert.equal(vpnMeta.name, 'sing-box');
  assert.equal(vpnMeta.version, '1.14.8');
  assert.match(vpnMeta.windowsAmd64.sha256, /^[0-9a-f]{64}$/);
  assert.match(vpnMeta.windowsAmd64.url, /^https:\/\/github\.com\/SagerNet\/sing-box\/releases\/download\/v1\.14\.8\//);

  assert.equal(extManifest.manifest_version, 3);
  assert.equal(extManifest.version, pkg.version);
  assert.deepEqual(extManifest.permissions, ['proxy', 'privacy', 'storage']);

  for (const iconPath of Object.values(extManifest.icons)) {
    assert.ok(fs.existsSync(path.join(ROOT, 'nexa-vpn-extension', iconPath)), `Missing extension icon: ${iconPath}`);
  }
});

test('wireguard-to-singbox parses IPv4/IPv6 configs and emits verified sing-box v1.14.8 JSON', () => {
  const parsed = parseWireGuardConf(SAMPLE_WG_CONF);
  assert.equal(parsed.mtu, 1380);
  assert.deepEqual(parsed.addresses, ['10.66.66.2/32', 'fd42:42:42::2/128']);
  assert.equal(parsed.endpointHost, '203.0.113.42');
  assert.equal(parsed.endpointPort, 51820);
  assert.equal(parsed.keepalive, 25);
  assert.deepEqual(parsed.reserved, [1, 2, 3]);

  const sb = buildSingBoxWireGuardConfig(parsed, { listenPort: 10809, dohPreset: 'quad9' });
  assert.equal(sb.inbounds[0].type, 'mixed');
  assert.equal(sb.inbounds[0].listen, '127.0.0.1');
  assert.equal(sb.inbounds[0].listen_port, 10809);
  assert.equal(sb.dns.servers[0].type, 'https');
  assert.equal(sb.dns.servers[0].server, '9.9.9.9');
  assert.equal(sb.dns.servers[0].detour, 'wg-ep');
  assert.equal(sb.endpoints[0].type, 'wireguard');
  assert.equal(sb.endpoints[0].system, false);
  assert.equal(sb.endpoints[0].peers[0].address, '203.0.113.42');
  assert.equal(sb.endpoints[0].peers[0].port, 51820);
  assert.equal(sb.route.final, 'wg-ep');
  assert.equal(sb.route.rules.some((r) => r.ip_is_private === true && r.outbound === 'direct'), true);

  const ipv6Conf = SAMPLE_WG_CONF.replace('203.0.113.42:51820', '[2001:db8::1]:51820');
  const parsed6 = parseWireGuardConf(ipv6Conf);
  assert.equal(parsed6.endpointHost, '2001:db8::1');
  assert.equal(parsed6.endpointPort, 51820);

  const proxyCfg = buildSingBoxProxyConfig('socks5://user:pass@198.51.100.5:1080', { listenPort: 10808 });
  assert.equal(proxyCfg.outbounds[0].type, 'socks');
  assert.equal(proxyCfg.outbounds[0].server, '198.51.100.5');
  assert.equal(proxyCfg.outbounds[0].username, 'user');

  assert.throws(() => parseWireGuardConf('[Interface]\nPrivateKey = abc'), /Address/);
});

test('nexa-vpn-extension vpn-core validates proxy states, protects LAN bypass, and converts WireGuard', () => {
  assert.deepEqual(vpnCore.buildChromeProxyConfig({ enabled: false }), { mode: 'direct' });

  const sbProxy = vpnCore.buildChromeProxyConfig({
    enabled: true,
    mode: 'singbox',
    port: 10808,
    bypassLan: true,
  });
  assert.equal(sbProxy.mode, 'fixed_servers');
  assert.equal(sbProxy.rules.singleProxy.scheme, 'socks5');
  assert.equal(sbProxy.rules.singleProxy.host, '127.0.0.1');
  assert.equal(sbProxy.rules.singleProxy.port, 10808);
  assert.ok(sbProxy.rules.bypassList.includes('192.168.0.0/16'));

  const customHttp = vpnCore.buildChromeProxyConfig({
    enabled: true,
    mode: 'custom',
    scheme: 'http',
    host: 'proxy.example.com',
    port: 8080,
    bypassLan: false,
  });
  assert.equal(customHttp.rules.singleProxy.scheme, 'http');
  assert.equal(customHttp.rules.bypassList.includes('192.168.0.0/16'), false);

  const pac = vpnCore.buildChromeProxyConfig({
    enabled: true,
    mode: 'pac',
    pacScript: "function FindProxyForURL(url, host) { return 'DIRECT'; }",
  });
  assert.equal(pac.mode, 'pac_script');

  assert.equal(vpnCore.validateProxyState({ enabled: true, mode: 'custom', host: '', port: 1080 }).ok, false);
  assert.equal(vpnCore.validateProxyState({ enabled: true, mode: 'singbox', port: 99999 }).ok, false);
  assert.equal(vpnCore.validateProxyState({ enabled: true, mode: 'pac', pacScript: 'return 1;' }).ok, false);

  const converted = vpnCore.convertWireGuardToSingBox(SAMPLE_WG_CONF, { listenPort: 10808, dohPreset: 'adguard' });
  assert.equal(converted.dns.servers[0].server, '94.140.14.14');
  assert.equal(converted.endpoints[0].type, 'wireguard');
});

test('nexa-vpn-extension popup UI follows anti-slop, accessibility, and Bangkit Beruang Ecosystem rules', () => {
  const html = fs.readFileSync(path.join(ROOT, 'nexa-vpn-extension/popup.html'), 'utf8');
  const css = fs.readFileSync(path.join(ROOT, 'nexa-vpn-extension/popup.css'), 'utf8');
  const js = fs.readFileSync(path.join(ROOT, 'nexa-vpn-extension/popup.js'), 'utf8');

  const emojiRegex = /\p{Extended_Pictographic}/u;
  assert.equal(emojiRegex.test(html), false, 'popup.html must not contain emojis');
  assert.equal(emojiRegex.test(js), false, 'popup.js must not contain emojis');
  assert.equal(html.includes('—'), false, 'popup.html must not contain em dashes');
  assert.equal(js.includes('—'), false, 'popup.js must not contain em dashes');
  assert.equal(/transition\s*:\s*all\b/i.test(css), false, 'popup.css must not use transition: all');

  assert.match(css, /data-theme="dark"/);
  assert.match(css, /data-theme="light"/);
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
  assert.match(html, /BANGKIT/);
  assert.match(html, /Beruang Ecosystem/);

  for (const match of js.matchAll(/document\.getElementById\('([^']+)'\)/g)) {
    const id = match[1];
    assert.ok(html.includes(`id="${id}"`), `popup.js references missing HTML id="${id}"`);
  }
});
