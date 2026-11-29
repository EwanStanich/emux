const fs = require('node:fs');
const { StringDecoder } = require('node:string_decoder');
const { BackgroundTaskReader } = require('./transcriptBackgroundTasks');

const customTitleMarker = '"custom-title"';
const transcriptPollIntervalMs = 1000;
const existingTranscriptTailBytes = 512 * 1024;
// Claude writes these while a reply runs: its own messages and tool results (such as an answered question).
const replyActivityPattern = /"type":"(assistant|tool_result)"/;

function customTitleFromLine(line) {
  if (!line.includes(customTitleMarker)) return null;
  const entry = JSON.parse(line);
  return entry.type === 'custom-title' && entry.customTitle ? entry.customTitle : null;
}

class TranscriptTitleReader {
  #unfinishedLine = '';
  #lastTitle = null;

  constructor(existingTranscriptText) {
    for (const line of existingTranscriptText.split('\n')) {
      if (!line.includes(customTitleMarker)) continue;
      try {
        this.#lastTitle = customTitleFromLine(line) ?? this.#lastTitle;
      } catch {
        continue;
      }
    }
  }

  get savedTitle() {
    return this.#lastTitle;
  }

  read(appendedText) {
    const lines = (this.#unfinishedLine + appendedText).split('\n');
    this.#unfinishedLine = lines.pop();
    let newTitle = null;
    for (const line of lines) {
      const title = customTitleFromLine(line);
      if (!title || title === this.#lastTitle) continue;
      this.#lastTitle = title;
      newTitle = title;
    }
    return newTitle;
  }
}

function readBytes(filePath, startByte, endByte) {
  const fileHandle = fs.openSync(filePath, 'r');
  try {
    const buffer = Buffer.alloc(endByte - startByte);
    fs.readSync(fileHandle, buffer, 0, buffer.length, startByte);
    return buffer;
  } finally {
    fs.closeSync(fileHandle);
  }
}

// onReplyActivity() is called when Claude writes a message or tool result.
// onBackgroundTasks({ started, ended }) gets MCP tasks moved to the background after watching began.
// Tasks already in the transcript are skipped: they may belong to an earlier, ended Claude process.
function watchTranscriptTitles(transcriptPath, onNewTitle, onBackgroundTasks = () => {}, onReplyActivity = () => {}) {
  const backgroundTaskReader = new BackgroundTaskReader();
  const existingSizeBytes = fs.existsSync(transcriptPath) ? fs.statSync(transcriptPath).size : 0;
  const tailStartByte = Math.max(0, existingSizeBytes - existingTranscriptTailBytes);
  const reader = new TranscriptTitleReader(existingSizeBytes ? readBytes(transcriptPath, tailStartByte, existingSizeBytes).toString('utf8') : '');
  const decoder = new StringDecoder('utf8');
  let readOffsetBytes = existingSizeBytes;
  const readAppendedTitles = current => {
    if (current.size <= readOffsetBytes) return;
    const appendedText = decoder.write(readBytes(transcriptPath, readOffsetBytes, current.size));
    readOffsetBytes = current.size;
    const newTitle = reader.read(appendedText);
    if (newTitle) onNewTitle(newTitle);
    const taskChanges = backgroundTaskReader.read(appendedText);
    if (taskChanges.started.length || taskChanges.ended.length) onBackgroundTasks(taskChanges);
    if (replyActivityPattern.test(appendedText)) onReplyActivity();
  };
  if (reader.savedTitle) onNewTitle(reader.savedTitle);
  fs.watchFile(transcriptPath, { interval: transcriptPollIntervalMs }, readAppendedTitles);
  return () => fs.unwatchFile(transcriptPath, readAppendedTitles);
}

module.exports = { TranscriptTitleReader, watchTranscriptTitles };
