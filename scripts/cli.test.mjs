import { test } from 'node:test';
import assert from 'node:assert/strict';
import { doctor, inspect } from './cli.mjs';
const diff = ['diff --git a/src/a.js b/src/a.js','--- a/src/a.js','+++ b/src/a.js','@@ -1 +1,2 @@',' const a = 1;','+const b = 2;'].join('\n');
test('offline inspect writes a valid artifact and filters invalid anchors', async () => {
  const result = await inspect({ prUrl: 'https://github.com/acme/demo/pull/1', artifactsDir: '/tmp/wikivibe-cli-test', provider: {}, offline: { head: { sha: 'abcdef1' }, base: { sha: '1234567' }, diff, findings: [{ severity: 'Minor', category: 'Correctness', file: 'src/a.js', lineStart: 2, lineEnd: 2, side: 'new', problem: 'Observed problem', impact: 'Impact', recommendation: 'Fix it', evidence: ['line'], confidence: 0.9 }, { severity: 'Major', category: 'Correctness', file: 'missing.js', lineStart: 1, lineEnd: 1, side: 'new', problem: 'x', impact: 'x', recommendation: 'x', evidence: ['x'], confidence: 1 }] } });
  assert.equal(result.artifact.review.findings.length, 1); assert.equal(result.artifact.verdict, 'approve');
});
test('doctor reports available local tooling', async () => { const result = await doctor(); assert.equal(typeof result.ok, 'boolean'); assert.equal(result.checks.node.split('.')[0] >= 18, true); });
