import { test } from 'node:test';
import assert from 'node:assert/strict';
import { panesWithClaudeChats } from '../src/renderer/claudeResume.mjs';
import { createPane, splitPane } from '../src/renderer/layout.mjs';

test('every pane with a saved Claude chat is found, across all tabs', () => {
  const firstTab = { id: 'tab-1', root: splitPane({ ...createPane('a', ''), claudeSessionId: 'chat-a' }, 'a', 'row', createPane('b', '')) };
  const secondTab = { id: 'tab-2', root: { ...createPane('c', ''), claudeSessionId: 'chat-c' } };
  assert.deepEqual(panesWithClaudeChats([firstTab, secondTab]).map(({ workspace, pane }) => [workspace.id, pane.id]), [['tab-1', 'a'], ['tab-2', 'c']]);
});

test('no panes are found when nothing has a saved chat', () => {
  assert.deepEqual(panesWithClaudeChats([{ id: 'tab-1', root: createPane('a', '') }]), []);
});
