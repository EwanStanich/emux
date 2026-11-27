import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { PaneOutputBatcher } from '../src/paneOutputBatcher.js';

const flushDelayMs = 5;

test('output arriving close together is sent as one message per pane', () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  const sentMessages = [];
  const batcher = new PaneOutputBatcher((paneId, output) => sentMessages.push([paneId, output]), flushDelayMs);
  batcher.add('a', 'he');
  batcher.add('b', 'x');
  batcher.add('a', 'llo');
  assert.deepEqual(sentMessages, []);
  mock.timers.tick(flushDelayMs);
  assert.deepEqual(sentMessages, [['a', 'hello'], ['b', 'x']]);
  mock.timers.reset();
});

test('flushing one pane sends its waiting output straight away and leaves others waiting', () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  const sentMessages = [];
  const batcher = new PaneOutputBatcher((paneId, output) => sentMessages.push([paneId, output]), flushDelayMs);
  batcher.add('a', 'bye');
  batcher.add('b', 'still running');
  batcher.flushPane('a');
  assert.deepEqual(sentMessages, [['a', 'bye']]);
  mock.timers.tick(flushDelayMs);
  assert.deepEqual(sentMessages, [['a', 'bye'], ['b', 'still running']]);
  mock.timers.reset();
});
