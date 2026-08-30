import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { withLock, assertSize } from './lock.mjs';
test('lock prevents concurrent ownership and releases after completion', async () => { const root = await mkdtemp(join(tmpdir(), 'wikivibe-lock-')); const path = join(root, 'review.lock'); await assert.rejects(withLock(path, async () => withLock(path, async () => true)), /lock exists/); assert.equal(await withLock(path, async () => true), true); });
test('size limit rejects oversized input', () => assert.throws(() => assertSize('12345', 4, 'diff'), /exceeds/));
