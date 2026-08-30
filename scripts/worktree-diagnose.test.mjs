import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { diagnoseWorktree } from './worktree-diagnose.mjs';

function input(overrides = {}) {
  return {
    localCloneExists: true,
    worktreeExists: false,
    worktreeRegistered: true,
    worktreeStatusPorcelain: '',
    pullFfOnlyFailed: false,
    localUnpushedCommitsCount: 0,
    ...overrides,
  };
}

test('blocks when the local clone is missing', () => {
  const result = diagnoseWorktree(input({ localCloneExists: false }));
  assert.equal(result.action, 'blocked');
  assert.match(result.blockedReason, /no local clone/);
});

test('blocks malformed commit state instead of guessing', () => {
  assert.equal(diagnoseWorktree(input({ worktreeExists: true, localUnpushedCommitsCount: -1 })).action, 'blocked');
  assert.equal(diagnoseWorktree(input({ worktreeExists: true, currentCommit: 'old' })).action, 'blocked');
});

test('creates a missing worktree', () => {
  assert.deepEqual(diagnoseWorktree(input()), { state: 'missing', action: 'create' });
});

test('refuses an unregistered or dirty worktree', () => {
  assert.equal(diagnoseWorktree(input({ worktreeExists: true, worktreeRegistered: false })).action, 'blocked');
  assert.equal(diagnoseWorktree(input({ worktreeExists: true, worktreeRegistered: undefined })).action, 'blocked');
  assert.equal(diagnoseWorktree(input({ worktreeExists: true, worktreeStatusPorcelain: ' M file' })).action, 'blocked');
});

test('reuses an existing clean worktree', () => {
  const result = diagnoseWorktree(input({ worktreeExists: true }));
  assert.equal(result.action, 'reuse');
  assert.equal(result.worktreeReused, true);
});

test('allows reset only for a clean worktree without local commits', () => {
  const result = diagnoseWorktree(input({
    worktreeExists: true,
    currentCommit: 'old',
    expectedCommit: 'new',
  }));
  assert.equal(result.action, 'force-reset');
  assert.equal(result.worktreeForceReset, true);

  const blocked = diagnoseWorktree(input({
    worktreeExists: true,
    currentCommit: 'old',
    expectedCommit: 'new',
    localUnpushedCommitsCount: 1,
  }));
  assert.equal(blocked.action, 'blocked');

  const unknown = diagnoseWorktree(input({ worktreeExists: true, pullFfOnlyFailed: true }));
  assert.equal(unknown.action, 'blocked');
  assert.match(unknown.blockedReason, /without current and expected commits/);
});

test('CLI reads JSON input and returns a JSON result', () => {
  const dir = mkdtempSync(join(tmpdir(), 'wikivibe-worktree-diagnose-'));
  const file = join(dir, 'input.json');
  writeFileSync(file, JSON.stringify(input({ localCloneExists: false })), 'utf8');
  try {
    const output = execFileSync('node', [
      fileURLToPath(new URL('./worktree-diagnose.mjs', import.meta.url)),
      '--input',
      file,
    ], { encoding: 'utf8' });
    assert.equal(JSON.parse(output).action, 'blocked');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
