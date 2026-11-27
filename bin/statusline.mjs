import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const usageSnapshotPath = path.join(os.homedir(), '.claude', 'emux-usage.json');

let rawInput = '';
for await (const chunk of process.stdin) rawInput += chunk;
const statusInput = JSON.parse(rawInput);

if (statusInput.rate_limits) {
  fs.writeFileSync(`${usageSnapshotPath}.tmp`, JSON.stringify(statusInput.rate_limits));
  fs.renameSync(`${usageSnapshotPath}.tmp`, usageSnapshotPath);
}

const folderName = path.basename(statusInput.workspace?.current_dir ?? '');
console.log(`${statusInput.model?.display_name ?? 'Claude'} | ${folderName}`);
