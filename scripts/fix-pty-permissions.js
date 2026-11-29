// node-pty ships its macOS spawn-helper without the execute bit, so every
// terminal fails with "posix_spawnp failed". Restore the bit after install.
const fs = require('fs');
const path = require('path');

if (process.platform !== 'win32') {
  const prebuildsFolder = path.join(__dirname, '..', 'node_modules', 'node-pty', 'prebuilds');
  const folders = fs.existsSync(prebuildsFolder) ? fs.readdirSync(prebuildsFolder) : [];
  for (const folder of folders) {
    const helperPath = path.join(prebuildsFolder, folder, 'spawn-helper');
    if (fs.existsSync(helperPath)) fs.chmodSync(helperPath, 0o755);
  }
}
