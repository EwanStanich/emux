const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const projectRoot = path.resolve(__dirname, '..');
const electronDistFolder = path.join(projectRoot, 'node_modules', 'electron', 'dist');
const appEntries = ['package.json', 'src', 'bin', 'assets'];
const runtimePackages =['node-pty', '@xterm/xterm', '@xterm/addon-fit', '@xterm/addon-webgl'];

function copyAppInto(appFolder) {
  for (const entry of appEntries) {
    fs.cpSync(path.join(projectRoot, entry), path.join(appFolder, entry), { recursive: true });
  }
  for (const packageName of runtimePackages) {
    fs.cpSync(path.join(projectRoot, 'node_modules', packageName), path.join(appFolder, 'node_modules', packageName), { recursive: true });
  }
}

function installWindowsApp(buildFolder, installedFolder) {
  if (require('./install-windows-app').tryInstall(buildFolder, installedFolder)) return installedFolder;
  return `${buildFolder}\nClose and reopen emux. It installs the new version as it opens.`;
}

function packageForWindows() {
  const installedFolder = path.join(projectRoot, 'dist', 'emux-win32-x64');
  const outputFolder = `${installedFolder}-next`;
  const executablePath = path.join(outputFolder, 'emux.exe');
  const rceditPath = path.join(projectRoot, 'node_modules', 'rcedit', 'bin', 'rcedit-x64.exe');
  fs.rmSync(outputFolder, { recursive: true, force: true });
  fs.cpSync(electronDistFolder, outputFolder, { recursive: true });
  fs.renameSync(path.join(outputFolder, 'electron.exe'), executablePath);
  fs.rmSync(path.join(outputFolder, 'resources', 'default_app.asar'), { force: true });
  copyAppInto(path.join(outputFolder, 'resources', 'app'));
  execFileSync(rceditPath, [
    executablePath,
    '--set-icon', path.join(projectRoot, 'assets', 'icon.ico'),
    '--set-version-string', 'ProductName', 'emux',
    '--set-version-string', 'FileDescription', 'emux',
  ]);
  return installWindowsApp(outputFolder, installedFolder);
}

function renameMacBundle(infoPlistPath) {
  const infoPlist = fs.readFileSync(infoPlistPath, 'utf8')
    .replace(/(<key>CFBundle(?:Display)?Name<\/key>\s*<string>)Electron(<\/string>)/g, '$1emux$2')
    .replace(/(<key>CFBundleIdentifier<\/key>\s*<string>)[^<]+(<\/string>)/, '$1com.emux.app$2');
  fs.writeFileSync(infoPlistPath, infoPlist);
}

function setPlistValue(infoPlistPath, key, value) {
  execFileSync('plutil', ['-replace', key, '-string', value, infoPlistPath]);
}

// Electron treats an app whose executable is named "Electron" as unpackaged (dev mode),
// so rename the main executable and the helper apps to emux, as electron-packager does.
function renameMacExecutables(bundlePath) {
  const contentsFolder = path.join(bundlePath, 'Contents');
  fs.renameSync(path.join(contentsFolder, 'MacOS', 'Electron'), path.join(contentsFolder, 'MacOS', 'emux'));
  setPlistValue(path.join(contentsFolder, 'Info.plist'), 'CFBundleExecutable', 'emux');

  const frameworksFolder = path.join(contentsFolder, 'Frameworks');
  for (const helperBundleName of fs.readdirSync(frameworksFolder)) {
    const helperMatch = helperBundleName.match(/^Electron Helper( \(\w+\))?\.app$/);
    if (!helperMatch) continue;
    const helperSuffix = helperMatch[1] || '';
    const newHelperName = `emux Helper${helperSuffix}`;
    const helperContentsFolder = path.join(frameworksFolder, helperBundleName, 'Contents');
    fs.renameSync(path.join(helperContentsFolder, 'MacOS', `Electron Helper${helperSuffix}`), path.join(helperContentsFolder, 'MacOS', newHelperName));
    const helperInfoPlistPath = path.join(helperContentsFolder, 'Info.plist');
    setPlistValue(helperInfoPlistPath, 'CFBundleExecutable', newHelperName);
    setPlistValue(helperInfoPlistPath, 'CFBundleName', newHelperName);
    setPlistValue(helperInfoPlistPath, 'CFBundleDisplayName', newHelperName);
    setPlistValue(helperInfoPlistPath, 'CFBundleIdentifier', 'com.emux.app.helper');
    fs.renameSync(path.join(frameworksFolder, helperBundleName), path.join(frameworksFolder, `${newHelperName}.app`));
  }
}

// Builds a Mac .icns from assets/icon.png (256px), so the app does not show the Electron icon.
function writeMacIcon(icnsPath) {
  const iconsetFolder = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'emux-icon-')) + '/emux.iconset';
  fs.mkdirSync(iconsetFolder);
  const sourceIconPath = path.join(projectRoot, 'assets', 'icon.png');
  const iconSizes = [
    ['icon_16x16.png', 16], ['icon_16x16@2x.png', 32],
    ['icon_32x32.png', 32], ['icon_32x32@2x.png', 64],
    ['icon_128x128.png', 128], ['icon_128x128@2x.png', 256],
    ['icon_256x256.png', 256],
  ];
  for (const [fileName, size] of iconSizes) {
    execFileSync('sips', ['-z', String(size), String(size), sourceIconPath, '--out', path.join(iconsetFolder, fileName)], { stdio: 'ignore' });
  }
  execFileSync('iconutil', ['-c', 'icns', iconsetFolder, '-o', icnsPath]);
  fs.rmSync(path.dirname(iconsetFolder), { recursive: true, force: true });
}

// Replaces /Applications/emux.app with the new build. If emux is running (for example when
// this runs in an emux pane), hand the install to a detached process that waits for emux to
// quit, installs, and opens the new version. It must be detached so quitting emux does not kill it.
function installMacApp(bundlePath) {
  const macInstaller = require('./install-mac-app');
  if (!macInstaller.isInstalledAppRunning()) {
    macInstaller.install(bundlePath);
    return macInstaller.installedPath;
  }
  const logPath = path.join(require('node:os').tmpdir(), 'emux-install.log');
  const logFile = fs.openSync(logPath, 'a');
  const waiter = require('node:child_process').spawn(process.execPath, [path.join(__dirname, 'install-mac-app.js'), bundlePath, '--wait'], {
    detached: true,
    stdio: ['ignore', logFile, logFile],
  });
  waiter.unref();
  return `${bundlePath}\nQuit emux now (Cmd+Q). The new version installs and opens by itself. Log: ${logPath}`;
}

// Sign with the self-signed "emux local" certificate when it is in the keychain. Its identity
// stays the same across rebuilds, so macOS keeps the permissions given to emux. A new local
// ("-") signature each build makes macOS treat every build as a new app.
const macSigningCertificateName = 'emux local';

function macSigningIdentity() {
  try {
    execFileSync('security', ['find-certificate', '-c', macSigningCertificateName], { stdio: 'ignore' });
    return macSigningCertificateName;
  } catch {
    console.warn(`No "${macSigningCertificateName}" certificate in the keychain, so this build gets a local signature and macOS will ask for permissions again.`);
    return '-';
  }
}

function packageForMac() {
  const outputFolder = path.join(projectRoot, 'dist', `emux-darwin-${process.arch}`);
  const bundlePath = path.join(outputFolder, 'emux.app');
  const resourcesFolder = path.join(bundlePath, 'Contents', 'Resources');
  fs.rmSync(outputFolder, { recursive: true, force: true });
  fs.mkdirSync(outputFolder, { recursive: true });
  execFileSync('ditto', [path.join(electronDistFolder, 'Electron.app'), bundlePath]);
  fs.rmSync(path.join(resourcesFolder, 'default_app.asar'), { force: true });
  copyAppInto(path.join(resourcesFolder, 'app'));
  renameMacBundle(path.join(bundlePath, 'Contents', 'Info.plist'));
  renameMacExecutables(bundlePath);
  writeMacIcon(path.join(resourcesFolder, 'electron.icns'));
  execFileSync('codesign', ['--force', '--deep', '--sign', macSigningIdentity(), bundlePath]);
  return installMacApp(bundlePath);
}

const packagersByPlatform = { win32: packageForWindows, darwin: packageForMac };
const packageForThisPlatform = packagersByPlatform[process.platform];
if (!packageForThisPlatform) throw new Error(`Packaging is not set up for ${process.platform}`);
try {
  console.log(`Packaged emux to ${packageForThisPlatform()}`);
} catch (packagingError) {
  console.error(packagingError.message);
  process.exitCode = 1;
}
