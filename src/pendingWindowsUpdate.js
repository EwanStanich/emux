const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawn } = require('node:child_process');

function nodeExecutablePath() {
  try {
    return execFileSync('where', ['node'], { encoding: 'utf8', windowsHide: true }).split(/\r?\n/)[0].trim();
  } catch {
    return null;
  }
}

function startPendingWindowsUpdate(executablePath) {
  const installedFolder = path.dirname(executablePath);
  const pendingBuildFolder = `${installedFolder}-next`;
  const installerScriptPath = path.join(installedFolder, '..', '..', 'scripts', 'install-windows-app.js');
  if (!fs.existsSync(pendingBuildFolder) || !fs.existsSync(installerScriptPath)) return false;
  const nodePath = nodeExecutablePath();
  if (!nodePath) return false;
  const logFile = fs.openSync(path.join(os.tmpdir(), 'emux-install.log'), 'a');
  spawn(nodePath, [installerScriptPath, pendingBuildFolder, installedFolder], { detached: true, stdio: ['ignore', logFile, logFile], windowsHide: true }).unref();
  return true;
}

module.exports = { startPendingWindowsUpdate };
