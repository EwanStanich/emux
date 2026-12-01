const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { withoutInheritedSessionVariables } = require('../src/inheritedEnvironment');

const lockedFolderErrorCodes = new Set(['EPERM', 'EBUSY', 'EACCES']);
const pollIntervalMs = 1000;
const quitWaitLimitMs = 60 * 1000;
const renameAttempts = 20;
const renameRetryDelayMs = 250;

function isLockedFolderError(folderError) {
  return lockedFolderErrorCodes.has(folderError.code);
}

function removeUnlessLocked(folderPath) {
  try {
    fs.rmSync(folderPath, { recursive: true, force: true });
  } catch (removeError) {
    if (!isLockedFolderError(removeError)) throw removeError;
  }
}

function sleepSync(durationMs) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, durationMs);
}

function renamedWithRetries(fromFolder, toFolder) {
  for (let attempt = 1; attempt <= renameAttempts; attempt++) {
    try {
      fs.renameSync(fromFolder, toFolder);
      return true;
    } catch (renameError) {
      if (!isLockedFolderError(renameError)) throw renameError;
      sleepSync(renameRetryDelayMs);
    }
  }
  return false;
}

function tryInstall(buildFolder, installedFolder) {
  if (!fs.existsSync(buildFolder)) throw new Error(`No new build at ${buildFolder}`);
  const retiredFolder = `${installedFolder}-old`;
  removeUnlessLocked(retiredFolder);
  if (fs.existsSync(retiredFolder)) return false;
  if (fs.existsSync(installedFolder) && !renamedWithRetries(installedFolder, retiredFolder)) return false;
  if (!renamedWithRetries(buildFolder, installedFolder)) {
    fs.renameSync(retiredFolder, installedFolder);
    return false;
  }
  removeUnlessLocked(retiredFolder);
  return true;
}

function openInstalledApp(installedFolder) {
  spawn(path.join(installedFolder, 'emux.exe'), [], { detached: true, stdio: 'ignore', env: withoutInheritedSessionVariables(process.env) }).unref();
}

function setAsideFailedBuild(buildFolder) {
  const failedBuildFolder = `${buildFolder}-failed`;
  fs.rmSync(failedBuildFolder, { recursive: true, force: true });
  fs.renameSync(buildFolder, failedBuildFolder);
}

async function installOnceEmuxHasQuit(buildFolder, installedFolder) {
  const startedAt = Date.now();
  try {
    while (!tryInstall(buildFolder, installedFolder)) {
      if (Date.now() - startedAt > quitWaitLimitMs) {
        setAsideFailedBuild(buildFolder);
        throw new Error(`emux did not release ${installedFolder}, so the new build was set aside`);
      }
      await new Promise(resolve => setTimeout(resolve, pollIntervalMs));
    }
  } finally {
    openInstalledApp(installedFolder);
  }
}

module.exports = { tryInstall };

if (require.main === module) {
  const [buildFolder, installedFolder] = process.argv.slice(2);
  installOnceEmuxHasQuit(buildFolder, installedFolder).then(
    () => console.log(`${new Date().toISOString()} Installed and opened ${installedFolder}`),
    installError => { console.error(`${new Date().toISOString()} ${installError.message}`); process.exitCode = 1; },
  );
}
