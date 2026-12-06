/**
 * NEXA Kitt Browser - Chrome/Brave-Style Bookmark Manager
 * Per-profile persistent folder tree, full Chrome import, Netscape HTML import/export
 */

const fs = require('fs');
const path = require('path');

let baseUserDataDir = null;
const profileCache = new Map();

function sanitizeProfileId(profileId = 'Default') {
  return String(profileId || 'Default').replace(/[^a-zA-Z0-9_-]/g, '_') || 'Default';
}

function getStorePath(profileId) {
  if (!baseUserDataDir) return null;
  return path.join(baseUserDataDir, `bookmarks_${sanitizeProfileId(profileId)}.json`);
}

function createDefaultStore() {
  const now = Date.now();
  return {
    version: 1,
    showBookmarksBar: true,
    roots: {
      bookmark_bar: {
        id: 'bookmark_bar',
        type: 'folder',
        title: 'Bilah Bookmark',
        dateAdded: now,
        children: [
          { id: 'bm_def_google', type: 'url', title: 'Google', url: 'https://www.google.com', dateAdded: now },
          { id: 'bm_def_yt', type: 'url', title: 'YouTube', url: 'https://www.youtube.com', dateAdded: now },
          { id: 'bm_def_gh', type: 'url', title: 'GitHub', url: 'https://github.com', dateAdded: now },
          { id: 'bm_def_parabot', type: 'url', title: 'KittDesk PARABOT', url: 'https://parabot.kitt.lt', dateAdded: now }
        ]
      },
      other: {
        id: 'other',
        type: 'folder',
        title: 'Bookmark Lainnya',
        dateAdded: now,
        children: []
      }
    }
  };
}

function generateId(prefix = 'bm') {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function initBookmarkManager(userDataDir) {
  baseUserDataDir = userDataDir || null;
  profileCache.clear();
}

function loadStore(profileId = 'Default') {
  const key = sanitizeProfileId(profileId);
  if (profileCache.has(key)) return profileCache.get(key);

  const filePath = getStorePath(key);
  let store = null;
  if (filePath && fs.existsSync(filePath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      if (parsed && parsed.roots && parsed.roots.bookmark_bar && parsed.roots.other) {
        store = parsed;
      }
    } catch (err) {
      console.warn('[NEXA Bookmarks] Failed to parse store:', err.message);
    }
  }
  if (!store) {
    store = createDefaultStore();
  }
  profileCache.set(key, store);
  return store;
}

function saveStore(profileId = 'Default') {
  const key = sanitizeProfileId(profileId);
  const store = loadStore(key);
  const filePath = getStorePath(key);
  if (!filePath) return;
  try {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(store, null, 2), 'utf8');
  } catch (err) {
    console.warn('[NEXA Bookmarks] Failed to save store:', err.message);
  }
}

function findNodeAndParent(rootNode, targetId, parent = null) {
  if (!rootNode) return null;
  if (rootNode.id === targetId) {
    return { node: rootNode, parent };
  }
  if (Array.isArray(rootNode.children)) {
    for (const child of rootNode.children) {
      const found = findNodeAndParent(child, targetId, rootNode);
      if (found) return found;
    }
  }
  return null;
}

function locateNode(store, nodeId) {
  return (
    findNodeAndParent(store.roots.bookmark_bar, nodeId, null) ||
    findNodeAndParent(store.roots.other, nodeId, null)
  );
}

function findBookmarkByUrlInNode(node, url) {
  if (!node) return null;
  if (node.type === 'url' && node.url === url) return node;
  if (Array.isArray(node.children)) {
    for (const child of node.children) {
      const match = findBookmarkByUrlInNode(child, url);
      if (match) return match;
    }
  }
  return null;
}

function findBookmarkByUrl(profileId, url) {
  if (!url) return null;
  const store = loadStore(profileId);
  const inBar = findBookmarkByUrlInNode(store.roots.bookmark_bar, url);
  if (inBar) return { node: inBar, parentId: findParentId(store, inBar.id) };
  const inOther = findBookmarkByUrlInNode(store.roots.other, url);
  if (inOther) return { node: inOther, parentId: findParentId(store, inOther.id) };
  return null;
}

function findParentId(store, nodeId) {
  const res = locateNode(store, nodeId);
  return res && res.parent ? res.parent.id : null;
}

function listFolders(profileId = 'Default') {
  const store = loadStore(profileId);
  const folders = [];

  function walk(node, depth = 0) {
    if (!node || node.type !== 'folder') return;
    folders.push({ id: node.id, title: node.title, depth });
    if (Array.isArray(node.children)) {
      for (const child of node.children) walk(child, depth + 1);
    }
  }

  walk(store.roots.bookmark_bar, 0);
  walk(store.roots.other, 0);
  return folders;
}

function getBookmarksTree(profileId = 'Default') {
  const store = loadStore(profileId);
  return {
    showBookmarksBar: Boolean(store.showBookmarksBar),
    roots: JSON.parse(JSON.stringify(store.roots)),
    folders: listFolders(profileId)
  };
}

function setBookmarksBarVisible(profileId = 'Default', visible) {
  const store = loadStore(profileId);
  store.showBookmarksBar = Boolean(visible);
  saveStore(profileId);
  return store.showBookmarksBar;
}

function normalizeBookmarkUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function addBookmark(profileId = 'Default', { title, url, parentId = 'bookmark_bar', favicon = null } = {}) {
  const cleanUrl = normalizeBookmarkUrl(url);
  if (!cleanUrl) throw new Error('URL bookmark wajib diisi.');

  const store = loadStore(profileId);
  const targetParent = locateNode(store, parentId)?.node || store.roots.bookmark_bar;
  if (targetParent.type !== 'folder') {
    throw new Error('Target induk bukan folder.');
  }

  // Avoid duplicate URL inside same folder
  const existing = targetParent.children.find((c) => c.type === 'url' && c.url === cleanUrl);
  if (existing) {
    if (title) existing.title = String(title).trim();
    if (favicon) existing.favicon = favicon;
    saveStore(profileId);
    return existing;
  }

  const node = {
    id: generateId('bm'),
    type: 'url',
    title: String(title || cleanUrl).trim(),
    url: cleanUrl,
    favicon: favicon || null,
    dateAdded: Date.now()
  };
  targetParent.children.push(node);
  saveStore(profileId);
  return node;
}

function addFolder(profileId = 'Default', { title, parentId = 'bookmark_bar' } = {}) {
  const cleanTitle = String(title || '').trim() || 'Folder Baru';
  const store = loadStore(profileId);
  const targetParent = locateNode(store, parentId)?.node || store.roots.bookmark_bar;
  if (targetParent.type !== 'folder') {
    throw new Error('Target induk bukan folder.');
  }

  const folder = {
    id: generateId('fld'),
    type: 'folder',
    title: cleanTitle,
    dateAdded: Date.now(),
    children: []
  };
  targetParent.children.push(folder);
  saveStore(profileId);
  return folder;
}

function isDescendant(rootNode, candidateId) {
  if (!rootNode || !Array.isArray(rootNode.children)) return false;
  for (const child of rootNode.children) {
    if (child.id === candidateId || isDescendant(child, candidateId)) return true;
  }
  return false;
}

function updateBookmarkNode(profileId = 'Default', nodeId, updates = {}) {
  if (nodeId === 'bookmark_bar' || nodeId === 'other') {
    throw new Error('Folder utama tidak dapat diubah.');
  }
  const store = loadStore(profileId);
  const found = locateNode(store, nodeId);
  if (!found || !found.node) throw new Error('Bookmark tidak ditemukan.');

  const { node, parent } = found;
  if (typeof updates.title === 'string' && updates.title.trim()) {
    node.title = updates.title.trim();
  }
  if (node.type === 'url' && typeof updates.url === 'string') {
    const normalized = normalizeBookmarkUrl(updates.url);
    if (!normalized) throw new Error('URL tidak valid.');
    node.url = normalized;
  }

  if (updates.parentId && parent && updates.parentId !== parent.id) {
    const newParent = locateNode(store, updates.parentId)?.node;
    if (!newParent || newParent.type !== 'folder') {
      throw new Error('Folder tujuan tidak valid.');
    }
    if (node.id === newParent.id || isDescendant(node, newParent.id)) {
      throw new Error('Tidak dapat memindahkan folder ke dalam dirinya sendiri.');
    }
    parent.children = parent.children.filter((c) => c.id !== node.id);
    newParent.children.push(node);
  }

  saveStore(profileId);
  return node;
}

function moveBookmarkNode(profileId = 'Default', nodeId, targetParentId, targetIndex = null) {
  if (nodeId === 'bookmark_bar' || nodeId === 'other') return false;
  const store = loadStore(profileId);
  const found = locateNode(store, nodeId);
  if (!found || !found.parent) return false;

  const targetParent = locateNode(store, targetParentId)?.node;
  if (!targetParent || targetParent.type !== 'folder') return false;
  if (found.node.id === targetParent.id || isDescendant(found.node, targetParent.id)) return false;

  found.parent.children = found.parent.children.filter((c) => c.id !== nodeId);
  if (typeof targetIndex === 'number' && targetIndex >= 0 && targetIndex <= targetParent.children.length) {
    targetParent.children.splice(targetIndex, 0, found.node);
  } else {
    targetParent.children.push(found.node);
  }

  saveStore(profileId);
  return true;
}

function deleteBookmarkNode(profileId = 'Default', nodeId) {
  if (nodeId === 'bookmark_bar' || nodeId === 'other') {
    throw new Error('Folder utama tidak dapat dihapus.');
  }
  const store = loadStore(profileId);
  const found = locateNode(store, nodeId);
  if (!found || !found.parent) return false;
  found.parent.children = found.parent.children.filter((c) => c.id !== nodeId);
  saveStore(profileId);
  return true;
}

function searchBookmarks(profileId = 'Default', query = '') {
  const store = loadStore(profileId);
  const q = String(query || '').trim().toLowerCase();
  const results = [];

  function walk(node, breadcrumb = []) {
    if (!node) return;
    if (node.type === 'url') {
      if (
        !q ||
        (node.title && node.title.toLowerCase().includes(q)) ||
        (node.url && node.url.toLowerCase().includes(q))
      ) {
        results.push({
          ...node,
          folderPath: breadcrumb.join(' / ')
        });
      }
    } else if (Array.isArray(node.children)) {
      const nextCrumb = node.title ? [...breadcrumb, node.title] : breadcrumb;
      for (const child of node.children) walk(child, nextCrumb);
    }
  }

  walk(store.roots.bookmark_bar, []);
  walk(store.roots.other, []);
  return results;
}

function mergeImportedTree(targetFolder, incomingNodes, stats) {
  if (!Array.isArray(incomingNodes)) return;
  for (const item of incomingNodes) {
    if (!item) continue;
    if (item.type === 'folder') {
      let existingFolder = targetFolder.children.find(
        (c) => c.type === 'folder' && c.title === item.title
      );
      if (!existingFolder) {
        existingFolder = {
          id: generateId('fld'),
          type: 'folder',
          title: item.title || 'Folder Impor',
          dateAdded: Date.now(),
          children: []
        };
        targetFolder.children.push(existingFolder);
        stats.foldersAdded++;
      }
      mergeImportedTree(existingFolder, item.children || [], stats);
    } else if (item.url) {
      const cleanUrl = normalizeBookmarkUrl(item.url);
      if (!cleanUrl) continue;
      const dup = targetFolder.children.some((c) => c.type === 'url' && c.url === cleanUrl);
      if (!dup) {
        targetFolder.children.push({
          id: generateId('bm'),
          type: 'url',
          title: item.title || item.name || cleanUrl,
          url: cleanUrl,
          favicon: item.favicon || null,
          dateAdded: Date.now()
        });
        stats.bookmarksAdded++;
      }
    }
  }
}

function importChromeBookmarksTree(profileId = 'Default', chromeRoots) {
  if (!chromeRoots) return { bookmarksAdded: 0, foldersAdded: 0 };
  const store = loadStore(profileId);
  const stats = { bookmarksAdded: 0, foldersAdded: 0 };

  function convertChromeNode(cNode) {
    if (!cNode) return null;
    if (cNode.type === 'url' && cNode.url) {
      return { type: 'url', title: cNode.name || cNode.url, url: cNode.url };
    }
    if (cNode.type === 'folder' || Array.isArray(cNode.children)) {
      return {
        type: 'folder',
        title: cNode.name || 'Folder Chrome',
        children: (cNode.children || []).map(convertChromeNode).filter(Boolean)
      };
    }
    return null;
  }

  if (chromeRoots.bookmark_bar?.children) {
    const items = chromeRoots.bookmark_bar.children.map(convertChromeNode).filter(Boolean);
    mergeImportedTree(store.roots.bookmark_bar, items, stats);
  }
  if (chromeRoots.other?.children) {
    const items = chromeRoots.other.children.map(convertChromeNode).filter(Boolean);
    mergeImportedTree(store.roots.other, items, stats);
  }

  saveStore(profileId);
  return stats;
}

function escapeHtmlText(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function decodeHtmlText(str) {
  return String(str || '')
    .replace(/&quot;/g, '"')
    .replace(/&gt;/g, '>')
    .replace(/&lt;/g, '<')
    .replace(/&amp;/g, '&');
}

function exportBookmarksHtml(profileId = 'Default') {
  const store = loadStore(profileId);

  function renderFolder(node, indent = '    ', isToolbar = false) {
    const attrs = isToolbar ? ' PERSONAL_TOOLBAR_FOLDER="true"' : '';
    const lines = [
      `${indent}<DT><H3${attrs}>${escapeHtmlText(node.title)}</H3>`,
      `${indent}<DL><p>`
    ];
    for (const child of node.children || []) {
      if (child.type === 'folder') {
        lines.push(...renderFolder(child, indent + '    ', false));
      } else if (child.type === 'url') {
        lines.push(
          `${indent}    <DT><A HREF="${escapeHtmlText(child.url)}">${escapeHtmlText(child.title)}</A>`
        );
      }
    }
    lines.push(`${indent}</DL><p>`);
    return lines;
  }

  return [
    '<!DOCTYPE NETSCAPE-Bookmark-file-1>',
    '<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">',
    '<TITLE>Bookmarks</TITLE>',
    '<H1>Bookmarks</H1>',
    '<DL><p>',
    ...renderFolder(store.roots.bookmark_bar, '    ', true),
    ...renderFolder(store.roots.other, '    ', false),
    '</DL><p>'
  ].join('\n');
}

function parseNetscapeBookmarksHtml(html) {
  const rootBar = [];
  const rootOther = [];
  const stack = [{ children: rootOther, isBar: false }];
  const tokens = String(html || '').match(/<[^>]+>|[^<]+/g) || [];

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i].trim();
    if (!tok) continue;

    if (/^<H3\b/i.test(tok)) {
      const isToolbar = /PERSONAL_TOOLBAR_FOLDER\s*=\s*"?true"?/i.test(tok);
      let title = '';
      if (i + 1 < tokens.length && !tokens[i + 1].startsWith('<')) {
        title = decodeHtmlText(tokens[i + 1].trim());
        i++;
      }
      const folder = { type: 'folder', title: title || 'Folder Impor', children: [], _isToolbar: isToolbar };
      stack[stack.length - 1]._pendingFolder = folder;
    } else if (/^<DL\b/i.test(tok)) {
      const parent = stack[stack.length - 1];
      if (parent._pendingFolder) {
        const pending = parent._pendingFolder;
        delete parent._pendingFolder;
        if (stack.length === 1 && pending._isToolbar) {
          stack.push({ children: rootBar, isBar: true });
        } else {
          parent.children.push(pending);
          stack.push(pending);
        }
      }
    } else if (/^<\/DL>/i.test(tok)) {
      if (stack.length > 1) stack.pop();
    } else if (/^<A\b/i.test(tok)) {
      const hrefMatch = tok.match(/HREF\s*=\s*"([^"]+)"/i) || tok.match(/HREF\s*=\s*'([^']+)'/i);
      let title = '';
      if (i + 1 < tokens.length && !tokens[i + 1].startsWith('<')) {
        title = decodeHtmlText(tokens[i + 1].trim());
        i++;
      }
      if (hrefMatch && hrefMatch[1]) {
        stack[stack.length - 1].children.push({
          type: 'url',
          title: title || hrefMatch[1],
          url: hrefMatch[1]
        });
      }
    }
  }

  return { bar: rootBar, other: rootOther };
}

function importBookmarksHtml(profileId = 'Default', html) {
  const parsed = parseNetscapeBookmarksHtml(html);
  const store = loadStore(profileId);
  const stats = { bookmarksAdded: 0, foldersAdded: 0 };
  mergeImportedTree(store.roots.bookmark_bar, parsed.bar, stats);
  mergeImportedTree(store.roots.other, parsed.other, stats);
  saveStore(profileId);
  return stats;
}

function migrateLegacyBookmarks(profileId = 'Default', legacyList = []) {
  if (!Array.isArray(legacyList) || legacyList.length === 0) return { bookmarksAdded: 0 };
  const store = loadStore(profileId);
  const stats = { bookmarksAdded: 0, foldersAdded: 0 };
  const items = legacyList
    .filter((b) => b && b.url)
    .map((b) => ({ type: 'url', title: b.title || b.url, url: b.url }));
  mergeImportedTree(store.roots.bookmark_bar, items, stats);
  if (stats.bookmarksAdded > 0) saveStore(profileId);
  return stats;
}

module.exports = {
  initBookmarkManager,
  getBookmarksTree,
  setBookmarksBarVisible,
  addBookmark,
  addFolder,
  updateBookmarkNode,
  moveBookmarkNode,
  deleteBookmarkNode,
  findBookmarkByUrl,
  searchBookmarks,
  importChromeBookmarksTree,
  exportBookmarksHtml,
  importBookmarksHtml,
  parseNetscapeBookmarksHtml,
  migrateLegacyBookmarks
};
