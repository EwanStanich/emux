import { listPanes } from './layout.mjs';

export function panesWithClaudeChats(workspaces) {
  return workspaces.flatMap(workspace => listPanes(workspace.root)
    .filter(pane => pane.claudeSessionId)
    .map(pane => ({ workspace, pane })));
}
