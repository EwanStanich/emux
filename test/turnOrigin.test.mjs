import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isReplyToHuman } from '../bin/turnOrigin.mjs';

const humanPrompt = JSON.stringify({ type: 'user', turnOrigin: 'human', message: { content: 'please fix it' } });
const subagentWake = JSON.stringify({ type: 'user', turnOrigin: 'task_notification', message: { content: '<task-notification>' } });
const toolResult = JSON.stringify({ type: 'user', message: { content: [{ type: 'tool_result' }] } });
const assistantReply = JSON.stringify({ type: 'assistant', message: { content: 'done' } });

test('a reply to something the user typed counts as a reply to a human', () => {
  assert.equal(isReplyToHuman([humanPrompt, toolResult, assistantReply].join('\n')), true);
});

test('a reply started by a subagent finishing does not count', () => {
  assert.equal(isReplyToHuman([humanPrompt, assistantReply, subagentWake, assistantReply].join('\n')), false);
});

test('when the start of the reply cannot be found, it counts as a reply to a human', () => {
  assert.equal(isReplyToHuman([toolResult, assistantReply, 'not json at all'].join('\n')), true);
});
