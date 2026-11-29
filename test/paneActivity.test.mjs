import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PaneActivity, attentionKindFor } from '../src/paneActivity.js';

test('PaneKeepsWorkingWhileSubagentRunsAfterReplyEnds', () => {
  const activity = new PaneActivity();
  activity.record({ paneId: 'p1', kind: 'working' });
  activity.record({ paneId: 'p1', kind: 'subagentStart', agentId: 'a1' });
  assert.equal(activity.record({ paneId: 'p1', kind: 'finished' }), true);
});

test('PaneStopsWorkingWhenLastSubagentStops', () => {
  const activity = new PaneActivity();
  activity.record({ paneId: 'p1', kind: 'subagentStart', agentId: 'a1' });
  activity.record({ paneId: 'p1', kind: 'subagentStart', agentId: 'a2' });
  assert.equal(activity.record({ paneId: 'p1', kind: 'subagentStop', agentId: 'a1' }), true);
  assert.equal(activity.record({ paneId: 'p1', kind: 'subagentStop', agentId: 'a2' }), false);
});

test('SessionEndClearsRunningSubagents', () => {
  const activity = new PaneActivity();
  activity.record({ paneId: 'p1', kind: 'subagentStart', agentId: 'a1' });
  assert.equal(activity.record({ paneId: 'p1', kind: 'sessionEnd' }), false);
});

test('SubagentsInOnePaneDoNotKeepAnotherPaneWorking', () => {
  const activity = new PaneActivity();
  activity.record({ paneId: 'p1', kind: 'subagentStart', agentId: 'a1' });
  assert.equal(activity.record({ paneId: 'p2', kind: 'finished' }), false);
});

test('ReplyAfterLastSubagentFinishesRaisesFinishedAlert', () => {
  assert.equal(attentionKindFor({ kind: 'idle' }, false), 'finished');
});

test('ReplyWhileOtherSubagentsStillRunRaisesNoAlert', () => {
  assert.equal(attentionKindFor({ kind: 'idle' }, true), null);
});

test('HumanTurnAlertsKeepTheirKind', () => {
  assert.equal(attentionKindFor({ kind: 'finished' }, false), 'finished');
  assert.equal(attentionKindFor({ kind: 'input' }, true), 'input');
  assert.equal(attentionKindFor({ kind: 'subagentStop' }, false), null);
});

test('ReplyThatLeavesSubagentsRunningRaisesNoAlert', () => {
  const activity = new PaneActivity();
  activity.record({ paneId: 'p1', kind: 'working' });
  activity.record({ paneId: 'p1', kind: 'subagentStart', agentId: 'a1' });
  const isPaneStillWorking = activity.record({ paneId: 'p1', kind: 'finished' });
  assert.equal(attentionKindFor({ kind: 'finished' }, isPaneStillWorking), null);
});

test('PaneKeepsWorkingWhileBackgroundTaskRunsAfterReplyEnds', () => {
  const activity = new PaneActivity();
  activity.record({ paneId: 'p1', kind: 'working' });
  activity.record({ paneId: 'p1', kind: 'backgroundTaskStart', taskId: 'k1' });
  const finishedNotice = { paneId: 'p1', kind: 'finished' };
  const isStillWorking = activity.record(finishedNotice);
  assert.equal(isStillWorking, true);
  assert.equal(attentionKindFor(finishedNotice, isStillWorking), null);
  assert.equal(activity.record({ paneId: 'p1', kind: 'backgroundTaskEnd', taskId: 'k1' }), false);
});

test('FollowingAnotherTranscriptClearsBackgroundTasksButNotSubagents', () => {
  const activity = new PaneActivity();
  activity.record({ paneId: 'p1', kind: 'backgroundTaskStart', taskId: 'k1' });
  activity.clearBackgroundTasks('p1');
  assert.equal(activity.record({ paneId: 'p1', kind: 'finished' }), false);
  activity.record({ paneId: 'p1', kind: 'subagentStart', agentId: 'a1' });
  activity.clearBackgroundTasks('p1');
  assert.equal(activity.record({ paneId: 'p1', kind: 'finished' }), true);
});

test('ReplyPausedForInputResumesOnTranscriptActivity', () => {
  const activity = new PaneActivity();
  activity.record({ paneId: 'p', kind: 'working' });
  assert.equal(activity.record({ paneId: 'p', kind: 'input' }), false);
  assert.equal(activity.resumeReply('p'), true);
  assert.equal(activity.record({ paneId: 'p', kind: 'subagentStart', agentId: 'x' }), true);
});

test('FinishedReplyDoesNotResumeOnTranscriptActivity', () => {
  const activity = new PaneActivity();
  activity.record({ paneId: 'p', kind: 'working' });
  activity.record({ paneId: 'p', kind: 'input' });
  activity.record({ paneId: 'p', kind: 'finished' });
  assert.equal(activity.resumeReply('p'), false);
  activity.record({ paneId: 'q', kind: 'input' });
  assert.equal(activity.resumeReply('q'), false);
});
