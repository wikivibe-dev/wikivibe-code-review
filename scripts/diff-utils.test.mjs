import { test } from 'node:test';
import assert from 'node:assert/strict';
import { diffPathHash, githubDiffLink, parseUnifiedDiff, validateFindingAnchor } from './diff-utils.mjs';

const DIFF = [
  'diff --git a/src/a.js b/src/a.js',
  'index 1111111..2222222 100644',
  '--- a/src/a.js',
  '+++ b/src/a.js',
  '@@ -1,3 +1,4 @@',
  ' const a = 1;',
  '+const b = 2;',
  ' return a + b;',
].join('\n');

test('parses changed and context lines', () => {
  const files = parseUnifiedDiff(DIFF);
  assert.equal(files.length, 1);
  assert.deepEqual(files[0].newPath, 'src/a.js');
  assert.equal(validateFindingAnchor({ files, file: 'src/a.js', lineStart: 2, side: 'new' }).valid, true);
  assert.equal(validateFindingAnchor({ files, file: 'src/a.js', lineStart: 1, side: 'context' }).valid, true);
  assert.equal(validateFindingAnchor({ files, file: 'src/a.js', lineStart: 5, side: 'new' }).valid, false);
});

test('creates deterministic GitHub anchors and rejects binary files', () => {
  assert.equal(diffPathHash('src/a.js').length, 64);
  assert.match(githubDiffLink('https://github.com/acme/demo/pull/1', 'src/a.js', 2), /#diff-[0-9a-f]{64}R2$/);
  const files = parseUnifiedDiff('diff --git a/image.png b/image.png\nBinary files a/image.png and b/image.png differ');
  assert.equal(validateFindingAnchor({ files, file: 'image.png', lineStart: 1 }).valid, false);
});
