/**
 * NEXA Kitt Browser - Cross-Platform Multi-Profile & Chrome Import Manager
 */

const fs = require('fs');
const path = require('path');
const os = require('os');

let activeProfileId = 'Default';
let showPickerOnStartup = false;
let configFilePath = null;

function getChromeUserDataCandidates(platform = process.platform, homeDir = os.homedir(), env = process.env) {
  if (platform === 'win32') {
    const localAppData = env.LOCALAPPDATA || path.join(homeDir, 'AppData', 'Local');
    return [path.join(localAppData, 'Google', 'Chrome', 'User Data')];
  }
  if (platform === 'darwin') {
    return [path.join(homeDir, 'Library', 'Application Support', 'Google', 'Chrome')];
  }
  return [
    path.join(homeDir, '.config', 'google-chrome'),
    path.join(homeDir, '.config', 'chromium')
  ];
}

function findChromeUserDataDir(candidates = getChromeUserDataCandidates()) {
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, 'Local State'))) {
      return dir;
    }
  }
  return null;
}

function initProfileManager(userDataDir) {
  configFilePath = userDataDir ? path.join(userDataDir, 'profile-config.json') : null;
  if (configFilePath && fs.existsSync(configFilePath)) {
    try {
      const cfg = JSON.parse(fs.readFileSync(configFilePath, 'utf8'));
      if (typeof cfg.activeProfileId === 'string' && cfg.activeProfileId.trim()) {
        activeProfileId = cfg.activeProfileId.trim();
      }
      if (typeof cfg.showPickerOnStartup === 'boolean') {
        showPickerOnStartup = cfg.showPickerOnStartup;
      }
    } catch (err) {
      console.warn('[NEXA Profiles] Failed to read profile config:', err.message);
    }
  }
}

function saveProfileConfig() {
  if (!configFilePath) return;
  try {
    fs.mkdirSync(path.dirname(configFilePath), { recursive: true });
    fs.writeFileSync(
      configFilePath,
      JSON.stringify({ activeProfileId, showPickerOnStartup }, null, 2),
      'utf8'
    );
  } catch (err) {
    console.warn('[NEXA Profiles] Failed to save profile config:', err.message);
  }
}

function getChromeProfiles(chromeDirOverride = null) {
  const chromeDir = chromeDirOverride || findChromeUserDataDir();
  if (!chromeDir) return [];

  const localStatePath = path.join(chromeDir, 'Local State');
  if (!fs.existsSync(localStatePath)) return [];

  try {
    const data = JSON.parse(fs.readFileSync(localStatePath, 'utf8'));
    const infoCache = data.profile?.info_cache || {};
    const profiles = [];

    for (const [folderName, info] of Object.entries(infoCache)) {
      const avatarPath = path.join(chromeDir, folderName, 'Google Profile Picture.png');
      const hasCustomAvatar = fs.existsSync(avatarPath);
      const bookmarksPath = path.join(chromeDir, folderName, 'Bookmarks');
      const hasBookmarks = fs.existsSync(bookmarksPath);
      const displayName = info.name || folderName;

      profiles.push({
        id: folderName,
        name: displayName,
        gaiaName: info.gaia_given_name || displayName,
        avatarUrl: hasCustomAvatar ? `file://${avatarPath.replace(/\\/g, '/')}` : null,
        initial: displayName.charAt(0).toUpperCase(),
        hasBookmarks,
        folderName,
        partition: getPartitionForProfile(folderName)
      });
    }

    return profiles.sort((a, b) => a.name.localeCompare(b.name));
  } catch (err) {
    console.error('[NEXA Profiles] Failed to read Chrome profiles:', err);
    return [];
  }
}

function getChromeBookmarksRaw(profileId = 'Default', chromeDirOverride = null) {
  const chromeDir = chromeDirOverride || findChromeUserDataDir();
  if (!chromeDir) return null;

  const bookmarksPath = path.join(chromeDir, profileId, 'Bookmarks');
  if (!fs.existsSync(bookmarksPath)) return null;

  try {
    const raw = JSON.parse(fs.readFileSync(bookmarksPath, 'utf8'));
    return raw.roots || null;
  } catch (err) {
    console.error('[NEXA Profiles] Failed to read raw bookmarks:', err);
    return null;
  }
}

function getChromeBookmarks(profileId = 'Default', chromeDirOverride = null) {
  const chromeDir = chromeDirOverride || findChromeUserDataDir();
  if (!chromeDir) return [];

  const bookmarksPath = path.join(chromeDir, profileId, 'Bookmarks');
  if (!fs.existsSync(bookmarksPath)) return [];

  try {
    const raw = JSON.parse(fs.readFileSync(bookmarksPath, 'utf8'));
    const results = [];

    function extractBookmarks(node) {
      if (!node || results.length >= 30) return;
      if (node.type === 'url' && node.url && node.name) {
        results.push({ name: node.name, url: node.url });
      } else if (Array.isArray(node.children)) {
        for (const child of node.children) {
          extractBookmarks(child);
        }
      }
    }

    if (raw.roots?.bookmark_bar) extractBookmarks(raw.roots.bookmark_bar);
    if (raw.roots?.other) extractBookmarks(raw.roots.other);

    return results.slice(0, 30);
  } catch (err) {
    console.error('[NEXA Profiles] Failed to read bookmarks:', err);
    return [];
  }
}

function getPartitionForProfile(profileId = 'Default') {
  const safeId = String(profileId || 'Default').replace(/[^a-zA-Z0-9_-]/g, '_');
  if (safeId === 'Guest') return 'nexa_guest';
  return `persist:nexa_profile_${safeId}`;
}

function setActiveProfile(profileId) {
  activeProfileId = String(profileId || 'Default').trim() || 'Default';
  saveProfileConfig();
  return getActiveProfile();
}

function setShowPickerOnStartup(enabled) {
  showPickerOnStartup = Boolean(enabled);
  saveProfileConfig();
  return showPickerOnStartup;
}

function getProfileSettings() {
  return {
    activeProfileId,
    showPickerOnStartup
  };
}

function getActiveProfile(chromeDirOverride = null) {
  if (activeProfileId === 'Guest') {
    return {
      id: 'Guest',
      name: 'Mode Tamu',
      initial: 'T',
      avatarUrl: null,
      partition: getPartitionForProfile('Guest')
    };
  }
  const profiles = getChromeProfiles(chromeDirOverride);
  return (
    profiles.find((p) => p.id === activeProfileId) || {
      id: activeProfileId || 'Default',
      name: activeProfileId === 'Default' ? 'Kitt' : activeProfileId,
      initial: (activeProfileId || 'K').charAt(0).toUpperCase(),
      avatarUrl: null,
      partition: getPartitionForProfile(activeProfileId)
    }
  );
}

module.exports = {
  initProfileManager,
  getChromeUserDataCandidates,
  findChromeUserDataDir,
  getChromeProfiles,
  getChromeBookmarks,
  getChromeBookmarksRaw,
  getPartitionForProfile,
  setActiveProfile,
  getActiveProfile,
  setShowPickerOnStartup,
  getProfileSettings
};
