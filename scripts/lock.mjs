import { mkdir, writeFile, rm } from 'node:fs/promises';
import { dirname } from 'node:path';
export async function withLock(lockPath, fn) { await mkdir(dirname(lockPath), { recursive: true, mode: 0o700 }); try { await writeFile(lockPath, `${process.pid}\n`, { flag: 'wx', mode: 0o600 }); } catch { throw new Error(`review lock exists: ${lockPath}`); } try { return await fn(); } finally { await rm(lockPath, { force: true }); } }
export const LIMITS = Object.freeze({ maxDiffBytes: 100 * 1024 * 1024, maxBodyBytes: 2 * 1024 * 1024, maxFindings: 500 });
export function assertSize(value, max, label) { if (Buffer.byteLength(String(value ?? ''), 'utf8') > max) throw new Error(`${label} exceeds ${max} bytes`); }
