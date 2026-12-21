import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (...parts) => readFileSync(path.join(packageRoot, ...parts), 'utf8');

const asyncapi = read('asyncapi.yaml');
const eventsTs = read('src', 'events.ts');
const topologyTs = read('src', 'topology.ts');

const EVENTS = [
  { name: 'exam.scheduled', envelope: 'ExamScheduledEvent', schema: 'ExamScheduledPayload' },
  { name: 'attempt.submitted', envelope: 'AttemptSubmittedEvent', schema: 'AttemptSubmittedPayload' },
  { name: 'attempt.graded', envelope: 'AttemptGradedEvent', schema: 'AttemptGradedPayload' },
];

function schemaBlock(name) {
  const marker = `    ${name}:\n`;
  const start = asyncapi.indexOf(marker);
  assert.notEqual(start, -1, `AsyncAPI schema ${name} is missing`);
  const lines = asyncapi.slice(start).split('\n');
  const block = [lines[0]];
  for (const line of lines.slice(1)) {
    if (/^ {4}[A-Za-z]/.test(line) || /^ {2}[A-Za-z]/.test(line) || /^[A-Za-z]/.test(line)) break;
    block.push(line);
  }
  return block.join('\n');
}

function schemaFields(name) {
  const block = schemaBlock(name);
  const required = (block.match(/^      required: \[([^\]]+)\]/m)?.[1] ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .sort();
  const props = [...block.matchAll(/^        ([A-Za-z][A-Za-z0-9]*):$/gm)].map((m) => m[1]).sort();
  return { required, props };
}

function interfaceFields(name) {
  const match = eventsTs.match(new RegExp(`export interface ${name} \\{([\\s\\S]*?)\\n\\}`));
  assert.ok(match, `TypeScript interface ${name} is missing`);
  const all = [...match[1].matchAll(/^  ([A-Za-z][A-Za-z0-9]*)(\?)?:/gm)];
  return {
    required: all.filter((m) => !m[2]).map((m) => m[1]).sort(),
    props: all.map((m) => m[1]).sort(),
  };
}

test('every service has an OpenAPI 3 document with info and paths', () => {
  const dir = path.join(packageRoot, 'openapi');
  const files = readdirSync(dir).filter((f) => f.endsWith('.yaml')).sort();
  assert.equal(files.length, 7, 'expected one OpenAPI document per backend service');
  for (const file of files) {
    const doc = read('openapi', file);
    assert.match(doc, /^openapi:\s*3\./m, `${file} must declare OpenAPI 3`);
    assert.match(doc, /^info:/m, `${file} must declare info`);
    assert.match(doc, /^paths:/m, `${file} must declare paths`);
  }
});

test('AsyncAPI declares publish and subscribe channels for every domain event', () => {
  assert.match(asyncapi, /^asyncapi:\s*['"]?2\.6\.0['"]?/m);
  for (const { name } of EVENTS) {
    const channelMatch = asyncapi.match(new RegExp(`^  ${name.replace('.', '\\.')}:\\n([\\s\\S]*?)(?=^  [a-z]|^components:)`, 'm'));
    assert.ok(channelMatch, `channel ${name} is missing`);
    assert.match(channelMatch[1], /^    publish:/m, `${name} needs a publish operation`);
    assert.match(channelMatch[1], /^    subscribe:/m, `${name} needs a subscribe operation`);
  }
});

test('event names in topology, TypeScript envelopes and AsyncAPI channels match', () => {
  for (const { name, envelope } of EVENTS) {
    assert.ok(topologyTs.includes(`'${name}'`), `topology is missing ${name}`);
    assert.ok(
      new RegExp(`export interface ${envelope} extends EventEnvelope<'${name.replace('.', '\\.')}',`).test(eventsTs),
      `${envelope} must bind to ${name}`,
    );
    assert.match(asyncapi, new RegExp(`^  ${name.replace('.', '\\.')}:`, 'm'));
  }
});

test('AsyncAPI payload schemas match the shared TypeScript payload interfaces', () => {
  for (const { schema } of EVENTS) {
    const fromSchema = schemaFields(schema);
    const fromTs = interfaceFields(schema);
    assert.deepEqual(fromSchema.props, fromTs.props, `${schema} properties differ`);
    assert.deepEqual(fromSchema.required, fromTs.required, `${schema} required fields differ`);
  }
});
