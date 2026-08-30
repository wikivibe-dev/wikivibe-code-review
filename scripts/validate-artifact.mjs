import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const MODES = new Set(['inspect', 'publish', 'submit', 'orchestrator', 'cleanup']);
const STATUSES = new Set(['ok', 'partial', 'blocked']);
const VERDICTS = new Set(['approve', 'needs changes', 'inconclusive', 'blocked']);
const SEVERITIES = new Set(['Critical', 'Major', 'Minor']);

function issue(path, message) {
  return { path, message };
}

function isSha(value) {
  return typeof value === 'string' && /^[0-9a-f]{7,64}$/i.test(value);
}

function validateCoverage(coverage, errors) {
  if (!coverage || typeof coverage !== 'object') {
    errors.push(issue('review.coverage', 'coverage is required'));
    return;
  }
  for (const field of ['diffComplete', 'localCodeAvailable']) {
    if (typeof coverage[field] !== 'boolean') errors.push(issue(`review.coverage.${field}`, 'must be boolean'));
  }
  for (const field of ['filesTotal', 'filesInspected']) {
    if (!Number.isInteger(coverage[field]) || coverage[field] < 0) errors.push(issue(`review.coverage.${field}`, 'must be a non-negative integer'));
  }
  if (Number.isInteger(coverage.filesTotal) && Number.isInteger(coverage.filesInspected) && coverage.filesInspected > coverage.filesTotal) {
    errors.push(issue('review.coverage.filesInspected', 'cannot exceed filesTotal'));
  }
}

function validateFinding(finding, index, errors) {
  const path = `review.findings[${index}]`;
  for (const field of ['id', 'category', 'file', 'problem', 'impact', 'recommendation']) {
    if (typeof finding?.[field] !== 'string' || finding[field].length === 0) errors.push(issue(`${path}.${field}`, 'must be a non-empty string'));
  }
  if (!/^F-\d{3,}$/.test(finding?.id ?? '')) errors.push(issue(`${path}.id`, 'must match F-001 format'));
  if (!SEVERITIES.has(finding?.severity)) errors.push(issue(`${path}.severity`, 'unknown severity'));
  if (!Number.isInteger(finding?.lineStart) || !Number.isInteger(finding?.lineEnd) || finding.lineStart < 1 || finding.lineEnd < finding.lineStart) errors.push(issue(`${path}.lineStart`, 'invalid line range'));
  if (!['new', 'old', 'context'].includes(finding?.side)) errors.push(issue(`${path}.side`, 'unknown diff side'));
  if (!Array.isArray(finding?.evidence) || finding.evidence.length === 0 || finding.evidence.some((item) => typeof item !== 'string' || item.length === 0)) errors.push(issue(`${path}.evidence`, 'at least one evidence string is required'));
  if (typeof finding?.confidence !== 'number' || finding.confidence < 0 || finding.confidence > 1) errors.push(issue(`${path}.confidence`, 'must be a number between 0 and 1'));
}

export function validateArtifact(value, kind = 'findings') {
  const errors = [];
  if (!value || typeof value !== 'object' || Array.isArray(value)) return [issue('$', 'artifact must be an object')];
  if (value.schemaVersion !== '1') errors.push(issue('schemaVersion', 'must be "1"'));
  if (kind === 'findings') {
    for (const field of ['prUrl', 'owner', 'repo']) if (typeof value[field] !== 'string' || !value[field]) errors.push(issue(field, 'must be a non-empty string'));
    if (!Number.isInteger(value.number) || value.number < 1) errors.push(issue('number', 'must be a positive integer'));
    if (!MODES.has(value.mode)) errors.push(issue('mode', 'unknown mode'));
    if (!STATUSES.has(value.status)) errors.push(issue('status', 'unknown status'));
    if (!VERDICTS.has(value.verdict)) errors.push(issue('verdict', 'unknown verdict'));
    if (!value.review || typeof value.review !== 'object') errors.push(issue('review', 'review is required'));
    else {
      if (!isSha(value.review.head?.sha) || !isSha(value.review.base?.sha)) errors.push(issue('review.head.sha', 'head and base SHA are required'));
      validateCoverage(value.review.coverage, errors);
      if (!Array.isArray(value.review.findings)) errors.push(issue('review.findings', 'must be an array'));
      else value.review.findings.forEach((finding, index) => validateFinding(finding, index, errors));
      if (!Array.isArray(value.review.threadActions)) errors.push(issue('review.threadActions', 'must be an array'));
      if (value.verdict === 'approve' && value.status === 'ok' && value.review.coverage && (!value.review.coverage.diffComplete || value.review.coverage.filesInspected < value.review.coverage.filesTotal)) {
        errors.push(issue('verdict', 'approve requires complete diff coverage'));
      }
    }
  } else if (kind === 'context') {
    for (const field of ['prUrl', 'pr', 'diff', 'warnings', 'instructionsLoaded', 'coverage']) if (value[field] === undefined) errors.push(issue(field, 'is required'));
    validateCoverage(value.coverage, errors);
  } else if (kind === 'batch') {
    if (typeof value.timestamp !== 'string' || Number.isNaN(Date.parse(value.timestamp))) errors.push(issue('timestamp', 'must be an ISO timestamp'));
    for (const field of ['workspaceRoot', 'artifactsDir']) if (typeof value[field] !== 'string' || !value[field]) errors.push(issue(field, 'must be a non-empty string'));
    if (!Array.isArray(value.prUrls) || !Array.isArray(value.results)) errors.push(issue('results', 'prUrls and results must be arrays'));
  }
  return errors;
}

const isCli = fileURLToPath(import.meta.url) === process.argv[1];
if (isCli) {
  const [kind = 'findings', file] = process.argv.slice(2);
  if (!file) {
    process.stderr.write('Usage: node validate-artifact.mjs <findings|context|batch> <file.json>\n');
    process.exit(2);
  }
  try {
    const errors = validateArtifact(JSON.parse(readFileSync(file, 'utf8')), kind);
    process.stdout.write(`${JSON.stringify({ valid: errors.length === 0, errors })}\n`);
    process.exitCode = errors.length === 0 ? 0 : 1;
  } catch (error) {
    process.stderr.write(`Failed to validate artifact: ${error.message}\n`);
    process.exit(2);
  }
}
