import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateArtifact } from './validate-artifact.mjs';

function finding() {
  return { id: 'F-001', severity: 'Major', category: 'Correctness', file: 'src/a.js', lineStart: 2, lineEnd: 2, side: 'new', problem: 'broken', impact: 'fails', recommendation: 'fix', evidence: ['trigger -> sink'], confidence: 0.9 };
}

function artifact(overrides = {}) {
  return {
    schemaVersion: '1', prUrl: 'https://github.com/acme/demo/pull/1', owner: 'acme', repo: 'demo', number: 1, mode: 'inspect', status: 'ok', verdict: 'needs changes',
    review: { head: { sha: 'abcdef1' }, base: { sha: '1234567' }, coverage: { diffComplete: true, filesTotal: 1, filesInspected: 1, localCodeAvailable: true }, findings: [finding()], threadActions: [], ...overrides.review },
    ...overrides,
  };
}

test('validates a complete findings artifact', () => {
  assert.deepEqual(validateArtifact(artifact()), []);
});

test('rejects approve with incomplete coverage', () => {
  const errors = validateArtifact(artifact({ verdict: 'approve', review: { coverage: { diffComplete: false, filesTotal: 2, filesInspected: 1, localCodeAvailable: false } } }));
  assert.ok(errors.some((error) => error.path === 'verdict'));
});
