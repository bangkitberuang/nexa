const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const perms = require('../permissions-manager');

test('permissions-manager: validates external protocols safely and extracts origins', () => {
  assert.equal(perms.isAllowedExternalProtocol('mailto:halo@bangkit.io'), true);
  assert.equal(perms.isAllowedExternalProtocol('tel:+628123456789'), true);
  assert.equal(perms.isAllowedExternalProtocol('vscode://file/app.js'), true);
  assert.equal(perms.isAllowedExternalProtocol('javascript:alert(1)'), false);
  assert.equal(perms.isAllowedExternalProtocol('file:///etc/passwd'), false);
  assert.equal(perms.extractOrigin('https://meet.google.com/abc-def'), 'https://meet.google.com');
});

test('permissions-manager: auto-allows fullscreen, prompts media, persists per-origin decision, and supports getDisplayMedia', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexa-perms-'));
  perms.initPermissionsManager(tmpDir);

  let reqHandler = null;
  let checkHandler = null;
  let displayHandler = null;
  const fakeSession = {
    isPersistent: () => true,
    setPermissionRequestHandler: (fn) => { reqHandler = fn; },
    setPermissionCheckHandler: (fn) => { checkHandler = fn; },
    setDisplayMediaRequestHandler: (fn) => { displayHandler = fn; }
  };

  const prompts = [];
  const attached = perms.attachPermissionsToSession(fakeSession, {
    sendToMain: (ch, payload) => prompts.push({ ch, payload }),
    desktopCapturer: {
      getSources: async () => [{ id: 'screen:0:0', name: 'Entire Screen' }]
    }
  });
  assert.equal(attached, true);

  // Fullscreen is auto-allowed without prompt
  let fsAllowed = null;
  reqHandler({ getURL: () => 'https://youtube.com/watch?v=1' }, 'fullscreen', (ok) => { fsAllowed = ok; });
  assert.equal(fsAllowed, true);
  assert.equal(prompts.length, 0);

  // Media prompts user and remembers allow decision
  let mediaAllowed = null;
  reqHandler(
    { getURL: () => 'https://meet.google.com/room' },
    'media',
    (ok) => { mediaAllowed = ok; },
    { requestingUrl: 'https://meet.google.com/room', mediaTypes: ['video', 'audio'] }
  );
  assert.equal(prompts.length, 1);
  assert.equal(prompts[0].ch, 'permission-prompt');
  assert.equal(prompts[0].payload.label, 'Kamera & Mikrofon');

  perms.resolvePermissionPrompt(prompts[0].payload.requestId, { allow: true, remember: true });
  assert.equal(mediaAllowed, true);
  assert.equal(checkHandler(null, 'media', 'https://meet.google.com'), true);

  // Second request for same origin auto-resolves from persisted store
  let secondAllowed = null;
  reqHandler(
    { getURL: () => 'https://meet.google.com/room2' },
    'media',
    (ok) => { secondAllowed = ok; },
    { requestingUrl: 'https://meet.google.com/room2' }
  );
  assert.equal(secondAllowed, true);
  assert.equal(prompts.length, 1);

  // Display media handler returns captured screen source
  let chosenDisplay = null;
  await displayHandler({ frame: { url: 'https://meet.google.com/room' } }, (res) => { chosenDisplay = res; });
  assert.equal(chosenDisplay.video.id, 'screen:0:0');

  // Clear permission removes saved entry
  perms.clearSitePermission('https://meet.google.com', 'media');
  assert.deepEqual(perms.getAllSitePermissions(), {});

  fs.rmSync(tmpDir, { recursive: true, force: true });
});
