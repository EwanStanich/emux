import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isDeliberateClaudeExit } from '../src/claudeSessionEnd.js';

test('exiting Claude from its prompt or logging out counts as finishing the chat', () => {
  assert.equal(isDeliberateClaudeExit('prompt_input_exit'), true);
  assert.equal(isDeliberateClaudeExit('logout'), true);
});

test('Claude being stopped for any other reason keeps the chat resumable', () => {
  assert.equal(isDeliberateClaudeExit('other'), false);
  assert.equal(isDeliberateClaudeExit(undefined), false);
});
