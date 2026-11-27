import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { writeJsonAtomically, readJsonFile } from '../src/jsonFile.js';

function scratchFolder() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'emux-json-'));
}

test('saving replaces the previous contents and leaves no temporary file behind', () => {
  const folder = scratchFolder();
  const sessionPath = path.join(folder, 'session.json');
  writeJsonAtomically(sessionPath, { tabs: 1 });
  writeJsonAtomically(sessionPath, { tabs: 2 });
  assert.deepEqual(readJsonFile(sessionPath, null), { tabs: 2 });
  assert.deepEqual(fs.readdirSync(folder), ['session.json']);
});

test('a missing file reads as the fallback value', () => {
  assert.deepEqual(readJsonFile(path.join(scratchFolder(), 'missing.json'), {}), {});
});
