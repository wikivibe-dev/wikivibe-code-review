import { test } from 'node:test';
import assert from 'node:assert/strict';
import { orchestrate } from './orchestrator.mjs';
const diff = ['diff --git a/a.js b/a.js','--- a/a.js','+++ b/a.js','@@ -1 +1,1 @@','+const a = 1;'].join('\n');
test('orchestrator continues after invalid URL and processes fixtures', async () => { const url = 'https://github.com/acme/demo/pull/1'; const result = await orchestrate({ prUrls: ['bad', url], artifactsDir: '/tmp/wikivibe-orchestrator-test', provider: {}, offlineByUrl: { [url]: { head: { sha: 'abcdef1' }, base: { sha: '1234567' }, diff, findings: [] } } }); assert.equal(result.results[0].status, 'blocked'); assert.equal(result.results[1].status, 'ok'); });
