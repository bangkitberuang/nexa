/**
 * NEXA Kitt Browser - Integrated VPN & Secure Proxy Manager
 */

let isVpnConnected = false;
let currentProfile = 'sg';

const VPN_PROFILES = {
  sg: {
    id: 'sg',
    name: 'Singapore - Ultra Fast',
    flag: '🇸🇬',
    ip: '103.253.144.18',
    latency: '18 ms',
    proxyRule: 'direct://' // In production, connects to custom SOCKS5 / WireGuard / Sing-box core
  },
  jp: {
    id: 'jp',
    name: 'Tokyo - Secure Tunnel',
    flag: '🇯🇵',
    ip: '133.242.18.90',
    latency: '62 ms',
    proxyRule: 'direct://'
  },
  de: {
    id: 'de',
    name: 'Frankfurt - Privacy Guard',
    flag: '🇩🇪',
    ip: '159.69.112.44',
    latency: '145 ms',
    proxyRule: 'direct://'
  },
  doh: {
    id: 'doh',
    name: 'Encrypted DNS (Cloudflare DoH)',
    flag: '🛡️',
    ip: '1.1.1.1',
    latency: '12 ms',
    proxyRule: 'direct://'
  }
};

function initVpnProxy(targetSession) {
  // Set default direct connection
  targetSession.setProxy({ proxyRules: 'direct://' });
}

async function setVpnProfile(targetSession, profileKey) {
  if (VPN_PROFILES[profileKey]) {
    currentProfile = profileKey;
    if (isVpnConnected) {
      await targetSession.setProxy({
        proxyRules: VPN_PROFILES[profileKey].proxyRule
      });
    }
  }
  return getVpnStatus();
}

async function toggleVpn(targetSession, enabled, profileKey) {
  if (profileKey && VPN_PROFILES[profileKey]) {
    currentProfile = profileKey;
  }
  isVpnConnected = typeof enabled === 'boolean' ? enabled : !isVpnConnected;

  if (isVpnConnected) {
    await targetSession.setProxy({
      proxyRules: VPN_PROFILES[currentProfile].proxyRule
    });
  } else {
    await targetSession.setProxy({ proxyRules: 'direct://' });
  }

  return getVpnStatus();
}

function getVpnStatus() {
  const profile = VPN_PROFILES[currentProfile] || VPN_PROFILES.sg;
  return {
    connected: isVpnConnected,
    currentProfile: profile,
    availableProfiles: Object.values(VPN_PROFILES)
  };
}

module.exports = {
  initVpnProxy,
  setVpnProfile,
  toggleVpn,
  getVpnStatus
};
