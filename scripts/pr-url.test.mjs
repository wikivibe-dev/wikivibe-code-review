import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { canonicalRepoUrl, isPathInside, parsePrUrl, reviewId, safeSegment } from './pr-url.mjs';

test('parses only direct GitHub pull request URLs', () => {
  assert.deepEqual(parsePrUrl('https://github.com/Acme/demo/pull/42/'), {
    ok: true,
    owner: 'Acme',
    repo: 'demo',
    number: 42,
    prUrl: 'https://github.com/Acme/demo/pull/42',
  });
  assert.equal(parsePrUrl('https://github.com/Acme/demo/issues/42').ok, false);
  assert.equal(parsePrUrl('https://github.com/Acme/demo/pull/0').ok, false);
});

test('normalizes supported GitHub remotes', () => {
  assert.equal(canonicalRepoUrl('git@github.com:Acme/demo.git'), 'github.com/acme/demo');
  assert.equal(canonicalRepoUrl('https://github.com/Acme/demo/'), 'github.com/acme/demo');
  assert.equal(canonicalRepoUrl('https://gitlab.com/Acme/demo'), null);
});

test('rejects unsafe path segments and detects escapes', () => {
  assert.throws(() => safeSegment('../outside', 'group'));
  assert.throws(() => reviewId('owner', 'repo', 0));
  const root = resolve('/tmp/review-root');
  assert.equal(isPathInside(root, resolve(root, 'group', 'pr')), true);
  assert.equal(isPathInside(root, resolve(root, '..', 'outside')), false);
});
