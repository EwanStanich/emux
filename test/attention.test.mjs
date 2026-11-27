import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextPaneNeedingAttention } from '../src/renderer/attention.mjs';

const pane = (paneId, attentionKind = null) => ({ paneId, attentionKind });

test('a pane needing input is chosen before a finished one', () => {
  const panes = [pane('a'), pane('b', 'finished'), pane('c', 'input')];
  assert.equal(nextPaneNeedingAttention(panes, 'a'), 'c');
});

test('the search starts after the current pane and wraps around', () => {
  const panes = [pane('a', 'finished'), pane('b'), pane('c', 'finished')];
  assert.equal(nextPaneNeedingAttention(panes, 'c'), 'a');
  assert.equal(nextPaneNeedingAttention(panes, 'a'), 'c');
});

test('no pane is chosen when nothing needs attention', () => {
  assert.equal(nextPaneNeedingAttention([pane('a'), pane('b')], 'a'), null);
});
