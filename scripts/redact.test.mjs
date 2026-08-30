import { test } from 'node:test';
import assert from 'node:assert/strict';
import { redactArtifact, redactText } from './redact.mjs';

test('redacts tokens and private keys in text', () => {
  const value = 'Authorization: Bearer abc.def\nghp_1234567890abcdef\n-----BEGIN PRIVATE KEY-----secret-----END PRIVATE KEY-----';
  const result = redactText(value);
  assert.doesNotMatch(result, /abc\.def|ghp_|PRIVATE KEY/);
  assert.match(result, /\[REDACTED\]/);
});

test('redacts sensitive object keys recursively', () => {
  const result = redactArtifact({ token: 'secret', nested: { password: 'pw' }, body: 'safe' });
  assert.equal(result.token, '[REDACTED]');
  assert.equal(result.nested.password, '[REDACTED]');
  assert.equal(result.body, 'safe');
});
