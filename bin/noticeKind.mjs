const noticeKindsByHookEvent = { Stop: 'finished', Notification: 'input', SessionStart: 'session', SessionEnd: 'sessionEnd', UserPromptSubmit: 'working', SubagentStart: 'subagentStart', SubagentStop: 'subagentStop' };

export function noticeKindFor(hookEventName, isReplyToHuman) {
  const kind = noticeKindsByHookEvent[hookEventName] ?? 'input';
  if (kind === 'finished' && !isReplyToHuman) return 'idle';
  return kind;
}
