import fs from 'node:fs';

const transcriptTailBytes = 512 * 1024;

export function isReplyToHuman(transcriptText) {
  const lines = transcriptText.split('\n');
  for (let index = lines.length - 1; index >= 0; index--) {
    if (!lines[index].includes('"turnOrigin"')) continue;
    try {
      return JSON.parse(lines[index]).turnOrigin === 'human';
    } catch {
      continue;
    }
  }
  return true;
}

export function readTranscriptTail(transcriptPath) {
  const fileHandle = fs.openSync(transcriptPath, 'r');
  try {
    const fileSizeBytes = fs.fstatSync(fileHandle).size;
    const bytesToRead = Math.min(fileSizeBytes, transcriptTailBytes);
    const buffer = Buffer.alloc(bytesToRead);
    fs.readSync(fileHandle, buffer, 0, bytesToRead, fileSizeBytes - bytesToRead);
    return buffer.toString('utf8');
  } finally {
    fs.closeSync(fileHandle);
  }
}
