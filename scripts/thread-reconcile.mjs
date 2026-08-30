import { createHash } from 'node:crypto';

export function normalizeComment(value) {
  return String(value ?? '').toLowerCase().replace(/```[\s\S]*?```/g, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

export function findingFingerprint(finding) {
  const value = [finding.file, finding.category, normalizeComment(finding.problem), normalizeComment(finding.recommendation)].join('|');
  return createHash('sha256').update(value).digest('hex');
}

export function reconcileThreads(findings, threads = []) {
  return threads.map((thread) => {
    const body = normalizeComment(thread.firstNote?.body ?? thread.body);
    const sameFile = findings.filter((finding) => finding.file === (thread.firstNote?.position?.path ?? thread.path));
    const match = sameFile.find((finding) => body.includes(normalizeComment(finding.problem).slice(0, 60))) ?? null;
    if (!match) return { discussionId: thread.discussionId ?? thread.id ?? null, action: 'skip', reason: 'no confident finding match', autoDecision: true };
    return { discussionId: thread.discussionId ?? thread.id ?? null, findingId: match.id, matchedBy: 'content', action: thread.resolved || thread.isOutdated ? 'skip' : 'reissue', reason: thread.resolved ? 'thread already resolved' : thread.isOutdated ? 'thread outdated' : 'finding remains' };
  });
}
