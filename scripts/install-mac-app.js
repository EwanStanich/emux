// Installs a built emux.app into /Applications.
// Usage: node install-mac-app.js <built bundle path> [--wait]
// With --wait it runs detached: it waits for the running emux to quit (so npm run package
// can be started from an emux pane), then installs the new build and opens it.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const installedPath = '/Applications/emux.app';
const pollIntervalMs = 500;
const maxWaitMs = 30 * 60 * 1000;

function isInstalledAppRunning() {
  try {
    // -a: macOS pgrep skips its own ancestors by default, and emux is an ancestor when this runs in an emux pane.
    return execFileSync('pgrep', ['-a', '-f', `${installedPath}/Contents/MacOS/`], { encoding: 'utf8' }).trim() !== '';
  } catch {
    return false; // pgrep exits 1 when nothing matches.
  }
}

function install(bundlePath) {
  fs.rmSync(installedPath, { recursive: true, force: true });
  execFileSync('ditto', [bundlePath, installedPath]);
  // Remove the build copy, so only the installed app (which has the Documents permission) can be opened.
  fs.rmSync(path.dirname(bundlePath), { recursive: true, force: true });
}

async function waitForQuitThenInstall(bundlePath) {
  const startedAt = Date.now();
  while (isInstalledAppRunning()) {
    if (Date.now() - startedAt > maxWaitMs) throw new Error('Gave up: emux was not quit within 30 minutes.');
    await new Promise(resolve => setTimeout(resolve, pollIntervalMs));
  }
  install(bundlePath);
  // Open with a plain environment, like a Dock launch. This process was started from a Claude
  // chat, and `open` would otherwise pass that chat's variables on to emux and every pane.
  const { HOME, USER, LOGNAME, TMPDIR, LANG } = process.env;
  const launchEnvironment = Object.fromEntries(Object.entries({ HOME, USER, LOGNAME, TMPDIR, LANG }).filter(([, value]) => value));
  execFileSync('/usr/bin/open', [installedPath], { env: { ...launchEnvironment, PATH: '/usr/bin:/bin:/usr/sbin:/sbin' } });
}

module.exports = { installedPath, isInstalledAppRunning, install };

if (require.main === module) {
  const [bundlePath, mode] = process.argv.slice(2);
  if (mode === '--wait') {
    waitForQuitThenInstall(bundlePath).then(
      () => console.log(`${new Date().toISOString()} Installed and opened ${installedPath}`),
      error => { console.error(`${new Date().toISOString()} ${error.message}`); process.exitCode = 1; },
    );
  } else {
    install(bundlePath);
  }
}
