const test = require('node:test');
const assert = require('node:assert/strict');
const EventEmitter = require('node:events');

const { mapInputToShortcutAction, attachShortcutRouter } = require('../shortcut-router');

test('shortcut-router: maps PrintScreen, Alt+PrintScreen, and Ctrl+Shift+S cleanly', () => {
  const prtDown = mapInputToShortcutAction({ type: 'keyDown', key: 'PrintScreen', code: 'PrintScreen' });
  assert.equal(prtDown.action, 'screenshot-page');
  assert.equal(prtDown.allowOnKeyUp, true);

  const prtUp = mapInputToShortcutAction({ type: 'keyUp', key: 'PrintScreen', code: 'PrintScreen' });
  assert.equal(prtUp.action, 'screenshot-page');

  const altPrt = mapInputToShortcutAction({ type: 'keyUp', key: 'PrintScreen', alt: true });
  assert.equal(altPrt.action, 'screenshot-window');

  const ctrlShiftS = mapInputToShortcutAction({ type: 'keyDown', key: 'S', control: true, shift: true });
  assert.equal(ctrlShiftS.action, 'screenshot-page');
  assert.equal(ctrlShiftS.preventDefault, true);
});

test('shortcut-router: covers Chrome navigation, tab, print, save, fullscreen, and zoom parity', () => {
  assert.equal(mapInputToShortcutAction({ type: 'keyDown', key: 't', control: true }).action, 'new-tab');
  assert.equal(mapInputToShortcutAction({ type: 'keyDown', key: 'T', control: true, shift: true }).action, 'reopen-closed-tab');
  assert.equal(mapInputToShortcutAction({ type: 'keyDown', key: 'w', control: true }).action, 'close-tab');
  assert.equal(mapInputToShortcutAction({ type: 'keyDown', key: 'p', control: true }).action, 'print-page');
  assert.equal(mapInputToShortcutAction({ type: 'keyDown', key: 's', control: true }).action, 'save-page');
  assert.equal(mapInputToShortcutAction({ type: 'keyDown', key: 'u', control: true }).action, 'view-source');
  assert.equal(mapInputToShortcutAction({ type: 'keyDown', key: 'j', control: true }).action, 'open-downloads');
  assert.equal(mapInputToShortcutAction({ type: 'keyDown', key: 'R', control: true, shift: true }).action, 'hard-reload');
  assert.equal(mapInputToShortcutAction({ type: 'keyDown', key: 'Tab', control: true }).action, 'next-tab');
  assert.equal(mapInputToShortcutAction({ type: 'keyDown', key: 'Tab', control: true, shift: true }).action, 'prev-tab');
  assert.deepEqual(
    mapInputToShortcutAction({ type: 'keyDown', key: '3', control: true }),
    { action: 'switch-tab-index', payload: 3, preventDefault: true }
  );
  assert.equal(mapInputToShortcutAction({ type: 'keyDown', key: 'ArrowLeft', alt: true }).action, 'go-back');
  assert.equal(mapInputToShortcutAction({ type: 'keyDown', key: 'ArrowRight', alt: true }).action, 'go-forward');
  assert.equal(mapInputToShortcutAction({ type: 'keyDown', key: 'd', alt: true }).action, 'focus-omnibox');
  assert.equal(mapInputToShortcutAction({ type: 'keyDown', key: 'F11' }).action, 'toggle-fullscreen');
  assert.equal(mapInputToShortcutAction({ type: 'keyDown', key: 'F12' }).action, 'toggle-devtools');
});

test('shortcut-router: never hijacks standard text editing shortcuts (Ctrl+C/V/X/A/Z)', () => {
  for (const key of ['c', 'v', 'x', 'a', 'z', 'y']) {
    assert.equal(mapInputToShortcutAction({ type: 'keyDown', key, control: true }), null);
  }
  assert.equal(mapInputToShortcutAction({ type: 'keyDown', key: 'Backspace' }), null);
  assert.equal(mapInputToShortcutAction({ type: 'keyDown', key: ' ' }), null);
});

test('shortcut-router: deduplicates listener attachment and dedupes PrintScreen keyDown+keyUp pair', () => {
  const wc = new EventEmitter();
  wc.getType = () => 'webview';
  const received = [];
  let clock = 1000;

  assert.equal(attachShortcutRouter(wc, (evt) => received.push(evt), { now: () => clock }), true);
  assert.equal(attachShortcutRouter(wc, (evt) => received.push(evt), { now: () => clock }), false);

  wc.emit('before-input-event', { preventDefault: () => {} }, { type: 'keyDown', key: 'PrintScreen' });
  clock += 80;
  wc.emit('before-input-event', { preventDefault: () => {} }, { type: 'keyUp', key: 'PrintScreen' });
  assert.equal(received.length, 1);
  assert.equal(received[0].action, 'screenshot-page');

  clock += 500;
  wc.emit('before-input-event', { preventDefault: () => {} }, { type: 'keyUp', key: 'PrintScreen' });
  assert.equal(received.length, 2);
});
