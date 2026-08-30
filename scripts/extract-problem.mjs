#!/usr/bin/env node

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const HEADINGS = new Map([
  ['problem', 'Problem'],
  ['why', 'Why'],
  ['context', 'Context'],
  ['description', 'Description'],
  ['motivation', 'Motivation'],
  ['what', 'What'],
  ['summary', 'Summary'],
  ['goal', 'Goal'],
  ['issue', 'Issue'],
  ['acceptance criteria', 'Acceptance criteria'],
  ['проблема', 'Проблема'],
  ['почему', 'Почему'],
  ['контекст', 'Контекст'],
  ['описание', 'Описание'],
  ['мотивация', 'Мотивация'],
  ['что', 'Что'],
  ['резюме', 'Резюме'],
  ['цель', 'Цель'],
  ['задача', 'Задача'],
  ['критерии приемки', 'Критерии приемки'],
  ['критерии приёмки', 'Критерии приёмки'],
]);

const MIN_NON_WHITESPACE_CHARS = 30;

function parseArgs(argv) {
  const index = argv.indexOf('--body-file');
  return { bodyFile: index === -1 ? null : argv[index + 1] };
}

function readBody(bodyFile) {
  if (!bodyFile) {
    process.stderr.write('error: --body-file <path> is required\n');
    process.exit(2);
  }
  try {
    return readFileSync(bodyFile, 'utf8');
  } catch (error) {
    process.stderr.write(`error: cannot read --body-file: ${error.message}\n`);
    process.exit(2);
  }
}

function parseHeading(line) {
  const match = line.match(/^\s{0,3}(#{2,3})\s+(.+?)\s*$/);
  if (!match) return null;
  const text = match[2].trim().replace(/\s+#+\s*$/, '').replace(/[：:]\s*$/, '').trim();
  const key = text.split(/\s*[:：]\s*/, 1)[0].trim().toLowerCase();
  return { level: match[1].length, text, key };
}

function countNonWhitespace(value) {
  return [...value].filter((character) => !/\s/.test(character)).length;
}

function findSection(body) {
  const lines = body.split(/\r?\n/);
  const candidates = [];
  let fenced = false;
  for (let index = 0; index < lines.length; index += 1) {
    if (/^\s*(```|~~~)/.test(lines[index])) {
      fenced = !fenced;
      continue;
    }
    if (fenced) continue;
    const heading = parseHeading(lines[index]);
    const displayHeading = heading && HEADINGS.get(heading.key);
    if (displayHeading) {
      candidates.push({ startLine: index + 1, startLevel: heading.level, headingText: displayHeading });
    }
  }

  for (const candidate of candidates) {
    let endLine = lines.length;
    fenced = false;
    for (let index = candidate.startLine; index < lines.length; index += 1) {
      if (/^\s*(```|~~~)/.test(lines[index])) {
        fenced = !fenced;
        continue;
      }
      if (!fenced) {
        const heading = parseHeading(lines[index]);
        if (heading && heading.level <= candidate.startLevel) {
          endLine = index;
          break;
        }
      }
    }
    const content = lines.slice(candidate.startLine, endLine).join('\n').trim();
    if (countNonWhitespace(content) >= MIN_NON_WHITESPACE_CHARS) {
      return {
        found: true,
        heading: candidate.headingText,
        content,
        lineStart: candidate.startLine + 1,
        lineEnd: endLine,
      };
    }
  }
  return { found: false };
}

const { bodyFile } = parseArgs(process.argv.slice(2));
process.stdout.write(`${JSON.stringify(findSection(readBody(bodyFile)))}\n`);
