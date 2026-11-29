import { test } from 'node:test';
import assert from 'node:assert/strict';
import transcriptBackgroundTasks from '../src/transcriptBackgroundTasks.js';
const { BackgroundTaskReader } = transcriptBackgroundTasks;

const line = entry => `${JSON.stringify(entry)}\n`;
const movedToBackgroundLine = taskId => line({
  type: 'user',
  message: { content: [{ type: 'tool_result', tool_use_id: 't1', content: [{ type: 'text', text: `MCP tool "playwright/browser_evaluate" is still running after 120s. It was moved to the background as task ${taskId} and keeps running; you'll receive a notification with the result when it completes.` }] }] },
});
const notification = taskId => `<task-notification>\n<task-id>${taskId}</task-id>\n<status>completed</status>\n<summary>MCP task done.</summary>\n</task-notification>`;
const finishedLine = taskId => line({ type: 'queue-operation', operation: 'enqueue', content: notification(taskId) });
const finishedAttachmentLine = taskId => line({ type: 'attachment', attachment: { type: 'queued_command', prompt: notification(taskId) } });

test('McpToolMovedToBackgroundStartsTask', () => {
  const reader = new BackgroundTaskReader();
  assert.deepEqual(reader.read(movedToBackgroundLine('kv59es9x1')), { started: ['kv59es9x1'], ended: [] });
});

test('TaskNotificationEndsTaskOnce', () => {
  const reader = new BackgroundTaskReader();
  reader.read(movedToBackgroundLine('kv59es9x1'));
  assert.deepEqual(reader.read(finishedLine('kv59es9x1') + finishedAttachmentLine('kv59es9x1')), { started: [], ended: ['kv59es9x1'] });
});

test('NotificationForUnknownTaskEndsNothing', () => {
  const reader = new BackgroundTaskReader();
  assert.deepEqual(reader.read(finishedLine('other')), { started: [], ended: [] });
});

test('QuotedBackgroundTextInOtherOutputIsIgnored', () => {
  const reader = new BackgroundTaskReader();
  const quotedLine = line({ type: 'user', message: { content: [{ type: 'tool_result', content: 'grep output: It was moved to the background as task abc123' }] } });
  const assistantLine = line({ type: 'assistant', message: { content: [{ type: 'text', text: 'MCP tool "x" is still running after 120s. It was moved to the background as task abc123' }] } });
  assert.deepEqual(reader.read(quotedLine + assistantLine), { started: [], ended: [] });
});

test('LineSplitAcrossReadsIsStillFound', () => {
  const reader = new BackgroundTaskReader();
  const startLine = movedToBackgroundLine('split1');
  assert.deepEqual(reader.read(startLine.slice(0, 50)), { started: [], ended: [] });
  assert.deepEqual(reader.read(startLine.slice(50)), { started: ['split1'], ended: [] });
});

test('TaskStopEndsTask', () => {
  const reader = new BackgroundTaskReader();
  reader.read(movedToBackgroundLine('k0le3rxkh'));
  const stoppedLine = line({ type: 'user', message: { content: [{ type: 'tool_result', content: '{"message":"Successfully stopped task: k0le3rxkh (playwright/browser_run_code_unsafe)","task_id":"k0le3rxkh"}' }] } });
  assert.deepEqual(reader.read(stoppedLine), { started: [], ended: ['k0le3rxkh'] });
});
