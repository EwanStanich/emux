import { test } from 'node:test';
import assert from 'node:assert/strict';
import { moveTab } from '../src/renderer/tabOrder.mjs';

test('TabDraggedDownLandsAtDropSlot', () => {
  const tabs = ['a', 'b', 'c', 'd'];
  moveTab(tabs, 0, 2);
  assert.deepEqual(tabs, ['b', 'c', 'a', 'd']);
});

test('TabDraggedUpLandsAtDropSlot', () => {
  const tabs = ['a', 'b', 'c', 'd'];
  moveTab(tabs, 3, 1);
  assert.deepEqual(tabs, ['a', 'd', 'b', 'c']);
});

test('TabDroppedInItsOwnSlotStaysPut', () => {
  const tabs = ['a', 'b', 'c'];
  moveTab(tabs, 1, 1);
  assert.deepEqual(tabs, ['a', 'b', 'c']);
});
