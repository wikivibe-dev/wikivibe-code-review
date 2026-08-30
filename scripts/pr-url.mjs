import { relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const PR_URL_RE = /^https:\/\/github\.com\/([^/]+)\/([^/]+)\/pull\/(\d+)\/?$/i;
const SAFE_SEGMENT_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;

export function parsePrUrl(value) {
  if (typeof value !== 'string') return { ok: false, error: 'PR URL must be a string' };
  const match = value.trim().match(PR_URL_RE);
  if (!match || Number(match[3]) < 1) {
    return { ok: false, error: 'expected https://github.com/<owner>/<repo>/pull/<number>' };
  }
  return {
    ok: true,
    owner: match[1],
    repo: match[2].replace(/\.git$/i, ''),
    number: Number(match[3]),
    prUrl: `https://github.com/${match[1]}/${match[2]}/pull/${Number(match[3])}`,
  };
}

export function canonicalRepoUrl(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim().replace(/\.git$/i, '').replace(/\/+$/, '');
  const https = trimmed.match(/^https?:\/\/github\.com\/([^/]+)\/([^/]+)$/i);
  if (https) return `github.com/${https[1].toLowerCase()}/${https[2].toLowerCase()}`;
  const ssh = trimmed.match(/^git@github\.com:([^/]+)\/([^/]+)$/i);
  if (ssh) return `github.com/${ssh[1].toLowerCase()}/${ssh[2].toLowerCase()}`;
  const gitSsh = trimmed.match(/^ssh:\/\/git@github\.com\/([^/]+)\/([^/]+)$/i);
  if (gitSsh) return `github.com/${gitSsh[1].toLowerCase()}/${gitSsh[2].toLowerCase()}`;
  return null;
}

export function safeSegment(value, label = 'segment') {
  if (typeof value !== 'string' || !SAFE_SEGMENT_RE.test(value)) {
    throw new Error(`${label} must match ${SAFE_SEGMENT_RE}`);
  }
  return value;
}

export function reviewId(owner, repo, number) {
  if (!Number.isInteger(number) || number < 1) throw new Error('number must be a positive integer');
  return `${safeSegment(owner, 'owner')}__${safeSegment(repo, 'repo')}__${number}`;
}

export function isPathInside(root, target) {
  const relativePath = relative(root, target);
  return relativePath === '' || (!relativePath.startsWith('../') && relativePath !== '..' && !relativePath.startsWith('/'));
}

const isCli = fileURLToPath(import.meta.url) === process.argv[1];
if (isCli) {
  const value = process.argv[2];
  process.stdout.write(`${JSON.stringify(parsePrUrl(value))}\n`);
}
