const SHA_RE = /^[0-9a-f]{7,64}$/i;

export function isSha(value) {
  return typeof value === 'string' && SHA_RE.test(value);
}

export function checkPrSnapshot({ metadata, diffHeadSha, latestMetadata = null }) {
  const initialSha = metadata?.head?.sha ?? metadata?.headSha;
  const latestSha = latestMetadata?.head?.sha ?? latestMetadata?.headSha ?? initialSha;
  if (!isSha(initialSha) || !isSha(diffHeadSha)) {
    return { stable: false, reason: 'missing or invalid head SHA' };
  }
  if (initialSha !== diffHeadSha) {
    return { stable: false, reason: 'head SHA changed while loading the diff', expected: initialSha, actual: diffHeadSha };
  }
  if (latestSha !== initialSha) {
    return { stable: false, reason: 'PR was force-pushed during review', expected: initialSha, actual: latestSha };
  }
  return { stable: true, headSha: initialSha };
}

export function assertSnapshotStable(input) {
  const result = checkPrSnapshot(input);
  if (!result.stable) throw new Error(`stale PR snapshot: ${result.reason}`);
  return result;
}
