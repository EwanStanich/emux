const replyEndingKinds = new Set(['finished', 'idle', 'input', 'sessionEnd']);

class PaneActivity {
  constructor() {
    this.replyInProgressPaneIds = new Set();
    // Replies stopped by a question or permission prompt. The answer fires no hook, so the
    // transcript watcher calls resumeReply when the chat writes to its transcript again.
    this.replyPausedForInputPaneIds = new Set();
    this.runningSubagentIdsByPaneId = new Map();
  }

  runningSubagentIds(paneId) {
    if (!this.runningSubagentIdsByPaneId.has(paneId)) this.runningSubagentIdsByPaneId.set(paneId, new Set());
    return this.runningSubagentIdsByPaneId.get(paneId);
  }

  // Called when a pane starts following another transcript, so tasks from the old chat cannot keep it pulsing.
  clearBackgroundTasks(paneId) {
    const runningIds = this.runningSubagentIds(paneId);
    for (const id of runningIds) if (id.startsWith('task:')) runningIds.delete(id);
  }

  // Returns true when the pane starts pulsing again.
  resumeReply(paneId) {
    if (!this.replyPausedForInputPaneIds.delete(paneId)) return false;
    this.replyInProgressPaneIds.add(paneId);
    return true;
  }

  record(notice) {
    const { paneId, kind, agentId } = notice;
    if (kind === 'input' && this.replyInProgressPaneIds.has(paneId)) this.replyPausedForInputPaneIds.add(paneId);
    else if (kind === 'working' || replyEndingKinds.has(kind)) this.replyPausedForInputPaneIds.delete(paneId);
    if (kind === 'working') this.replyInProgressPaneIds.add(paneId);
    if (replyEndingKinds.has(kind)) this.replyInProgressPaneIds.delete(paneId);
    if (kind === 'sessionEnd') this.runningSubagentIdsByPaneId.delete(paneId);
    if (kind === 'subagentStart') this.runningSubagentIds(paneId).add(agentId);
    if (kind === 'subagentStop') this.runningSubagentIds(paneId).delete(agentId);
    // MCP tool calls Claude moved to the background count like subagents: the pane is still busy.
    if (kind === 'backgroundTaskStart') this.runningSubagentIds(paneId).add(`task:${notice.taskId}`);
    if (kind === 'backgroundTaskEnd') this.runningSubagentIds(paneId).delete(`task:${notice.taskId}`);
    return this.replyInProgressPaneIds.has(paneId) || this.runningSubagentIds(paneId).size > 0;
  }
}

const replyFinishedKinds = new Set(['finished', 'idle']);

function attentionKindFor(notice, isPaneStillWorking) {
  if (notice.kind === 'input') return 'input';
  if (replyFinishedKinds.has(notice.kind) && !isPaneStillWorking) return 'finished';
  return null;
}

module.exports = { PaneActivity, attentionKindFor };
