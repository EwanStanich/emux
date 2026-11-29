// Finds MCP tool calls that Claude Code moved to the background (after 120s) and their
// completion notifications or TaskStop results, so a pane keeps pulsing while such a task runs after the reply ends.
const backgroundMarker = 'moved to the background as task';
const notificationMarker = '<task-notification>';
const stoppedMarker = 'Successfully stopped task';
const movedToBackgroundPattern = /^MCP tool "[^"]+" is still running after \d+s\. It was moved to the background as task (\w+)/;
const stoppedTaskIdPattern = /^\{"message":"Successfully stopped task: (\w+)/;
const notificationTaskIdPattern = /^<task-notification>\s*<task-id>(\w+)<\/task-id>/;

function toolResultTexts(entry) {
  const content = entry.type === 'user' ? entry.message?.content : null;
  if (!Array.isArray(content)) return [];
  return content
    .filter(block => block.type === 'tool_result')
    .flatMap(block => (Array.isArray(block.content) ? block.content.map(part => part.text) : [block.content]))
    .filter(text => typeof text === 'string');
}

function notificationText(entry) {
  if (entry.type === 'queue-operation') return entry.content;
  if (entry.type === 'attachment' && entry.attachment?.type === 'queued_command') return entry.attachment.prompt;
  return null;
}

class BackgroundTaskReader {
  #unfinishedLine = '';
  #runningTaskIds = new Set();

  read(appendedText) {
    const lines = (this.#unfinishedLine + appendedText).split('\n');
    this.#unfinishedLine = lines.pop();
    const changes = { started: [], ended: [] };
    for (const line of lines) {
      if (!line.includes(backgroundMarker) && !line.includes(notificationMarker) && !line.includes(stoppedMarker)) continue;
      let entry;
      try {
        entry = JSON.parse(line);
      } catch {
        continue;
      }
      for (const text of toolResultTexts(entry)) {
        const stoppedTaskId = stoppedTaskIdPattern.exec(text)?.[1];
        if (stoppedTaskId && this.#runningTaskIds.delete(stoppedTaskId)) changes.ended.push(stoppedTaskId);
        const taskId = movedToBackgroundPattern.exec(text)?.[1];
        if (!taskId || this.#runningTaskIds.has(taskId)) continue;
        this.#runningTaskIds.add(taskId);
        changes.started.push(taskId);
      }
      const finishedTaskId = notificationTaskIdPattern.exec(notificationText(entry) ?? '')?.[1];
      if (finishedTaskId && this.#runningTaskIds.delete(finishedTaskId)) changes.ended.push(finishedTaskId);
    }
    return changes;
  }
}

module.exports = { BackgroundTaskReader };
