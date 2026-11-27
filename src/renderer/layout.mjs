export function createPane(id, cwd) {
  return { type: 'pane', id, cwd };
}

export function splitPane(node, targetPaneId, direction, newPane, side = 'after') {
  if (node.type === 'pane') {
    if (node.id !== targetPaneId) return node;
    return { type: 'split', direction, children: side === 'before' ? [newPane, node] : [node, newPane] };
  }
  return { ...node, children: node.children.map(child => splitPane(child, targetPaneId, direction, newPane, side)) };
}

export function panePlacement(node, paneId) {
  if (node.type === 'pane') return null;
  const paneIndex = node.children.findIndex(child => child.type === 'pane' && child.id === paneId);
  if (paneIndex !== -1) {
    const neighbour = node.children[paneIndex === 0 ? 1 : paneIndex - 1];
    return { neighbourPaneIds: listPanes(neighbour).map(pane => pane.id), direction: node.direction, isBeforeNeighbours: paneIndex === 0 };
  }
  for (const child of node.children) {
    const placement = panePlacement(child, paneId);
    if (placement) return placement;
  }
  return null;
}

function hasExactlyPanes(node, paneIds) {
  const nodePaneIds = listPanes(node).map(pane => pane.id);
  return nodePaneIds.length === paneIds.length && nodePaneIds.every((paneId, index) => paneId === paneIds[index]);
}

export function restorePane(node, placement, newPane) {
  if (hasExactlyPanes(node, placement.neighbourPaneIds)) {
    return { type: 'split', direction: placement.direction, children: placement.isBeforeNeighbours ? [newPane, node] : [node, newPane] };
  }
  if (node.type === 'pane') return null;
  for (const [childIndex, child] of node.children.entries()) {
    const restoredChild = restorePane(child, placement, newPane);
    if (restoredChild) return { ...node, children: node.children.map((original, index) => (index === childIndex ? restoredChild : original)) };
  }
  return null;
}

export function removePane(node, targetPaneId) {
  if (node.type === 'pane') return node.id === targetPaneId ? null : node;
  const remainingChildren = node.children
    .map(child => removePane(child, targetPaneId))
    .filter(child => child !== null);
  if (remainingChildren.length === 0) return null;
  if (remainingChildren.length === 1) return remainingChildren[0];
  return { ...node, children: remainingChildren };
}

export function listPanes(node) {
  if (node.type === 'pane') return [node];
  return node.children.flatMap(listPanes);
}

export function copyWithFreshPaneIds(node, createId) {
  const freshIdsByOriginalId = new Map();
  const copyNode = original => {
    if (original.type === 'split') return { ...original, children: original.children.map(copyNode) };
    const freshId = createId();
    freshIdsByOriginalId.set(original.id, freshId);
    return { ...original, id: freshId };
  };
  return { root: copyNode(node), freshIdsByOriginalId };
}

export function stepThroughPanes(paneIdsInOrder, currentPaneId, offset) {
  const currentIndex = paneIdsInOrder.indexOf(currentPaneId);
  return paneIdsInOrder[(currentIndex + offset + paneIdsInOrder.length) % paneIdsInOrder.length];
}

export function findPane(node, paneId) {
  return listPanes(node).find(pane => pane.id === paneId) ?? null;
}
