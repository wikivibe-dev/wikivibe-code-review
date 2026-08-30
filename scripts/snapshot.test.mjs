import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkPrSnapshot } from './snapshot.mjs';

const metadata = { head: { sha: 'abcdef1234567' } };

test('accepts a stable PR snapshot', () => {
  assert.equal(checkPrSnapshot({ metadata, diffHeadSha: metadata.head.sha }).stable, true);
});

test('rejects a changed or missing snapshot SHA', () => {
  assert.equal(checkPrSnapshot({ metadata, diffHeadSha: '1234567' }).stable, false);
  assert.equal(checkPrSnapshot({ metadata: {}, diffHeadSha: '1234567' }).stable, false);
  assert.equal(checkPrSnapshot({ metadata, diffHeadSha: metadata.head.sha, latestMetadata: { head: { sha: '7654321' } } }).stable, false);
});
