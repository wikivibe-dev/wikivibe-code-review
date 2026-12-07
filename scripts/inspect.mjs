import { mkdir } from 'node:fs/promises';
import { parsePrUrl } from './pr-url.mjs';
import { parseUnifiedDiff, validateFindingAnchor, githubDiffLink } from './diff-utils.mjs';
import { findingFingerprint, reconcileThreads } from './thread-reconcile.mjs';
import { assertSize, LIMITS } from './lock.mjs';
import { resolveReviewPaths, writeJsonAtomic } from './artifact-store.mjs';
import { validateArtifact } from './validate-artifact.mjs';
import { loadProjectContext, buildReviewPrompt } from './review-context.mjs';

async function loadReview(prUrl, provider, offline) {
  const parsed = parsePrUrl(prUrl);
  if (!parsed.ok) throw new Error(parsed.error);
  const { owner, repo, number } = parsed;
  const pr = offline ?? await provider.getPullRequest(owner, repo, number);
  const diff = offline?.diff ?? await provider.getDiff(owner, repo, number);
  assertSize(diff, LIMITS.maxDiffBytes, 'diff');
  assertSize(pr.body, LIMITS.maxBodyBytes, 'PR body');

  const [filesApi, commits, reviews, comments] = offline ? [[], [], [], []] : await Promise.all([
    provider.getFiles(owner, repo, number),
    provider.getCommits(owner, repo, number),
    provider.getReviews(owner, repo, number),
    provider.getReviewComments(owner, repo, number),
  ]);
  const files = parseUnifiedDiff(diff);
  const changedFiles = filesApi.length
    ? filesApi.map((file) => file.filename)
    : files.map((file) => file.newPath ?? file.oldPath).filter(Boolean);
  return { parsed, pr, diff, files, changedFiles, commits, reviews, comments };
}

export async function inspect({ prUrl, artifactsDir, provider, offline = null, scope = 'auto', repoPath = null }) {
  const { parsed, pr, diff, files, changedFiles, commits, reviews, comments } = await loadReview(prUrl, provider, offline);
  const findings = (offline?.findings ?? []).map((finding, index) => {
    const item = { ...finding, id: finding.id ?? `F-${String(index + 1).padStart(3, '0')}` };
    return {
      ...item,
      fingerprint: item.fingerprint ?? findingFingerprint(item),
      links: { ...item.links, github: githubDiffLink(parsed.prUrl, item.file, item.lineEnd, item.side) },
    };
  }).filter((finding) => validateFindingAnchor({ files, ...finding }).valid);

  const paths = resolveReviewPaths({ workspaceRoot: process.cwd(), artifactsDir, ...parsed });
  await mkdir(paths.artifactPath, { recursive: true });
  const projectRules = repoPath && scope !== 'diff' ? await loadProjectContext(repoPath, changedFiles) : [];
  const coverage = {
    diffComplete: true,
    filesTotal: changedFiles.length,
    filesInspected: changedFiles.length,
    localCodeAvailable: Boolean(repoPath),
  };
  const review = {
    head: { ref: pr.head?.ref ?? null, sha: pr.head?.sha ?? '0000000' },
    base: { ref: pr.base?.ref ?? null, sha: pr.base?.sha ?? '0000000' },
    coverage,
    findings,
    existingThreads: comments,
    threadActions: reconcileThreads(findings, comments),
  };
  const verdict = findings.some((finding) => ['Critical', 'Major'].includes(finding.severity)) ? 'needs changes' : 'approve';
  const artifact = {
    schemaVersion: '1',
    prUrl: parsed.prUrl,
    owner: parsed.owner,
    repo: parsed.repo,
    number: parsed.number,
    mode: 'inspect',
    status: 'ok',
    verdict,
    summary: `${findings.length} confirmed finding(s)`,
    review,
  };
  const errors = validateArtifact(artifact);
  if (errors.length) throw new Error(`invalid findings artifact: ${errors.map((error) => error.message).join('; ')}`);

  await writeJsonAtomic(`${paths.artifactPath}/findings.json`, artifact);
  await writeJsonAtomic(`${paths.artifactPath}/context.json`, {
    schemaVersion: '1',
    prUrl: parsed.prUrl,
    pr,
    diff: { changedFiles, byFile: files },
    commits,
    reviews,
    reviewComments: comments,
    prompt: buildReviewPrompt({ pr, diff, files: changedFiles, rules: projectRules, threads: comments }),
    warnings: offline ? ['offline fixture used'] : ['agent analysis not configured'],
    scope,
    instructionsLoaded: projectRules.map(({ path, scope: ruleScope }) => ({ path, scope: ruleScope })),
    coverage,
  });
  return { artifact, paths };
}
