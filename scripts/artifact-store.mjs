import { mkdir, rename, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { isPathInside, reviewId, safeSegment } from './pr-url.mjs';
import { redactArtifact } from './redact.mjs';

export function resolveReviewPaths({ workspaceRoot, artifactsDir, owner, repo, number, group = null }) {
  const workspace = resolve(workspaceRoot ?? process.cwd());
  const id = reviewId(owner, repo, number);
  const groupPath = group == null ? null : safeSegment(group, 'group');
  const worktreeRoot = resolve(workspace, '.review-worktrees');
  const worktreePath = resolve(worktreeRoot, ...(groupPath ? [groupPath] : []), id);
  const artifactRoot = resolve(artifactsDir ?? resolve(workspace, '.review-artifacts'));
  const artifactPath = resolve(artifactRoot, id);
  if (!isPathInside(worktreeRoot, worktreePath)) throw new Error('worktree path escapes workspace review root');
  if (!isPathInside(artifactRoot, artifactPath)) throw new Error('artifact path escapes artifact root');
  return { workspaceRoot: workspace, id, worktreeRoot, worktreePath, artifactRoot, artifactPath };
}

export async function writeJsonAtomic(filePath, value, { redact = true } = {}) {
  const output = redact ? redactArtifact(value) : value;
  const directory = dirname(filePath);
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const temporary = `${filePath}.tmp-${process.pid}-${Date.now()}`;
  await writeFile(temporary, `${JSON.stringify(output, null, 2)}\n`, { encoding: 'utf8', mode: 0o600, flag: 'wx' });
  await rename(temporary, filePath);
  return filePath;
}
