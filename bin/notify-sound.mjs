import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { isReplyToHuman, readTranscriptTail } from './turnOrigin.mjs';

const soundLogPath = path.join(os.homedir(), '.claude', 'notify-sound.log');
const windowsSoundPath = 'C:\\Windows\\Media\\tada.wav';
const macSoundPath = '/System/Library/Sounds/Glass.aiff';
const soundCommandsByPlatform = {
  win32: ['powershell', ['-NoProfile', '-Command', `(New-Object System.Media.SoundPlayer '${windowsSoundPath}').PlaySync()`]],
  darwin: ['afplay', [macSoundPath]],
};

async function readStdin() {
  if (process.stdin.isTTY) return '';
  let rawInput = '';
  for await (const chunk of process.stdin) rawInput += chunk;
  return rawInput.trim();
}

function logSoundEvent(entry) {
  fs.appendFileSync(soundLogPath, `${new Date().toISOString()} ${entry}\n`);
}

function isStopAfterSubagentWake(hookEventName, hookInput) {
  if (hookEventName !== 'Stop' || !hookInput.transcript_path || !fs.existsSync(hookInput.transcript_path)) return false;
  return !isReplyToHuman(readTranscriptTail(hookInput.transcript_path));
}

const hookEventName = process.argv[2] ?? 'unknown';
const rawInput = await readStdin();
const hookInput = rawInput ? JSON.parse(rawInput) : {};

if (isStopAfterSubagentWake(hookEventName, hookInput)) {
  logSoundEvent(`${hookEventName} skipped (reply to a subagent)`);
} else {
  logSoundEvent(hookEventName);
  const soundCommand = soundCommandsByPlatform[process.platform];
  if (soundCommand) spawnSync(...soundCommand);
}
