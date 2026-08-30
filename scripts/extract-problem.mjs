#!/usr/bin/env node

import { readFileSync } from 'node:fs';

const HEADINGS = new Map([
  ['problem', 'Problem'],
  ['why', 'Why'],
  ['context', 'Context'],
  ['description', 'Description'],
  ['motivation', 'Motivation'],
  ['what', 'What'],
  ['summary', 'Summary'],
  ['проблема', 'Проблема'],
  ['почему', 'Почему'],
  ['контекст', 'Контекст'],
  ['описание', 'Описание'],
  ['мотивация', 'Мотивация'],
  ['что', 'Что'],
  ['резюме', 'Резюме'],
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
  const match = line.match(/^(#{2,3})\s+(.+?)\s*$/);
  if (!match) return null;
  return { level: match[1].length, text: match[2].trim() };
}

function countNonWhitespace(value) {
  return [...value].filter((character) => !/\s/.test(character)).length;
}

function findSection(body) {
  const lines = body.split(/\r?\n/);
  let startLine = -1;
  let startLevel = 0;
  let headingText = null;

  for (let index = 0; index < lines.length; index += 1) {
    const heading = parseHeading(lines[index]);
    const displayHeading = heading && HEADINGS.get(heading.text.toLowerCase());
    if (displayHeading) {
      startLine = index + 1;
      startLevel = heading.level;
      headingText = displayHeading;
      break;
    }
  }

  if (startLine === -1) return { found: false };

  let endLine = lines.length;
  for (let index = startLine; index < lines.length; index += 1) {
    const heading = parseHeading(lines[index]);
    if (heading && heading.level <= startLevel) {
      endLine = index;
      break;
    }
  }

  const content = lines.slice(startLine, endLine).join('\n').trim();
  if (countNonWhitespace(content) < MIN_NON_WHITESPACE_CHARS) {
    return { found: false };
  }

  return { found: true, heading: headingText, content };
}

const { bodyFile } = parseArgs(process.argv.slice(2));
process.stdout.write(`${JSON.stringify(findSection(readBody(bodyFile)))}\n`);
