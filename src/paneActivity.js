const replyEndingKinds = new Set(['finished', 'idle', 'input', 'sessionEnd']);

class PaneActivity {
  constructor() {
    this.replyInProgressPaneIds = new Set();
    this.runningSubagentIdsByPaneId = new Map();
  }

  runningSubagentIds(paneId) {
    if (!this.runningSubagentIdsByPaneId.has(paneId)) this.runningSubagentIdsByPaneId.set(paneId, new Set());
    return this.runningSubagentIdsByPaneId.get(paneId);
  }

  record(notice) {
    const { paneId, kind, agentId } = notice;
    if (kind === 'working') this.replyInProgressPaneIds.add(paneId);
    if (replyEndingKinds.has(kind)) this.replyInProgressPaneIds.delete(paneId);
    if (kind === 'sessionEnd') this.runningSubagentIdsByPaneId.delete(paneId);
    if (kind === 'subagentStart') this.runningSubagentIds(paneId).add(agentId);
    if (kind === 'subagentStop') this.runningSubagentIds(paneId).delete(agentId);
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
