/**
 * NEXA Kitt Browser - Multi-Profile & Chrome Import Manager
 */

const fs = require('fs');
const path = require('path');
const os = require('os');

const CHROME_USER_DATA = path.join(os.homedir(), 'AppData', 'Local', 'Google', 'Chrome', 'User Data');
let activeProfileId = 'Default';
let showPickerOnStartup = true;

function getChromeProfiles() {
  const localStatePath = path.join(CHROME_USER_DATA, 'Local State');
  if (!fs.existsSync(localStatePath)) {
    return [];
  }

  try {
    const data = JSON.parse(fs.readFileSync(localStatePath, 'utf8'));
    const infoCache = data.profile?.info_cache || {};

    const profiles = [];
    for (const [folderName, info] of Object.entries(infoCache)) {
      const avatarPath = path.join(CHROME_USER_DATA, folderName, 'Google Profile Picture.png');
      const hasCustomAvatar = fs.existsSync(avatarPath);
      
      // Check for bookmarks
      const bookmarksPath = path.join(CHROME_USER_DATA, folderName, 'Bookmarks');
      const hasBookmarks = fs.existsSync(bookmarksPath);

      profiles.push({
        id: folderName,
        name: info.name || folderName,
        gaiaName: info.gaia_given_name || info.name || folderName,
        avatarUrl: hasCustomAvatar ? `file://${avatarPath.replace(/\\/g, '/')}` : null,
        initial: (info.name || folderName).charAt(0).toUpperCase(),
        hasBookmarks: hasBookmarks,
        folderName: folderName
      });
    }

    // Sort to place Asistensi, Kitt, Bangkit prominently
    return profiles.sort((a, b) => a.name.localeCompare(b.name));
  } catch (err) {
    console.error('[NEXA Profiles] Failed to read Chrome profiles:', err);
    return [];
  }
}

function getChromeBookmarks(profileId = 'Default') {
  const bookmarksPath = path.join(CHROME_USER_DATA, profileId, 'Bookmarks');
  if (!fs.existsSync(bookmarksPath)) return [];

  try {
    const raw = JSON.parse(fs.readFileSync(bookmarksPath, 'utf8'));
    const results = [];

    function extractBookmarks(node) {
      if (!node) return;
      if (node.type === 'url' && node.url && node.name) {
        results.push({ name: node.name, url: node.url });
      } else if (node.children) {
        node.children.forEach(extractBookmarks);
      }
    }

    if (raw.roots?.bookmark_bar) extractBookmarks(raw.roots.bookmark_bar);
    if (raw.roots?.other) extractBookmarks(raw.roots.other);

    return results.slice(0, 30); // Top 30 bookmarks
  } catch (err) {
    console.error('[NEXA Profiles] Failed to read bookmarks:', err);
    return [];
  }
}

function setActiveProfile(profileId) {
  activeProfileId = profileId;
  return activeProfileId;
}

function getActiveProfile() {
  const profiles = getChromeProfiles();
  return profiles.find(p => p.id === activeProfileId) || {
    id: 'Default',
    name: 'Kitt',
    initial: 'K',
    avatarUrl: null
  };
}

module.exports = {
  getChromeProfiles,
  getChromeBookmarks,
  setActiveProfile,
  getActiveProfile,
  showPickerOnStartup
};
