import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('./extract-problem.mjs', import.meta.url));

function run(body) {
  const dir = mkdtempSync(join(tmpdir(), 'wikivibe-extract-problem-'));
  const file = join(dir, 'body.md');
  writeFileSync(file, body, 'utf8');
  try {
    return JSON.parse(execFileSync('node', [SCRIPT, '--body-file', file], { encoding: 'utf8' }));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('extracts an English problem section and stops at the next same-level heading', () => {
  const result = run([
    '## Problem',
    'The retry worker drops the event after a timeout and leaves the record in a wrong state.',
    '### Details',
    'The details belong to the problem section.',
    '## Solution',
    'This must not be included.',
  ].join('\n'));
  assert.equal(result.found, true);
  assert.equal(result.heading, 'Problem');
  assert.match(result.content, /retry worker/);
  assert.doesNotMatch(result.content, /must not be included/);
});

test('extracts a Russian section case-insensitively', () => {
  const result = run('### ПРОБЛЕМА\nИнтеграция падает при пустом ответе внешнего сервиса и теряет задачу.');
  assert.equal(result.found, true);
  assert.equal(result.heading, 'Проблема');
});

test('returns not found for a missing or short section', () => {
  assert.deepEqual(run('## Implementation\nОписание реализации без секции проблемы.'), { found: false });
  assert.deepEqual(run('## Problem\nToo short.'), { found: false });
});

test('accepts only h2 and h3 headings', () => {
  assert.deepEqual(run('# Problem\nThis is intentionally not a valid section heading.'), { found: false });
});

test('skips a short candidate and extracts the next useful section', () => {
  const result = run('## Summary\nShort.\n## Problem: retry state\nThe worker loses the record after a timeout and cannot recover it.');
  assert.equal(result.found, true);
  assert.equal(result.heading, 'Problem');
  assert.match(result.content, /worker loses/);
});

test('ignores headings inside fenced code blocks and accepts indentation', () => {
  const result = run('```md\n## Problem\nnot the PR context\n```\n  ## Why\nThe external callback is retried forever and exhausts the queue capacity.');
  assert.equal(result.found, true);
  assert.equal(result.heading, 'Why');
  assert.doesNotMatch(result.content, /not the PR context/);
});
