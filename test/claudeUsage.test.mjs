import { test } from 'node:test';
import assert from 'node:assert/strict';
import { usageLine } from '../src/renderer/claudeUsage.mjs';

const nowMs = Date.UTC(2026, 10, 26, 12, 0, 0);
const secondsFromNow = seconds => Math.floor(nowMs / 1000) + seconds;

test('a window shows its rounded percentage and the time left in hours and minutes', () => {
  assert.deepEqual(usageLine({ used_percentage: 23.4, resets_at: secondsFromNow(3 * 3600 + 12 * 60) }, nowMs), { percentText: '23%', remainingText: '3h 12m', usedPercentage: 23.4 });
});

test('a window more than a day away shows days and hours', () => {
  assert.equal(usageLine({ used_percentage: 41, resets_at: secondsFromNow(4 * 86400 + 2 * 3600) }, nowMs).remainingText, '4d 2h');
});

test('a window under a minute away or already past says so', () => {
  assert.equal(usageLine({ used_percentage: 99, resets_at: secondsFromNow(30) }, nowMs).remainingText, '<1m');
  assert.equal(usageLine({ used_percentage: 99, resets_at: secondsFromNow(-5) }, nowMs).remainingText, 'resetting');
});

test('a missing window shows dashes', () => {
  assert.deepEqual(usageLine(undefined, nowMs), { percentText: '--', remainingText: '', usedPercentage: 0 });
});
