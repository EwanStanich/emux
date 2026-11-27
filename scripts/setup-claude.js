const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { claudeSettingsWithEmux } = require('./claudeSettings');

const repoPath = path.resolve(__dirname, '..');
const claudeFolder = process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');
const settingsPath = path.join(claudeFolder, 'settings.json');
const usageSnapshotMarker = 'emux-usage.json';

fs.mkdirSync(claudeFolder, { recursive: true });
const currentSettings = fs.existsSync(settingsPath) ? JSON.parse(fs.readFileSync(settingsPath, 'utf8')) : {};
if (fs.existsSync(settingsPath)) fs.copyFileSync(settingsPath, `${settingsPath}.before-emux`);
const updatedSettings = claudeSettingsWithEmux(currentSettings, repoPath);
fs.writeFileSync(`${settingsPath}.tmp`, `${JSON.stringify(updatedSettings, null, 2)}\n`);
fs.renameSync(`${settingsPath}.tmp`, settingsPath);
console.log(`Claude hooks now point at ${repoPath}`);

const statusLineCommand = updatedSettings.statusLine.command ?? '';
const statusLineScriptMatch = /"([^"]+\.(?:ps1|mjs|js|sh))"|(\S+\.(?:ps1|mjs|js|sh))/.exec(statusLineCommand);
const statusLineScriptPath = (statusLineScriptMatch?.[1] ?? statusLineScriptMatch?.[2])?.replace(/^~(?=[\\/])/, os.homedir());
const statusLineScript = statusLineScriptPath && fs.existsSync(statusLineScriptPath) ? fs.readFileSync(statusLineScriptPath, 'utf8') : '';
if (!statusLineScript.includes(usageSnapshotMarker)) {
  console.log(`STATUS LINE NEEDS USAGE SNAPSHOT: ${statusLineCommand}`);
}
