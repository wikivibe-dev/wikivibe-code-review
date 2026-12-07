import { inspect } from './inspect.mjs';
import { parsePrUrl } from './pr-url.mjs';
export async function orchestrate({ prUrls, artifactsDir, provider, offlineByUrl = {} }) {
  const results = [];
  for (const prUrl of prUrls) {
    try {
      const parsed = parsePrUrl(prUrl);
      if (!parsed.ok) throw new Error(parsed.error);
      const result = await inspect({ prUrl, artifactsDir, provider, offline: offlineByUrl[prUrl] ?? null });
      results.push({ prUrl, status: result.artifact.status, verdict: result.artifact.verdict, findingsTotal: result.artifact.review.findings.length, findingsPath: `${result.paths.artifactPath}/findings.json` });
    } catch (error) { results.push({ prUrl, status: 'blocked', verdict: 'blocked', error: error.message }); }
  }
  return { timestamp: new Date().toISOString(), artifactsDir: artifactsDir ?? null, prUrls, results };
}

export async function cleanup({ markers, remove }) {
  const results = [];
  for (const marker of markers) {
    try { await remove(marker); results.push({ marker, status: 'removed' }); }
    catch (error) { results.push({ marker, status: 'blocked', error: error.message }); }
  }
  return results;
}
