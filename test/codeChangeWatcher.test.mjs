import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { watchForCodeChanges } from '../src/codeChangeWatcher.js';

const quietPeriodMs = 150;

test('several quick saves trigger one restart after things go quiet', async () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'emux-watch-'));
  let restartCount = 0;
  const watcher = watchForCodeChanges(folder, () => { restartCount += 1; }, quietPeriodMs);
  fs.writeFileSync(path.join(folder, 'renderer.mjs'), 'one');
  fs.writeFileSync(path.join(folder, 'styles.css'), 'two');
  fs.writeFileSync(path.join(folder, 'renderer.mjs'), 'three');
  await new Promise(resolve => setTimeout(resolve, quietPeriodMs * 4));
  watcher.close();
  assert.equal(restartCount, 1);
});
