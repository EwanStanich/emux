export function moveTab(tabs, fromIndex, toIndex) {
  const [movedTab] = tabs.splice(fromIndex, 1);
  tabs.splice(toIndex, 0, movedTab);
}
