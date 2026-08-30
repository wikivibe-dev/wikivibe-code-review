import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SENSITIVE_KEY_RE = /(token|secret|password|passwd|api[_-]?key|authorization|cookie|private[_-]?key|client[_-]?secret)/i;
const SECRET_PATTERNS = [
  /-----BEGIN [^-]*PRIVATE KEY-----[\s\S]*?-----END [^-]*PRIVATE KEY-----/g,
  /\b(?:gh[pousr]|github_pat|github_app)_[A-Za-z0-9_]+\b/g,
  /\bAKIA[0-9A-Z]{16}\b/g,
  /\bBearer\s+[A-Za-z0-9._~+\-/]+=*/gi,
  /\b(?:sk|pk)_(?:live|test)_[A-Za-z0-9]+\b/g,
];

export function redactText(value) {
  if (typeof value !== 'string') return value;
  return SECRET_PATTERNS.reduce((text, pattern) => text.replace(pattern, '[REDACTED]'), value);
}

export function redactValue(value, key = '') {
  if (SENSITIVE_KEY_RE.test(key)) return '[REDACTED]';
  if (typeof value === 'string') return redactText(value);
  if (Array.isArray(value)) return value.map((item) => redactValue(item));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([childKey, childValue]) => [childKey, redactValue(childValue, childKey)]));
  }
  return value;
}

export function redactArtifact(value) {
  return redactValue(value);
}

const isCli = fileURLToPath(import.meta.url) === process.argv[1];
if (isCli) {
  const [inputPath, outputPath] = process.argv.slice(2);
  if (!inputPath || !outputPath) {
    process.stderr.write('Usage: node redact.mjs <input.json> <output.json>\n');
    process.exit(2);
  }
  try {
    const value = JSON.parse(readFileSync(inputPath, 'utf8'));
    writeFileSync(outputPath, `${JSON.stringify(redactArtifact(value), null, 2)}\n`, { mode: 0o600 });
  } catch (error) {
    process.stderr.write(`Failed to redact JSON: ${error.message}\n`);
    process.exit(2);
  }
}
