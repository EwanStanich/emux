import { test } from 'node:test';
import assert from 'node:assert/strict';
import { noticeKindFor } from '../bin/noticeKind.mjs';

test('StopAfterHumanPromptIsFinished', () => {
  assert.equal(noticeKindFor('Stop', true), 'finished');
});

test('StopAfterSubagentWakeStillClearsWorkingWithoutAlert', () => {
  assert.equal(noticeKindFor('Stop', false), 'idle');
});

test('UserPromptSubmitIsWorking', () => {
  assert.equal(noticeKindFor('UserPromptSubmit', true), 'working');
});

test('UnknownHookEventNeedsInput', () => {
  assert.equal(noticeKindFor('PermissionRequest', true), 'input');
});

test('SubagentHooksMapToSubagentKinds', () => {
  assert.equal(noticeKindFor('SubagentStart', true), 'subagentStart');
  assert.equal(noticeKindFor('SubagentStop', true), 'subagentStop');
});
