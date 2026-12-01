import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import windowsInstaller from '../scripts/install-windows-app.js';
const { tryInstall } = windowsInstaller;

function folderHolding(parentFolder, folderName, fileText) {
  const folderPath = path.join(parentFolder, folderName);
  fs.mkdirSync(folderPath);
  fs.writeFileSync(path.join(folderPath, 'version.txt'), fileText);
  return folderPath;
}

test('NewBuildReplacesInstalledAppWhenItIsNotRunning', () => {
  const parentFolder = fs.mkdtempSync(path.join(os.tmpdir(), 'emux-install-'));
  const installedFolder = folderHolding(parentFolder, 'app', 'old');
  const buildFolder = folderHolding(parentFolder, 'app-next', 'new');
  assert.equal(tryInstall(buildFolder, installedFolder), true);
  assert.equal(fs.readFileSync(path.join(installedFolder, 'version.txt'), 'utf8'), 'new');
  assert.deepEqual(fs.readdirSync(parentFolder), ['app']);
});

test('RunningAppIsSwappedOutAndItsOldCopyBlocksTheNextInstall', { skip: process.platform !== 'win32' }, async () => {
  const parentFolder = fs.mkdtempSync(path.join(os.tmpdir(), 'emux-install-'));
  const installedFolder = folderHolding(parentFolder, 'app', 'old');
  const buildFolder = folderHolding(parentFolder, 'app-next', 'new');
  const runningCopyPath = path.join(installedFolder, 'running.exe');
  fs.copyFileSync(process.execPath, runningCopyPath);
  const runningApp = spawn(runningCopyPath, ['-e', 'setTimeout(() => {}, 60000)']);
  await new Promise(resolve => runningApp.once('spawn', resolve));
  try {
    assert.equal(tryInstall(buildFolder, installedFolder), true);
    assert.equal(fs.readFileSync(path.join(installedFolder, 'version.txt'), 'utf8'), 'new');
    assert.ok(fs.existsSync(`${installedFolder}-old`));
    const secondBuildFolder = folderHolding(parentFolder, 'app-next', 'newer');
    assert.equal(tryInstall(secondBuildFolder, installedFolder), false);
    assert.equal(fs.readFileSync(path.join(installedFolder, 'version.txt'), 'utf8'), 'new');
  } finally {
    runningApp.kill();
    await new Promise(resolve => runningApp.once('exit', resolve));
  }
});
