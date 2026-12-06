/**
 * NEXA Kitt Browser - Context Menu Builder & Safe Attachment
 * Handles mainWindow (Omnibox/inputs) and <webview> guest pages without duplicate popups.
 */

const attachedWebContents = new WeakSet();

function resolveOwnerWindow(contents, { BrowserWindow, getMainWindow }) {
  const direct =
    BrowserWindow && typeof BrowserWindow.fromWebContents === 'function'
      ? BrowserWindow.fromWebContents(contents)
      : null;
  if (direct && !direct.isDestroyed()) return direct;

  if (contents && contents.hostWebContents && BrowserWindow?.fromWebContents) {
    const hostWin = BrowserWindow.fromWebContents(contents.hostWebContents);
    if (hostWin && !hostWin.isDestroyed()) return hostWin;
  }

  const focused =
    BrowserWindow && typeof BrowserWindow.getFocusedWindow === 'function'
      ? BrowserWindow.getFocusedWindow()
      : null;
  if (focused && !focused.isDestroyed()) return focused;

  const fallback = typeof getMainWindow === 'function' ? getMainWindow() : null;
  if (fallback && !fallback.isDestroyed()) return fallback;
  return null;
}

function buildContextMenuTemplate(contents, params = {}, helpers = {}) {
  const { clipboard, sendToMain, shell, isWebview } = helpers;
  const menuTemplate = [];
  const editFlags = params.editFlags || {};
  const selectionText = (params.selectionText || '').trim();
  const clipText = clipboard && typeof clipboard.readText === 'function' ? clipboard.readText().trim() : '';

  // 0. Spellcheck suggestions (Chrome parity)
  if (params.misspelledWord && Array.isArray(params.dictionarySuggestions)) {
    if (params.dictionarySuggestions.length > 0) {
      params.dictionarySuggestions.slice(0, 5).forEach((suggestion) => {
        menuTemplate.push({
          label: suggestion,
          click: () => {
            if (typeof contents.replaceMisspelling === 'function') {
              contents.replaceMisspelling(suggestion);
            }
          }
        });
      });
    }
    if (contents.session && typeof contents.session.addWordToSpellCheckerDictionary === 'function') {
      menuTemplate.push({
        label: `Tambahkan "${params.misspelledWord}" ke Kamus`,
        click: () => contents.session.addWordToSpellCheckerDictionary(params.misspelledWord)
      });
    }
    menuTemplate.push({ type: 'separator' });
  }

  // 1. Editable input / Omnibox / textarea
  if (params.isEditable) {
    menuTemplate.push(
      {
        label: 'Urungkan (Undo)',
        enabled: editFlags.canUndo !== false,
        click: () => contents.undo()
      },
      {
        label: 'Ulangi (Redo)',
        enabled: editFlags.canRedo !== false,
        click: () => contents.redo()
      },
      { type: 'separator' },
      {
        label: 'Potong (Cut)',
        enabled: editFlags.canCut !== false,
        click: () => contents.cut()
      },
      {
        label: 'Salin (Copy)',
        enabled: editFlags.canCopy !== false,
        click: () => contents.copy()
      },
      {
        label: 'Tempel (Paste)',
        enabled: editFlags.canPaste !== false,
        click: () => contents.paste()
      },
      {
        label: 'Tempel Tanpa Format',
        enabled: editFlags.canPaste !== false,
        click: () => {
          if (typeof contents.pasteAndMatchStyle === 'function') {
            contents.pasteAndMatchStyle();
          } else {
            contents.paste();
          }
        }
      }
    );

    if (clipText) {
      menuTemplate.push({
        label: 'Tempel dan Buka (Paste & Go)',
        click: () => sendToMain('paste-and-go', clipText)
      });
    }

    menuTemplate.push(
      { type: 'separator' },
      {
        label: 'Pilih Semua (Select All)',
        enabled: editFlags.canSelectAll !== false,
        click: () => contents.selectAll()
      }
    );
  } else if (selectionText) {
    const preview = selectionText.length > 28 ? `${selectionText.slice(0, 28)}...` : selectionText;
    menuTemplate.push(
      {
        label: 'Salin (Copy)',
        click: () => contents.copy()
      },
      {
        label: `Cari "${preview}"`,
        click: () =>
          sendToMain('open-new-tab', `https://www.google.com/search?q=${encodeURIComponent(selectionText)}`)
      },
      { type: 'separator' },
      {
        label: 'Pilih Semua (Select All)',
        click: () => contents.selectAll()
      }
    );
  }

  // 2. Link context
  if (params.linkURL) {
    if (menuTemplate.length > 0) menuTemplate.push({ type: 'separator' });
    menuTemplate.push(
      {
        label: 'Buka Tautan di Tab Baru',
        click: () => sendToMain('open-new-tab', { url: params.linkURL, background: false })
      },
      {
        label: 'Buka Tautan di Latar Belakang',
        click: () => sendToMain('open-new-tab', { url: params.linkURL, background: true })
      },
      {
        label: 'Buka di Tab Penyamaran (Incognito)',
        click: () => sendToMain('open-incognito-tab', params.linkURL)
      },
      {
        label: 'Salin Alamat Tautan',
        click: () => clipboard.writeText(params.linkURL)
      },
      {
        label: 'Unduh dengan Prisma',
        click: () => sendToMain('prisma-start-download', params.linkURL)
      }
    );
  }

  // 3. Image / video / audio media context
  if (params.mediaType === 'image' && params.srcURL) {
    if (menuTemplate.length > 0) menuTemplate.push({ type: 'separator' });
    menuTemplate.push(
      {
        label: 'Buka Gambar di Tab Baru',
        click: () => sendToMain('open-new-tab', params.srcURL)
      },
      {
        label: 'Salin Gambar',
        enabled: params.hasImageContents !== false,
        click: () => {
          if (typeof contents.copyImageAt === 'function') {
            contents.copyImageAt(params.x || 0, params.y || 0);
          }
        }
      },
      {
        label: 'Salin Alamat Gambar',
        click: () => clipboard.writeText(params.srcURL)
      },
      {
        label: 'Simpan Gambar Sebagai...',
        click: () => {
          if (typeof contents.downloadURL === 'function') {
            contents.downloadURL(params.srcURL);
          }
        }
      },
      {
        label: 'Unduh Gambar dengan Prisma',
        click: () => sendToMain('prisma-start-download', params.srcURL)
      }
    );
  } else if ((params.mediaType === 'video' || params.mediaType === 'audio') && params.srcURL) {
    if (menuTemplate.length > 0) menuTemplate.push({ type: 'separator' });
    const mediaLabel = params.mediaType === 'video' ? 'Video' : 'Audio';
    menuTemplate.push(
      {
        label: `Buka ${mediaLabel} di Tab Baru`,
        click: () => sendToMain('open-new-tab', params.srcURL)
      },
      {
        label: `Salin Alamat ${mediaLabel}`,
        click: () => clipboard.writeText(params.srcURL)
      },
      {
        label: `Simpan ${mediaLabel} Sebagai...`,
        click: () => {
          if (typeof contents.downloadURL === 'function') {
            contents.downloadURL(params.srcURL);
          }
        }
      },
      {
        label: `Unduh ${mediaLabel} dengan Prisma`,
        click: () => sendToMain('prisma-start-download', params.srcURL)
      }
    );
  }

  // 4. Webview page navigation & standard browser actions (Chrome / Brave style)
  if (isWebview) {
    if (menuTemplate.length > 0) menuTemplate.push({ type: 'separator' });
    const canBack = typeof contents.canGoBack === 'function' ? contents.canGoBack() : false;
    const canForward = typeof contents.canGoForward === 'function' ? contents.canGoForward() : false;

    menuTemplate.push(
      {
        label: 'Kembali (Back)',
        enabled: canBack,
        click: () => {
          if (typeof contents.goBack === 'function') contents.goBack();
        }
      },
      {
        label: 'Maju (Forward)',
        enabled: canForward,
        click: () => {
          if (typeof contents.goForward === 'function') contents.goForward();
        }
      },
      {
        label: 'Muat Ulang Halaman (Reload)',
        click: () => contents.reload()
      },
      { type: 'separator' }
    );

    if (!params.isEditable && !selectionText) {
      menuTemplate.push({
        label: 'Pilih Semua (Select All)',
        click: () => contents.selectAll()
      });
    }

    menuTemplate.push(
      {
        label: 'Tangkap Layar Halaman (Screenshot)',
        click: () => sendToMain('shortcut-action', { action: 'screenshot-page' })
      },
      {
        label: 'Simpan Halaman Sebagai... (Ctrl+S)',
        click: () => sendToMain('shortcut-action', { action: 'save-page' })
      },
      {
        label: 'Simpan sebagai PDF...',
        click: () => sendToMain('shortcut-action', { action: 'print-to-pdf' })
      },
      {
        label: 'Cetak Halaman (Print)',
        click: () => {
          if (typeof contents.print === 'function') contents.print();
        }
      }
    );

    if (params.pageURL && /^https?:\/\//i.test(params.pageURL)) {
      if (shell && typeof shell.openExternal === 'function') {
        menuTemplate.push({
          label: 'Buka Halaman di Browser Sistem',
          click: () => shell.openExternal(params.pageURL)
        });
      }
      menuTemplate.push({
        label: 'Lihat Sumber Halaman (View Source)',
        click: () => sendToMain('open-new-tab', `view-source:${params.pageURL}`)
      });
    }
  } else if (menuTemplate.length === 0) {
    menuTemplate.push(
      {
        label: 'Salin (Copy)',
        enabled: editFlags.canCopy !== false,
        click: () => contents.copy()
      },
      {
        label: 'Pilih Semua (Select All)',
        click: () => contents.selectAll()
      }
    );
  }

  menuTemplate.push(
    { type: 'separator' },
    {
      label: 'Periksa Elemen (Inspect)',
      click: () => contents.inspectElement(params.x || 0, params.y || 0)
    }
  );

  return menuTemplate;
}

function attachContextMenu(contents, deps = {}) {
  if (!contents || (typeof contents.isDestroyed === 'function' && contents.isDestroyed())) {
    return false;
  }
  if (attachedWebContents.has(contents)) {
    return false;
  }
  attachedWebContents.add(contents);

  const { BrowserWindow, Menu, clipboard, shell, sendToMain, getMainWindow } = deps;

  contents.on('context-menu', (event, params) => {
    try {
      if (event && typeof event.preventDefault === 'function') {
        event.preventDefault();
      }
      if (typeof contents.isDestroyed === 'function' && contents.isDestroyed()) return;

      const isWebview =
        typeof contents.getType === 'function' && contents.getType() === 'webview';
      const template = buildContextMenuTemplate(contents, params, {
        clipboard,
        shell,
        sendToMain,
        isWebview
      });

      const menu = Menu.buildFromTemplate(template);
      const targetWin = resolveOwnerWindow(contents, { BrowserWindow, getMainWindow });
      if (targetWin && !targetWin.isDestroyed()) {
        menu.popup({ window: targetWin });
      } else {
        menu.popup();
      }
    } catch (err) {
      console.error('[NEXA ContextMenu] Failed to show menu:', err);
    }
  });

  return true;
}

module.exports = {
  resolveOwnerWindow,
  buildContextMenuTemplate,
  attachContextMenu
};
