import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findingFingerprint, reconcileThreads } from './thread-reconcile.mjs';

const finding = { id: 'F-001', file: 'src/a.js', category: 'Correctness', problem: 'Retry drops the event', recommendation: 'Persist before retry' };
test('fingerprints findings deterministically and reissues matching threads', () => {
  assert.equal(findingFingerprint(finding), findingFingerprint({ ...finding, problem: 'Retry drops the event!' }));
  const result = reconcileThreads([finding], [{ id: 't1', body: 'Retry drops the event', path: 'src/a.js' }]);
  assert.equal(result[0].action, 'reissue');
  assert.equal(result[0].findingId, 'F-001');
});
test('skips resolved, outdated, and unmatched threads', () => {
  const result = reconcileThreads([finding], [{ id: 't1', resolved: true, body: 'Retry drops the event', path: 'src/a.js' }, { id: 't2', body: 'unrelated', path: 'x.js' }]);
  assert.deepEqual(result.map((item) => item.action), ['skip', 'skip']);
});
