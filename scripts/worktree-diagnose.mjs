import { fileURLToPath } from 'node:url';

/**
 * Pure-function state machine for safe review-worktree provisioning.
 *
 * The caller performs all I/O and must only apply force-reset to a clean,
 * skill-created review worktree with no local commits. The main checkout is
 * never a valid target for reset or removal.
 */
export function diagnoseWorktree(input) {
  if (!input || typeof input !== 'object') {
    return {
      state: 'invalid-input',
      action: 'blocked',
      blockedReason: 'worktree diagnostic input must be an object',
    };
  }

  if (!input.localCloneExists) {
    return {
      state: 'no-local-clone',
      action: 'blocked',
      blockedReason: 'no local clone at the selected path; use remote-only inspection or provide repoPath',
    };
  }

  if (!input.worktreeExists) {
    return { state: 'missing', action: 'create' };
  }

  // Missing registration is unsafe: callers must prove ownership before reuse or reset.
  if (input.worktreeRegistered !== true) {
    return {
      state: 'unregistered',
      action: 'blocked',
      blockedReason: 'existing worktree was not created by this review skill; refuse to mutate it',
    };
  }

  if (typeof input.worktreeStatusPorcelain !== 'string') {
    return {
      state: 'invalid-status',
      action: 'blocked',
      blockedReason: 'worktree status must be a porcelain string',
    };
  }

  if (input.worktreeStatusPorcelain.trim() !== '') {
    return {
      state: 'existing-dirty',
      action: 'blocked',
      blockedReason: 'review worktree is dirty; commit or remove it manually before rerun',
    };
  }

  if (input.localUnpushedCommitsCount !== undefined
      && (!Number.isInteger(input.localUnpushedCommitsCount) || input.localUnpushedCommitsCount < 0)) {
    return {
      state: 'invalid-commit-count',
      action: 'blocked',
      blockedReason: 'local unpushed commit count must be a non-negative integer',
    };
  }

  const hasCommitPair = Boolean(input.currentCommit && input.expectedCommit);
  if (Boolean(input.currentCommit) !== Boolean(input.expectedCommit)) {
    return {
      state: 'incomplete-commit-identity',
      action: 'blocked',
      blockedReason: 'current and expected commits must be provided together',
    };
  }
  if (input.currentCommit && input.expectedCommit && input.currentCommit !== input.expectedCommit) {
    if (input.localUnpushedCommitsCount > 0) {
      return {
        state: 'stale-with-local-commits',
        action: 'blocked',
        blockedReason: 'review worktree has local commits; refuse to reset them',
      };
    }
    return { state: 'stale-clean', action: 'force-reset', worktreeForceReset: true };
  }

  if (input.pullFfOnlyFailed && input.localUnpushedCommitsCount > 0) {
    return {
      state: 'diverged-with-local-commits',
      action: 'blocked',
      blockedReason: 'review worktree has local unpushed commits; resolve manually before rerun',
    };
  }

  if (input.pullFfOnlyFailed) {
    if (!hasCommitPair) {
      return {
        state: 'stale-unknown',
        action: 'blocked',
        blockedReason: 'cannot reset after failed fast-forward without current and expected commits',
      };
    }
    return { state: 'stale-clean', action: 'force-reset', worktreeForceReset: true };
  }

  return { state: 'existing-ok', action: 'reuse', worktreeReused: true };
}

const isCli = fileURLToPath(import.meta.url) === process.argv[1];
if (isCli) {
  const args = process.argv.slice(2);
  const inputIndex = args.indexOf('--input');
  if (inputIndex === -1 || !args[inputIndex + 1]) {
    process.stderr.write('Usage: node worktree-diagnose.mjs --input <json-file>\n');
    process.exit(2);
  }

  const fs = await import('node:fs');
  try {
    const input = JSON.parse(fs.readFileSync(args[inputIndex + 1], 'utf8'));
    process.stdout.write(`${JSON.stringify(diagnoseWorktree(input))}\n`);
  } catch (error) {
    process.stderr.write(`Failed to read/parse input: ${error.message}\n`);
    process.exit(2);
  }
}
