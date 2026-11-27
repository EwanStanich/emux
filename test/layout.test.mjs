import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPane, splitPane, removePane, listPanes, copyWithFreshPaneIds, panePlacement, restorePane, stepThroughPanes } from '../src/renderer/layout.mjs';

test('splitting a pane places the new pane beside it in the given direction', () => {
  const root = createPane('a', 'C:\\');
  const splitRoot = splitPane(root, 'a', 'row', createPane('b', 'C:\\'));
  assert.equal(splitRoot.type, 'split');
  assert.equal(splitRoot.direction, 'row');
  assert.deepEqual(listPanes(splitRoot).map(pane => pane.id), ['a', 'b']);
});

test('splitting a nested pane leaves its siblings in place', () => {
  let root = splitPane(createPane('a', ''), 'a', 'row', createPane('b', ''));
  root = splitPane(root, 'b', 'column', createPane('c', ''));
  assert.deepEqual(listPanes(root).map(pane => pane.id), ['a', 'b', 'c']);
  assert.equal(root.children[1].direction, 'column');
});

test('removing one pane of a split collapses the split to the survivor', () => {
  const root = splitPane(createPane('a', ''), 'a', 'row', createPane('b', ''));
  assert.deepEqual(removePane(root, 'a'), createPane('b', ''));
});

test('copying a layout with fresh pane ids keeps each pane\'s saved details', () => {
  const original = splitPane({ ...createPane('a', 'C:\\one'), claudeSessionId: 'chat-1', name: 'agent' }, 'a', 'row', createPane('b', 'C:\\two'));
  let nextId = 0;
  const { root, freshIdsByOriginalId } = copyWithFreshPaneIds(original, () => `fresh-${nextId++}`);
  assert.deepEqual(listPanes(root).map(pane => pane.id), ['fresh-0', 'fresh-1']);
  assert.equal(listPanes(root)[0].claudeSessionId, 'chat-1');
  assert.equal(listPanes(root)[0].name, 'agent');
  assert.equal(freshIdsByOriginalId.get('b'), 'fresh-1');
  assert.equal(listPanes(original)[0].id, 'a');
});

test('a pane can be split in front of its target', () => {
  const root = splitPane(createPane('a', ''), 'a', 'row', createPane('b', ''), 'before');
  assert.deepEqual(listPanes(root).map(pane => pane.id), ['b', 'a']);
});

test('a pane remembers the neighbours it sat beside and on which side', () => {
  let root = splitPane(createPane('a', ''), 'a', 'row', createPane('b', ''));
  root = splitPane(root, 'b', 'column', createPane('c', ''));
  assert.deepEqual(panePlacement(root, 'c'), { neighbourPaneIds: ['b'], direction: 'column', isBeforeNeighbours: false });
  assert.deepEqual(panePlacement(root, 'a'), { neighbourPaneIds: ['b', 'c'], direction: 'row', isBeforeNeighbours: true });
});

test('putting a closed pane back restores the exact layout', () => {
  let root = splitPane(createPane('a', ''), 'a', 'row', createPane('b', ''));
  root = splitPane(root, 'b', 'column', createPane('c', ''));
  for (const closedPaneId of ['a', 'b', 'c']) {
    const placement = panePlacement(root, closedPaneId);
    const restoredRoot = restorePane(removePane(root, closedPaneId), placement, createPane(closedPaneId, ''));
    assert.deepEqual(restoredRoot, root);
  }
});

test('a closed pane cannot go back once its neighbours are gone', () => {
  const root = splitPane(createPane('a', ''), 'a', 'row', createPane('b', ''));
  const placement = panePlacement(root, 'b');
  assert.equal(restorePane(createPane('z', ''), placement, createPane('b', '')), null);
});

test('stepping forward from the last pane of a tab moves to the next tab, and wraps at the end', () => {
  const panesInSidebarOrder = ['tab1-a', 'tab1-b', 'tab2-a', 'tab3-a'];
  assert.equal(stepThroughPanes(panesInSidebarOrder, 'tab1-b', 1), 'tab2-a');
  assert.equal(stepThroughPanes(panesInSidebarOrder, 'tab3-a', 1), 'tab1-a');
});

test('stepping back from the first pane of a tab moves to the previous tab, and wraps at the start', () => {
  const panesInSidebarOrder = ['tab1-a', 'tab1-b', 'tab2-a', 'tab3-a'];
  assert.equal(stepThroughPanes(panesInSidebarOrder, 'tab2-a', -1), 'tab1-b');
  assert.equal(stepThroughPanes(panesInSidebarOrder, 'tab1-a', -1), 'tab3-a');
});

test('removing the last pane leaves no layout', () => {
  assert.equal(removePane(createPane('a', ''), 'a'), null);
});
