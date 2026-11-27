const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const projectRoot = path.resolve(__dirname, '..');
const electronDistFolder = path.join(projectRoot, 'node_modules', 'electron', 'dist');
const appEntries = ['package.json', 'src', 'bin', 'assets'];
const runtimePackages = ['node-pty', '@xterm/xterm', '@xterm/addon-fit', '@xterm/addon-webgl'];

function copyAppInto(appFolder) {
  for (const entry of appEntries) {
    fs.cpSync(path.join(projectRoot, entry), path.join(appFolder, entry), { recursive: true });
  }
  for (const packageName of runtimePackages) {
    fs.cpSync(path.join(projectRoot, 'node_modules', packageName), path.join(appFolder, 'node_modules', packageName), { recursive: true });
  }
}

function packageForWindows() {
  const outputFolder = path.join(projectRoot, 'dist', 'emux-win32-x64');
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
  return outputFolder;
}

function renameMacBundle(infoPlistPath) {
  const infoPlist = fs.readFileSync(infoPlistPath, 'utf8')
    .replace(/(<key>CFBundle(?:Display)?Name<\/key>\s*<string>)Electron(<\/string>)/g, '$1emux$2')
    .replace(/(<key>CFBundleIdentifier<\/key>\s*<string>)[^<]+(<\/string>)/, '$1com.emux.app$2');
  fs.writeFileSync(infoPlistPath, infoPlist);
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
  execFileSync('codesign', ['--force', '--deep', '--sign', '-', bundlePath]);
  return bundlePath;
}

const packagersByPlatform = { win32: packageForWindows, darwin: packageForMac };
const packageForThisPlatform = packagersByPlatform[process.platform];
if (!packageForThisPlatform) throw new Error(`Packaging is not set up for ${process.platform}`);
console.log(`Packaged emux to ${packageForThisPlatform()}`);
