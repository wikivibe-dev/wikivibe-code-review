import { createHash } from 'node:crypto';

function normalizePath(value) {
  if (typeof value !== 'string') return null;
  const unquoted = value.replace(/^"|"$/g, '');
  if (unquoted === '/dev/null') return null;
  return unquoted.replace(/^(?:a|b)\//, '');
}

function parseCount(value) {
  return value === undefined ? 1 : Number(value);
}

export function parseUnifiedDiff(diff) {
  if (typeof diff !== 'string') throw new TypeError('diff must be a string');
  const files = [];
  let current = null;
  let hunk = null;

  for (const line of diff.split(/\r?\n/)) {
    if (line.startsWith('diff --git ')) {
      const parts = line.slice('diff --git '.length).split(' ');
      current = { oldPath: normalizePath(parts[0]), newPath: normalizePath(parts[1]), hunks: [], binary: false };
      files.push(current);
      hunk = null;
      continue;
    }
    if (!current) continue;
    if (/^(?:Binary files |GIT binary patch)/.test(line)) {
      current.binary = true;
      continue;
    }
    const header = line.match(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/);
    if (header) {
      hunk = {
        oldStart: Number(header[1]),
        oldCount: parseCount(header[2]),
        newStart: Number(header[3]),
        newCount: parseCount(header[4]),
        oldLines: new Set(),
        newLines: new Set(),
        contextLines: new Set(),
      };
      current.hunks.push(hunk);
      continue;
    }
    if (!hunk || line.startsWith('\\')) continue;
    if (line.startsWith('+') && !line.startsWith('+++')) {
      hunk.newLines.add(hunk.newCursor ??= hunk.newStart);
      hunk.newCursor += 1;
    } else if (line.startsWith('-') && !line.startsWith('---')) {
      hunk.oldLines.add(hunk.oldCursor ??= hunk.oldStart);
      hunk.oldCursor += 1;
    } else if (line.startsWith(' ')) {
      hunk.oldLines.add(hunk.oldCursor ??= hunk.oldStart);
      hunk.newLines.add(hunk.newCursor ??= hunk.newStart);
      hunk.contextLines.add(hunk.newCursor);
      hunk.oldCursor += 1;
      hunk.newCursor += 1;
    }
  }

  for (const file of files) {
    for (const item of file.hunks) {
      delete item.oldCursor;
      delete item.newCursor;
    }
  }
  return files;
}

export function diffPathHash(path) {
  if (typeof path !== 'string' || path.length === 0) throw new TypeError('path must be a non-empty string');
  return createHash('sha256').update(path).digest('hex');
}

export function findDiffFile(files, path) {
  return files.find((file) => file.newPath === path || file.oldPath === path) ?? null;
}

export function validateFindingAnchor({ files, file, lineStart, lineEnd = lineStart, side = 'new' }) {
  if (!Array.isArray(files)) return { valid: false, reason: 'parsed diff files are required' };
  if (!Number.isInteger(lineStart) || !Number.isInteger(lineEnd) || lineStart < 1 || lineEnd < lineStart) {
    return { valid: false, reason: 'line range must be positive integers' };
  }
  if (!['new', 'old', 'context'].includes(side)) return { valid: false, reason: 'unknown diff side' };
  const diffFile = findDiffFile(files, file);
  if (!diffFile) return { valid: false, reason: 'file is not present in diff' };
  if (diffFile.binary) return { valid: false, reason: 'binary files cannot have line anchors' };
  const lineSet = side === 'old' ? 'oldLines' : 'newLines';
  const valid = diffFile.hunks.some((hunk) => {
    const set = hunk[lineSet];
    for (let line = lineStart; line <= lineEnd; line += 1) {
      if (!set.has(line)) return false;
    }
    return side === 'context'
      ? [...Array(lineEnd - lineStart + 1)].every((_, index) => hunk.contextLines.has(lineStart + index))
      : true;
  });
  return valid ? { valid: true } : { valid: false, reason: 'line range is not present on the requested diff side' };
}

export function githubDiffLink(prUrl, path, line, side = 'new') {
  const suffix = side === 'old' ? `L${line}` : `R${line}`;
  return `${prUrl.replace(/\/$/, '')}/files#diff-${diffPathHash(path)}${suffix}`;
}
