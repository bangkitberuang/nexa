const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const bookmarks = require('../bookmark-manager');

test('bookmark-manager: CRUD, folders, search, move, and per-profile isolation', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexa-bm-'));
  bookmarks.initBookmarkManager(tmpDir);

  // Default store has 4 starter bookmarks on bar
  const treeA = bookmarks.getBookmarksTree('ProfileA');
  assert.equal(treeA.showBookmarksBar, true);
  assert.equal(treeA.roots.bookmark_bar.children.length, 4);

  // Add folder & bookmark inside it
  const workFolder = bookmarks.addFolder('ProfileA', { title: 'Kerja', parentId: 'bookmark_bar' });
  const bm = bookmarks.addBookmark('ProfileA', {
    title: 'Docs',
    url: 'example.com/docs',
    parentId: workFolder.id
  });
  assert.equal(bm.url, 'https://example.com/docs');

  // Update & search
  bookmarks.updateBookmarkNode('ProfileA', bm.id, { title: 'Dokumentasi Kerja' });
  const hits = bookmarks.searchBookmarks('ProfileA', 'dokumentasi');
  assert.equal(hits.length, 1);
  assert.equal(hits[0].folderPath, 'Bilah Bookmark / Kerja');

  // Prevent moving folder into itself
  assert.throws(() => {
    bookmarks.updateBookmarkNode('ProfileA', workFolder.id, { parentId: workFolder.id });
  });

  // ProfileB remains isolated
  const treeB = bookmarks.getBookmarksTree('ProfileB');
  assert.equal(treeB.roots.bookmark_bar.children.length, 4);

  // Toggle bar visibility persists
  bookmarks.setBookmarksBarVisible('ProfileA', false);
  bookmarks.initBookmarkManager(tmpDir); // reload from disk
  assert.equal(bookmarks.getBookmarksTree('ProfileA').showBookmarksBar, false);

  // Delete folder
  assert.equal(bookmarks.deleteBookmarkNode('ProfileA', workFolder.id), true);
  assert.equal(bookmarks.findBookmarkByUrl('ProfileA', 'https://example.com/docs'), null);

  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('bookmark-manager: full Chrome import preserves folders & Netscape HTML roundtrip', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexa-bm-html-'));
  bookmarks.initBookmarkManager(tmpDir);

  const chromeRoots = {
    bookmark_bar: {
      children: [
        {
          type: 'folder',
          name: 'Dev Tools',
          children: Array.from({ length: 35 }, (_, i) => ({
            type: 'url',
            name: `Tool ${i + 1}`,
            url: `https://tool${i + 1}.example.com`
          }))
        }
      ]
    },
    other: {
      children: [{ type: 'url', name: 'MDN', url: 'https://developer.mozilla.org' }]
    }
  };

  const importStats = bookmarks.importChromeBookmarksTree('Default', chromeRoots);
  assert.equal(importStats.foldersAdded, 1);
  assert.equal(importStats.bookmarksAdded, 36); // >30 cap verified!

  const html = bookmarks.exportBookmarksHtml('Default');
  assert.match(html, /NETSCAPE-Bookmark-file-1/);
  assert.match(html, /Dev Tools/);
  assert.match(html, /https:\/\/tool35\.example\.com/);

  const htmlStats = bookmarks.importBookmarksHtml('ImportedProf', html);
  assert.equal(htmlStats.bookmarksAdded, 36); // 4 defaults deduplicated + 36 newly imported
  const importedHits = bookmarks.searchBookmarks('ImportedProf', 'Tool 35');
  assert.equal(importedHits.length, 1);

  fs.rmSync(tmpDir, { recursive: true, force: true });
});
