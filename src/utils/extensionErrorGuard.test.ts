import test from 'node:test';
import assert from 'node:assert/strict';
import { extractErrorInfo, isThirdPartyExtensionError } from './extensionErrorGuard';

test('detects MetaMask browser extension connection error by stack and message', () => {
  const err = new Error('i: Failed to connect to MetaMask');
  err.stack =
    'i: Failed to connect to MetaMask\n    at Object.connect (chrome-extension://ejbalbakoplchlghecdalmeeeajnimhm/scripts/inpage.js:9:5362)';

  assert.equal(isThirdPartyExtensionError(extractErrorInfo(err)), true);
});

test('detects generic browser extension errors by filename across Chrome, Firefox, and Safari', () => {
  assert.equal(
    isThirdPartyExtensionError({
      message: 'Script error',
      filename: 'chrome-extension://abcdefghijklmnop/content.js',
    }),
    true
  );
  assert.equal(
    isThirdPartyExtensionError({
      message: 'Extension context invalidated',
      stack: 'Error\n at moz-extension://1234-5678/inpage.js:1:10',
    }),
    true
  );
  assert.equal(
    isThirdPartyExtensionError({
      message: 'Failed to connect to MetaMask',
    }),
    true
  );
});

test('never suppresses genuine application errors', () => {
  const appErr = new TypeError('Cannot read properties of undefined (reading "frames")');
  appErr.stack = 'TypeError: Cannot read properties of undefined\n    at App (http://localhost:3000/src/App.tsx:120:15)';

  assert.equal(isThirdPartyExtensionError(extractErrorInfo(appErr)), false);
  assert.equal(
    isThirdPartyExtensionError({
      message: 'WebGL context lost',
      filename: 'http://localhost:3000/src/components/StageViewport.tsx',
    }),
    false
  );
  assert.equal(isThirdPartyExtensionError(extractErrorInfo(null)), false);
});
