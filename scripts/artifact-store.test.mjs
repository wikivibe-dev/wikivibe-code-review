import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { resolveReviewPaths, writeJsonAtomic } from './artifact-store.mjs';

test('resolves contained review paths and rejects unsafe group', async () => {
  const root = await mkdtemp(join(tmpdir(), 'wikivibe-artifact-'));
  const paths = resolveReviewPaths({ workspaceRoot: root, owner: 'acme', repo: 'demo', number: 2, group: 'nightly' });
  assert.match(paths.worktreePath, /\.review-worktrees[\\/]nightly[\\/]acme__demo__2$/);
  assert.throws(() => resolveReviewPaths({ workspaceRoot: root, owner: 'acme', repo: 'demo', number: 2, group: '../escape' }));
});

test('writes redacted JSON atomically', async () => {
  const root = await mkdtemp(join(tmpdir(), 'wikivibe-artifact-'));
  const target = join(root, 'findings.json');
  await writeJsonAtomic(target, { token: 'ghp_secret' });
  const result = JSON.parse(await readFile(target, 'utf8'));
  assert.equal(result.token, '[REDACTED]');
});
