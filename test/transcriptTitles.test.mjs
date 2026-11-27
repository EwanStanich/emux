import { test } from 'node:test';
import assert from 'node:assert/strict';
import transcriptTitles from '../src/transcriptTitles.js';
const { TranscriptTitleReader } = transcriptTitles;

const titleLine = customTitle => `${JSON.stringify({ type: 'custom-title', customTitle, sessionId: 's1' })}\n`;
const messageLine = `${JSON.stringify({ type: 'user', message: { content: 'custom-title is just text here' } })}\n`;

test('RenameAppendedToTranscriptGivesNewTitle', () => {
  const reader = new TranscriptTitleReader('');
  assert.equal(reader.read(messageLine + titleLine('api fix')), 'api fix');
});

test('TitleSplitAcrossTwoReadsIsStillFound', () => {
  const reader = new TranscriptTitleReader('');
  const line = titleLine('split name');
  assert.equal(reader.read(line.slice(0, 20)), null);
  assert.equal(reader.read(line.slice(20)), 'split name');
});

test('TitleAlreadyInTranscriptIsNotReportedAgain', () => {
  const reader = new TranscriptTitleReader(titleLine('10'));
  assert.equal(reader.read(titleLine('10')), null);
});

test('ResumedChatKnowsItsSavedTitle', () => {
  assert.equal(new TranscriptTitleReader(messageLine + titleLine('10') + messageLine).savedTitle, '10');
  assert.equal(new TranscriptTitleReader(messageLine).savedTitle, null);
});

test('ChangedTitleAfterResumeIsReported', () => {
  const reader = new TranscriptTitleReader(titleLine('10'));
  assert.equal(reader.read(titleLine('11')), '11');
});

test('LinesWithoutRenameGiveNoTitle', () => {
  const reader = new TranscriptTitleReader('');
  assert.equal(reader.read(messageLine), null);
});
