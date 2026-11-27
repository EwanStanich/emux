import { isReplyToHuman, readTranscriptTail } from './turnOrigin.mjs';
import { noticeKindFor } from './noticeKind.mjs';

const notifyPort = process.env.EMUX_PORT;
const paneId = process.env.EMUX_PANE_ID;
const notifyToken = process.env.EMUX_TOKEN;

const defaultMessagesByKind = { finished: 'Finished', input: 'Needs your input', session: '', sessionEnd: '', working: '', idle: 'Finished', subagentStart: '', subagentStop: '' };

async function readStdin() {
  if (process.stdin.isTTY) return '';
  let rawInput = '';
  for await (const chunk of process.stdin) rawInput += chunk;
  return rawInput.trim();
}

async function sendNotice() {
  const hookEventName = process.argv[2] ?? 'Notification';
  const rawInput = await readStdin();
  const hookInput = rawInput ? JSON.parse(rawInput) : {};
  const isStopAfterHuman = hookEventName !== 'Stop' || !hookInput.transcript_path || isReplyToHuman(readTranscriptTail(hookInput.transcript_path));
  const kind = noticeKindFor(hookEventName, isStopAfterHuman);
  const message = hookInput.message ?? defaultMessagesByKind[kind];
  await fetch(`http://127.0.0.1:${notifyPort}/notify`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-emux-token': notifyToken },
    body: JSON.stringify({ paneId, title: 'Claude Code', message, kind, sessionId: hookInput.session_id, reason: hookInput.reason, agentId: hookInput.agent_id, transcriptPath: hookInput.transcript_path, source: hookInput.source }),
    signal: AbortSignal.timeout(2000),
  });
}

if (notifyPort && paneId) await sendNotice();
