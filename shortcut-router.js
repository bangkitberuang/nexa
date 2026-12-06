/**
 * NEXA Kitt Browser - Unified Keyboard Shortcut Router
 * Intercepts browser-level shortcuts across BOTH mainWindow and guest <webview> webContents
 * so shortcuts (including PrintScreen, Ctrl+Shift+S, Ctrl+T, Ctrl+F, Ctrl+P, Alt+Left, etc.)
 * work even when focus is inside a web page.
 */

const attachedContents = new WeakSet();

function normalizeKey(rawKey = '') {
  return String(rawKey || '').toLowerCase();
}

/**
 * Map an Electron before-input-event `input` object to a NEXA shortcut descriptor.
 * Returns null if the key event should be left exclusively to the focused page/input.
 *
 * Returned object:
 *   { action: string, payload?: any, preventDefault: boolean, allowOnKeyUp?: boolean }
 */
function mapInputToShortcutAction(input = {}) {
  const type = input.type || 'keyDown';
  const rawKey = String(input.key || '');
  const key = normalizeKey(rawKey);
  const code = String(input.code || '');
  const ctrlOrMeta = Boolean(input.control || input.meta);
  const shift = Boolean(input.shift);
  const alt = Boolean(input.alt);

  // PrintScreen: on Windows, some keyboards/Chromium builds only deliver keyUp for PrintScreen
  if (key === 'printscreen' || code === 'PrintScreen') {
    if (type === 'keyDown' || type === 'keyUp') {
      return {
        action: alt ? 'screenshot-window' : 'screenshot-page',
        preventDefault: false,
        allowOnKeyUp: true,
        dedupeMs: 450
      };
    }
    return null;
  }

  // All other shortcuts fire strictly on keyDown
  if (type !== 'keyDown') return null;

  // Function & hardware browser keys (no modifiers required)
  if (!ctrlOrMeta && !alt && !shift) {
    if (rawKey === 'F5') return { action: 'reload', preventDefault: true };
    if (rawKey === 'F6') return { action: 'focus-omnibox', preventDefault: true };
    if (rawKey === 'F11') return { action: 'toggle-fullscreen', preventDefault: true };
    if (rawKey === 'F12') return { action: 'toggle-devtools', preventDefault: true };
    if (rawKey === 'F3') return { action: 'find-next', preventDefault: true };
    if (rawKey === 'BrowserBack') return { action: 'go-back', preventDefault: true };
    if (rawKey === 'BrowserForward') return { action: 'go-forward', preventDefault: true };
    if (rawKey === 'BrowserRefresh') return { action: 'reload', preventDefault: true };
    if (rawKey === 'Escape') return { action: 'escape', preventDefault: false };
  }

  if (!ctrlOrMeta && !alt && shift && rawKey === 'F3') {
    return { action: 'find-prev', preventDefault: true };
  }

  // Alt-based navigation & KittDesk shortcuts
  if (alt && !ctrlOrMeta && !shift) {
    if (rawKey === 'ArrowLeft' || key === 'arrowleft') {
      return { action: 'go-back', preventDefault: true };
    }
    if (rawKey === 'ArrowRight' || key === 'arrowright') {
      return { action: 'go-forward', preventDefault: true };
    }
    if (key === 'd') return { action: 'focus-omnibox', preventDefault: true };
    if (key === 'k') return { action: 'toggle-kittdesk', preventDefault: true };
    if (rawKey === 'Home' || key === 'home') return { action: 'go-home', preventDefault: true };
  }

  // Ctrl/Cmd + Shift combinations
  if (ctrlOrMeta && shift && !alt) {
    if (key === 't') return { action: 'reopen-closed-tab', preventDefault: true };
    if (key === 'n') return { action: 'new-incognito-tab', preventDefault: true };
    if (key === 's') return { action: 'screenshot-page', preventDefault: true };
    if (key === 'b') return { action: 'toggle-bookmarks-bar', preventDefault: true };
    if (key === 'o') return { action: 'open-bookmark-manager', preventDefault: true };
    if (key === 'i') return { action: 'toggle-devtools', preventDefault: true };
    if (key === 'r') return { action: 'hard-reload', preventDefault: true };
    if (key === 'g') return { action: 'find-prev', preventDefault: true };
    if (key === 'delete' || key === 'backspace') {
      return { action: 'clear-browsing-data', preventDefault: true };
    }
    if (rawKey === 'Tab' || key === 'tab') {
      return { action: 'prev-tab', preventDefault: true };
    }
    if (key === '+' || key === '=' || code === 'Equal') {
      return { action: 'zoom-in', preventDefault: true };
    }
  }

  // Ctrl/Cmd + single key combinations (never hijacking copy/cut/paste/selectAll/undo/redo)
  if (ctrlOrMeta && !shift && !alt) {
    if (key === 't') return { action: 'new-tab', preventDefault: true };
    if (key === 'w' || rawKey === 'F4') return { action: 'close-tab', preventDefault: true };
    if (key === 'r') return { action: 'reload', preventDefault: true };
    if (rawKey === 'F5') return { action: 'hard-reload', preventDefault: true };
    if (key === 'l') return { action: 'focus-omnibox', preventDefault: true };
    if (key === 'f') return { action: 'find-in-page', preventDefault: true };
    if (key === 'g') return { action: 'find-next', preventDefault: true };
    if (key === 'd') return { action: 'bookmark-page', preventDefault: true };
    if (key === 'h') return { action: 'open-history', preventDefault: true };
    if (key === 'j') return { action: 'open-downloads', preventDefault: true };
    if (key === 'p') return { action: 'print-page', preventDefault: true };
    if (key === 's') return { action: 'save-page', preventDefault: true };
    if (key === 'u') return { action: 'view-source', preventDefault: true };
    if (key === '=' || key === '+' || code === 'NumpadAdd') {
      return { action: 'zoom-in', preventDefault: true };
    }
    if (key === '-' || key === '_' || code === 'NumpadSubtract') {
      return { action: 'zoom-out', preventDefault: true };
    }
    if (key === '0' || code === 'Numpad0') {
      return { action: 'zoom-reset', preventDefault: true };
    }
    if (rawKey === 'Tab' || key === 'tab' || rawKey === 'PageDown') {
      return { action: 'next-tab', preventDefault: true };
    }
    if (rawKey === 'PageUp') {
      return { action: 'prev-tab', preventDefault: true };
    }
    if (/^[1-9]$/.test(key)) {
      return {
        action: 'switch-tab-index',
        payload: Number(key),
        preventDefault: true
      };
    }
  }

  return null;
}

/**
 * Attach deduplicated before-input-event handler to an Electron WebContents instance.
 */
function attachShortcutRouter(contents, onAction, options = {}) {
  if (!contents || typeof contents.on !== 'function' || attachedContents.has(contents)) {
    return false;
  }
  attachedContents.add(contents);

  const nowFn = typeof options.now === 'function' ? options.now : () => Date.now();
  const lastFired = new Map();

  contents.on('before-input-event', (event, input) => {
    const mapped = mapInputToShortcutAction(input);
    if (!mapped) return;

    if (mapped.dedupeMs) {
      const now = nowFn();
      const prev = lastFired.get(mapped.action) || 0;
      if (now - prev < mapped.dedupeMs) {
        return;
      }
      lastFired.set(mapped.action, now);
    }

    if (mapped.preventDefault && event && typeof event.preventDefault === 'function') {
      event.preventDefault();
    }

    if (typeof onAction === 'function') {
      onAction({
        action: mapped.action,
        payload: mapped.payload,
        sourceType: typeof contents.getType === 'function' ? contents.getType() : 'unknown'
      });
    }
  });

  return true;
}

module.exports = {
  mapInputToShortcutAction,
  attachShortcutRouter
};
