/**
 * Pure-function state machine for safe review-worktree provisioning.
 *
 * The caller performs all I/O and must only apply force-reset to a clean,
 * skill-created review worktree with no local commits. The main checkout is
 * never a valid target for reset or removal.
 */
export function diagnoseWorktree(input) {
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

  if (input.worktreeRegistered === false) {
    return {
      state: 'unregistered',
      action: 'blocked',
      blockedReason: 'existing worktree was not created by this review skill; refuse to mutate it',
    };
  }

  if (input.worktreeStatusPorcelain.trim() !== '') {
    return {
      state: 'existing-dirty',
      action: 'blocked',
      blockedReason: 'review worktree is dirty; commit or remove it manually before rerun',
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
    return { state: 'stale-clean', action: 'force-reset', worktreeForceReset: true };
  }

  return { state: 'existing-ok', action: 'reuse', worktreeReused: true };
}

const isCli = import.meta.url === `file://${process.argv[1]}`;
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
