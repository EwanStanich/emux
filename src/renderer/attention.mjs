const attentionKindsByPriority = ['input', 'finished'];

export function nextPaneNeedingAttention(panesInSidebarOrder, currentPaneId) {
  const currentIndex = panesInSidebarOrder.findIndex(pane => pane.paneId === currentPaneId);
  const panesAfterCurrent = [...panesInSidebarOrder.slice(currentIndex + 1), ...panesInSidebarOrder.slice(0, currentIndex + 1)];
  for (const attentionKind of attentionKindsByPriority) {
    const match = panesAfterCurrent.find(pane => pane.attentionKind === attentionKind);
    if (match) return match.paneId;
  }
  return null;
}
