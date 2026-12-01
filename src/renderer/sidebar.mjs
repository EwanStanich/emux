import { hexColourFromInput } from './colourPalette.mjs';

const middleMouseButton = 1;
const workingPulsePeriodMs = 1600;
const blackPaneColour = '#000000';
const whitePulseColour = '#ffffff';

const contextMenuElement = document.createElement('div');
contextMenuElement.id = 'context-menu';
contextMenuElement.hidden = true;
document.body.append(contextMenuElement);

const doubleClickWindowMs = 400;
const mainMouseButton = 0;
const tabShuffleDurationMs = 150;
let isRenaming = false;
let isDraggingTab = false;
let lastClick = { itemKey: null, timeMs: 0 };

function isSecondClickOn(itemKey) {
  const nowMs = performance.now();
  const isSecondClick = lastClick.itemKey === itemKey && nowMs - lastClick.timeMs < doubleClickWindowMs;
  lastClick = isSecondClick ? { itemKey: null, timeMs: 0 } : { itemKey, timeMs: nowMs };
  return isSecondClick;
}

function element(tagName, className, text) {
  const created = document.createElement(tagName);
  if (className) created.className = className;
  if (text !== undefined) created.textContent = text;
  return created;
}

function hideContextMenu() {
  contextMenuElement.hidden = true;
}

document.addEventListener('mousedown', event => {
  if (!contextMenuElement.contains(event.target)) hideContextMenu();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') hideContextMenu();
});

function beginRename(labelElement, currentName, commitRename, refresh) {
  isRenaming = true;
  const input = element('input', 'rename-input');
  input.value = currentName;
  labelElement.replaceWith(input);
  input.focus();
  input.select();
  let isFinished = false;
  const finish = shouldCommit => {
    if (isFinished) return;
    isFinished = true;
    isRenaming = false;
    if (shouldCommit) commitRename(input.value.trim());
    else refresh();
  };
  input.addEventListener('keydown', event => {
    event.stopPropagation();
    if (event.key === 'Enter') finish(true);
    if (event.key === 'Escape') finish(false);
  });
  input.addEventListener('blur', () => finish(true));
}

const iconPaths = {
  rename: '<path d="M4 20h4L19 9l-4-4L4 16v4z"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  clearFolder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M10 11l4 4M14 11l-4 4"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  add: '<path d="M12 5v14M5 12h14"/>',
  noColour: '<circle cx="12" cy="12" r="8"/><path d="M6.5 17.5L17.5 6.5"/>',
  grip: '<circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/>',
};

function icon(iconName) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = iconPaths[iconName];
  return svg;
}

function menuButton(iconName, label, action, className = 'menu-item') {
  const button = element('button', className);
  button.append(icon(iconName), document.createTextNode(label));
  button.onclick = () => {
    hideContextMenu();
    action();
  };
  return button;
}

function paletteSwatch(colour, setColor, palette, redrawRow) {
  const slot = element('span', 'swatch-slot');
  const swatch = element('button', 'menu-swatch');
  swatch.style.background = colour;
  swatch.title = colour;
  swatch.onclick = () => {
    hideContextMenu();
    setColor(colour);
  };
  slot.append(swatch);
  if (!palette.isRemovable(colour)) return slot;
  const deleteButton = element('button', 'swatch-delete');
  deleteButton.title = `Remove ${colour} from the palette`;
  deleteButton.setAttribute('aria-label', `Remove ${colour} from the palette`);
  deleteButton.append(icon('close'));
  deleteButton.onclick = event => {
    event.stopPropagation();
    palette.remove(colour);
    redrawRow();
  };
  slot.append(deleteButton);
  return slot;
}

function addColourButton(setColor, palette) {
  const addButton = element('label', 'menu-swatch menu-swatch-add');
  addButton.title = 'Pick a new colour';
  const colourPicker = element('input');
  colourPicker.type = 'color';
  colourPicker.setAttribute('aria-label', 'Pick a new colour');
  colourPicker.addEventListener('change', () => {
    palette.add(colourPicker.value);
    hideContextMenu();
    setColor(colourPicker.value);
  });
  addButton.append(icon('add'), colourPicker);
  return addButton;
}

function hexColourRow(setColor, palette) {
  const row = element('div', 'menu-hex-row');
  const preview = element('span', 'hex-preview');
  const hexInput = element('input', 'hex-input');
  hexInput.placeholder = 'FF0000';
  hexInput.maxLength = 7;
  hexInput.spellcheck = false;
  hexInput.setAttribute('aria-label', 'Hex colour code');
  const applyButton = element('button', 'hex-apply', 'Add');
  const showTypedColour = () => {
    const typedColour = hexColourFromInput(hexInput.value);
    preview.style.background = typedColour ?? 'transparent';
    row.classList.toggle('is-invalid', hexInput.value.trim() !== '' && !typedColour);
  };
  const applyTypedColour = () => {
    const typedColour = hexColourFromInput(hexInput.value);
    if (!typedColour) {
      row.classList.add('is-invalid');
      hexInput.focus();
      return;
    }
    palette.add(typedColour);
    hideContextMenu();
    setColor(typedColour);
  };
  hexInput.addEventListener('input', showTypedColour);
  hexInput.addEventListener('keydown', event => {
    if (event.key === 'Enter') applyTypedColour();
  });
  applyButton.onclick = applyTypedColour;
  row.append(preview, element('span', 'hex-prefix', '#'), hexInput, applyButton);
  return row;
}

function colourSwatchRow(setColor, palette) {
  const swatches = element('div', 'menu-swatches');
  const redrawRow = () => swatches.replaceWith(colourSwatchRow(setColor, palette));
  for (const colour of palette.colours()) swatches.append(paletteSwatch(colour, setColor, palette, redrawRow));
  swatches.append(addColourButton(setColor, palette));
  const noColourSwatch = element('button', 'menu-swatch menu-swatch-none');
  noColourSwatch.title = 'No colour';
  noColourSwatch.append(icon('noColour'));
  noColourSwatch.onclick = () => {
    hideContextMenu();
    setColor(null);
  };
  swatches.append(noColourSwatch);
  return swatches;
}

function showContextMenu(event, menuTarget) {
  event.preventDefault();
  contextMenuElement.replaceChildren(
    menuButton('rename', 'Rename', menuTarget.startRename),
    colourSwatchRow(menuTarget.setColor, menuTarget.palette),
    hexColourRow(menuTarget.setColor, menuTarget.palette),
    ...(menuTarget.extraItems ?? []).map(extraItem => menuButton(extraItem.iconName, extraItem.label, extraItem.action)),
    menuButton('close', menuTarget.closeLabel, menuTarget.close, 'menu-item menu-item-danger'),
  );
  contextMenuElement.style.left = `${event.clientX}px`;
  contextMenuElement.style.top = `${event.clientY}px`;
  contextMenuElement.hidden = false;
}

function closeOnMiddleClick(target, close) {
  target.addEventListener('mousedown', event => {
    if (event.button === middleMouseButton) event.preventDefault();
  });
  target.addEventListener('auxclick', event => {
    if (event.button !== middleMouseButton) return;
    event.preventDefault();
    event.stopPropagation();
    close();
  });
}

function keepPulseInStep(pulsingElement) {
  pulsingElement.style.animationDuration = `${workingPulsePeriodMs}ms`;
  pulsingElement.style.animationDelay = `-${Math.round(performance.now() % workingPulsePeriodMs)}ms`;
}

function renderPaneRow(paneRow, handlers) {
  const row = element('li', 'pane-row');
  row.classList.toggle('focused', paneRow.isFocused);
  row.classList.toggle('attention-finished', paneRow.attentionKind === 'finished');
  row.classList.toggle('attention-input', paneRow.attentionKind === 'input');
  row.classList.toggle('is-working', paneRow.isWorking);
  row.dataset.paneId = paneRow.paneId;
  const dot = element('span', 'color-dot');
  if (paneRow.isWorking) keepPulseInStep(dot);
  if (paneRow.color) {
    row.style.setProperty('--dot-color', paneRow.color);
    row.classList.add('has-colour');
    if (paneRow.color.toLowerCase() === blackPaneColour) row.style.setProperty('--pulse-colour', whitePulseColour);
  }
  const label = element('span', 'pane-label', paneRow.label);
  const textColumn = element('div', 'pane-text');
  textColumn.append(label);
  row.append(dot, textColumn);
  const startRename = () => beginRename(label, paneRow.name, name => handlers.renamePane(paneRow.paneId, name), handlers.refresh);
  row.onclick = event => {
    event.stopPropagation();
    if (isSecondClickOn(`pane:${paneRow.paneId}`)) startRename();
    else handlers.focusPane(paneRow.paneId);
  };
  row.oncontextmenu = event => {
    event.stopPropagation();
    showContextMenu(event, {
      startRename,
      setColor: color => handlers.colorPane(paneRow.paneId, color),
      palette: handlers.palette,
      closeLabel: 'Close pane',
      close: () => handlers.closePane(paneRow.paneId),
    });
  };
  closeOnMiddleClick(row, () => handlers.closePane(paneRow.paneId));
  return row;
}

function shuffleOtherTabs(listElement, draggedGroup, moveTabsInDom) {
  const otherGroups = [...listElement.children].filter(child => child !== draggedGroup && child.classList.contains('workspace-group'));
  const topsBefore = new Map(otherGroups.map(group => [group, group.getBoundingClientRect().top]));
  moveTabsInDom();
  for (const group of otherGroups) {
    const shiftPx = topsBefore.get(group) - group.getBoundingClientRect().top;
    if (shiftPx) group.animate([{ transform: `translateY(${shiftPx}px)` }, { transform: 'translateY(0)' }], { duration: tabShuffleDurationMs, easing: 'ease-out' });
  }
}

function placeholderSlotBefore(listElement, draggedGroup, pointerY) {
  const otherGroups = [...listElement.children].filter(child => child !== draggedGroup && child.classList.contains('workspace-group'));
  return otherGroups.find(group => {
    const groupRect = group.getBoundingClientRect();
    return pointerY < groupRect.top + groupRect.height / 2;
  }) ?? null;
}

function startTabDrag(pressEvent, group, workspaceId, handlers) {
  if (pressEvent.button !== mainMouseButton) return;
  pressEvent.preventDefault();
  pressEvent.stopPropagation();
  const listElement = group.parentElement;
  const groupRect = group.getBoundingClientRect();
  const grabOffsetY = pressEvent.clientY - groupRect.top;
  const placeholder = element('li', 'workspace-placeholder');
  placeholder.style.height = `${groupRect.height}px`;
  group.before(placeholder);
  group.classList.add('is-dragging');
  Object.assign(group.style, { left: `${groupRect.left}px`, top: `${groupRect.top}px`, width: `${groupRect.width}px` });
  isDraggingTab = true;
  hideContextMenu();
  const handle = pressEvent.currentTarget;
  handle.setPointerCapture(pressEvent.pointerId);
  const followPointer = moveEvent => {
    group.style.top = `${moveEvent.clientY - grabOffsetY}px`;
    const slotBefore = placeholderSlotBefore(listElement, group, moveEvent.clientY);
    if (tabAfter(placeholder, group) === slotBefore) return;
    shuffleOtherTabs(listElement, group, () => (slotBefore ? slotBefore.before(placeholder) : listElement.append(placeholder)));
  };
  const dropTab = () => {
    handle.removeEventListener('pointermove', followPointer);
    handle.removeEventListener('pointerup', dropTab);
    handle.removeEventListener('pointercancel', dropTab);
    const dropIndex = [...listElement.children].filter(child => child !== group).indexOf(placeholder);
    placeholder.replaceWith(group);
    group.classList.remove('is-dragging');
    Object.assign(group.style, { left: '', top: '', width: '' });
    isDraggingTab = false;
    handlers.moveWorkspace(workspaceId, dropIndex);
  };
  handle.addEventListener('pointermove', followPointer);
  handle.addEventListener('pointerup', dropTab);
  handle.addEventListener('pointercancel', dropTab);
}

function tabAfter(placeholder, draggedGroup) {
  let nextTab = placeholder.nextElementSibling;
  if (nextTab === draggedGroup) nextTab = nextTab.nextElementSibling;
  return nextTab;
}

function renderWorkspaceGroup(workspaceRow, index, handlers) {
  const group = element('li', 'workspace-group');
  group.classList.toggle('active', workspaceRow.isActive);
  group.classList.toggle('attention-finished', workspaceRow.attentionKind === 'finished');
  group.classList.toggle('attention-input', workspaceRow.attentionKind === 'input');
  group.dataset.workspaceId = workspaceRow.workspaceId;
  if (workspaceRow.color) group.style.setProperty('--item-color', workspaceRow.color);
  const header = element('div', 'workspace-row');
  header.title = workspaceRow.rootFolder ? `Ctrl+${index + 1}\nRoot folder: ${workspaceRow.rootFolder}` : `Ctrl+${index + 1}`;
  const title = element('div', 'workspace-title', workspaceRow.label);
  title.dataset.initial = workspaceRow.label.charAt(0).toUpperCase();
  const dragHandle = element('button', 'tab-drag-handle');
  dragHandle.title = 'Drag to move tab';
  dragHandle.setAttribute('aria-label', 'Drag to move tab');
  dragHandle.append(icon('grip'));
  dragHandle.addEventListener('pointerdown', event => startTabDrag(event, group, workspaceRow.workspaceId, handlers));
  dragHandle.addEventListener('click', event => event.stopPropagation());
  header.append(title, dragHandle);
  const startRename = () => beginRename(title, workspaceRow.name, name => handlers.renameWorkspace(workspaceRow.workspaceId, name), handlers.refresh);
  header.onclick = () => {
    if (isSecondClickOn(`workspace:${workspaceRow.workspaceId}`)) startRename();
    else handlers.activateWorkspace(workspaceRow.workspaceId);
  };
  header.oncontextmenu = event => showContextMenu(event, {
    startRename,
    setColor: color => handlers.colorWorkspace(workspaceRow.workspaceId, color),
    palette: handlers.palette,
    extraItems: [
      { iconName: 'folder', label: workspaceRow.rootFolder ? 'Change root folder…' : 'Set root folder…', action: () => handlers.chooseRootFolder(workspaceRow.workspaceId) },
      ...(workspaceRow.rootFolder ? [{ iconName: 'clearFolder', label: 'Clear root folder', action: () => handlers.clearRootFolder(workspaceRow.workspaceId) }] : []),
    ],
    closeLabel: 'Close tab',
    close: () => handlers.closeWorkspace(workspaceRow.workspaceId),
  });
  closeOnMiddleClick(header, () => handlers.closeWorkspace(workspaceRow.workspaceId));
  group.append(header);
  const paneList = element('ul', 'pane-list');
  paneList.append(...workspaceRow.panes.map(paneRow => renderPaneRow(paneRow, handlers)));
  group.append(paneList);
  return group;
}

export function renderSidebar(listElement, workspaceRows, handlers) {
  if (isRenaming || isDraggingTab) return;
  listElement.replaceChildren(...workspaceRows.map((workspaceRow, index) => renderWorkspaceGroup(workspaceRow, index, handlers)));
}
