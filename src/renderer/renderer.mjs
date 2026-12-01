import { createPane, splitPane, removePane, listPanes, findPane, copyWithFreshPaneIds, panePlacement, restorePane, stepThroughPanes } from './layout.mjs';
import { renderSidebar as renderSidebarRows } from './sidebar.mjs';
import { setupSettingsDialog } from './settingsDialog.mjs';
import { askToConfirm } from './confirmDialog.mjs';
import { displayTitleFrom } from './terminalTitle.mjs';
import { panesWithClaudeChats } from './claudeResume.mjs';
import { startUsagePanel } from './usagePanel.mjs';
import { paletteColours, addCustomColour, removeCustomColour, isDefaultColour, customColoursFromSettings } from './colourPalette.mjs';
import { nextPaneNeedingAttention } from './attention.mjs';
import { moveTab } from './tabOrder.mjs';
import { themeOrDefault, applyChromeTheme } from './themes.mjs';

const emux = window.emux;
document.body.classList.add(`platform-${emux.platform}`);
const workspaceListElement = document.getElementById('workspace-list');
const workspacesElement = document.getElementById('workspaces');
const titlebarContextElement = document.getElementById('titlebar-context');
const sessionSaveDelayMs = 500;
const exitedPaneTitle = 'Open';
const terminalOptions = {
  fontFamily: '"Cascadia Mono", Consolas, Menlo, monospace',
  fontSize: 13,
  cursorBlink: true,
  allowProposedApi: true,
  linkHandler: { activate: (_event, uri) => emux.openLink(uri) },
};

const state = { workspaces: [], activeWorkspaceId: null, isSidebarCollapsed: false };
const terminalsByPaneId = new Map();
const workspaceElementsById = new Map();
let currentTerminalTheme = themeOrDefault(null).terminal;
let homeDirectory = '';
let sessionSaveTimer = null;
let settingsDialog = null;
let isSidebarRenderPending = false;
let isResumingAllChats = false;
const closedItemReopeners = [];
const maxRememberedClosedItems = 20;

function newId() {
  return crypto.randomUUID();
}

function folderName(directory) {
  return directory.split(/[\\/]/).filter(Boolean).pop() ?? directory;
}

function activeWorkspace() {
  return state.workspaces.find(workspace => workspace.id === state.activeWorkspaceId);
}

function workspaceOfPane(paneId) {
  return state.workspaces.find(workspace => findPane(workspace.root, paneId));
}

function focusedPaneOf(workspace) {
  return findPane(workspace.root, workspace.focusedPaneId) ?? listPanes(workspace.root)[0];
}

function isPaneInView(paneId) {
  const workspace = workspaceOfPane(paneId);
  return document.hasFocus() && workspace?.id === state.activeWorkspaceId && workspace.focusedPaneId === paneId;
}

function saveSessionNow() {
  clearTimeout(sessionSaveTimer);
  sessionSaveTimer = null;
  emux.saveSession({ activeWorkspaceId: state.activeWorkspaceId, workspaces: state.workspaces, isSidebarCollapsed: state.isSidebarCollapsed });
}

function scheduleSessionSave() {
  clearTimeout(sessionSaveTimer);
  sessionSaveTimer = setTimeout(saveSessionNow, sessionSaveDelayMs);
}

window.addEventListener('beforeunload', () => {
  if (sessionSaveTimer) saveSessionNow();
});

function setPaneCwd(paneId, cwd) {
  const workspace = workspaceOfPane(paneId);
  if (!workspace) return;
  const pane = findPane(workspace.root, paneId);
  if (pane.cwd === cwd) return;
  pane.cwd = cwd;
  renderSidebar();
  scheduleSessionSave();
}

function showAttentionKind(paneTerminal, attentionKind) {
  paneTerminal.attentionKind = attentionKind;
  paneTerminal.element.classList.toggle('attention-finished', attentionKind === 'finished');
  paneTerminal.element.classList.toggle('attention-input', attentionKind === 'input');
}

function markAttention(paneId, attentionKind) {
  const paneTerminal = terminalsByPaneId.get(paneId);
  if (!paneTerminal || isPaneInView(paneId)) return false;
  showAttentionKind(paneTerminal, attentionKind);
  renderSidebar();
  return true;
}

function raiseAttentionFromTerminal(paneId, title, message) {
  if (markAttention(paneId, 'finished')) emux.raiseAttention(paneId, title, message);
}

function clearAttention(paneId) {
  const paneTerminal = terminalsByPaneId.get(paneId);
  if (!paneTerminal?.attentionKind) return;
  showAttentionKind(paneTerminal, null);
  renderSidebar();
}

function stripQuotes(text) {
  return text.replace(/^"(.*)"$/, '$1');
}

function offerClaudeResume(paneId) {
  const paneTerminal = terminalsByPaneId.get(paneId);
  if (paneTerminal.hasOfferedResume) return;
  paneTerminal.hasOfferedResume = true;
  const claudeSessionId = findPane(workspaceOfPane(paneId).root, paneId).claudeSessionId;
  if (!claudeSessionId) return;
  emux.writePty(paneId, `claude --resume ${claudeSessionId}${isResumingAllChats ? '\r' : ''}`);
  paneTerminal.isResumeLineWaiting = !isResumingAllChats;
}

async function offerToResumeAllChats() {
  const resumablePanes = panesWithClaudeChats(state.workspaces);
  if (resumablePanes.length === 0) return;
  const chatCountText = resumablePanes.length === 1 ? '1 Claude chat' : `${resumablePanes.length} Claude chats`;
  const isConfirmed = await askToConfirm(`Resume ${chatCountText} from last time?`, 'Resume all', 'primary');
  if (!isConfirmed) return;
  isResumingAllChats = true;
  for (const { pane } of resumablePanes) {
    const paneTerminal = terminalsByPaneId.get(pane.id);
    if (!paneTerminal?.isResumeLineWaiting) continue;
    paneTerminal.isResumeLineWaiting = false;
    emux.writePty(pane.id, '\r');
  }
  const originalWorkspaceId = state.activeWorkspaceId;
  for (const workspaceId of new Set(resumablePanes.map(({ workspace }) => workspace.id))) activateWorkspace(workspaceId);
  activateWorkspace(originalWorkspaceId);
}

function handleOsc9(paneId, payload) {
  if (payload.startsWith('9;')) {
    setPaneCwd(paneId, stripQuotes(payload.slice(2)));
    offerClaudeResume(paneId);
    return;
  }
  if (/^\d+;/.test(payload)) return;
  raiseAttentionFromTerminal(paneId, 'Terminal', payload);
}

function handleOsc777(paneId, payload) {
  const [kind, title, body] = payload.split(';');
  if (kind === 'notify') raiseAttentionFromTerminal(paneId, title || 'Terminal', body || title || 'Needs attention');
}

function handleOsc7(paneId, payload) {
  const fileUrl = new URL(payload);
  setPaneCwd(paneId, decodeURIComponent(fileUrl.pathname).replace(/^\/([A-Za-z]:)/, '$1').replaceAll('/', '\\'));
}

function createPaneTerminal(pane) {
  const element = document.createElement('div');
  element.className = 'pane';
  const terminal = new Terminal({ ...terminalOptions, theme: currentTerminalTheme });
  const fitAddon = new FitAddon.FitAddon();
  terminal.loadAddon(fitAddon);
  const paneTerminal = { terminal, fitAddon, element, isOpened: false, attentionKind: null, isWorking: false };
  terminalsByPaneId.set(pane.id, paneTerminal);
  return paneTerminal;
}

function fitPaneTerminal(paneId) {
  const paneTerminal = terminalsByPaneId.get(paneId);
  if (!paneTerminal?.isOpened || paneTerminal.element.offsetWidth === 0) return;
  paneTerminal.fitAddon.fit();
  emux.resizePty(paneId, paneTerminal.terminal.cols, paneTerminal.terminal.rows);
}

function openPaneTerminal(pane) {
  const paneTerminal = terminalsByPaneId.get(pane.id);
  if (paneTerminal.isOpened || paneTerminal.element.offsetWidth === 0) return;
  const { terminal, fitAddon, element } = paneTerminal;
  terminal.open(element);
  paneTerminal.isOpened = true;
  const gpuRenderer = new WebglAddon.WebglAddon();
  gpuRenderer.onContextLoss(() => gpuRenderer.dispose());
  terminal.loadAddon(gpuRenderer);
  fitAddon.fit();
  terminal.onData(input => emux.writePty(pane.id, input));
  terminal.onBell(() => raiseAttentionFromTerminal(pane.id, 'Terminal', 'Bell'));
  terminal.parser.registerOscHandler(9, payload => { handleOsc9(pane.id, payload); return true; });
  terminal.parser.registerOscHandler(777, payload => { handleOsc777(pane.id, payload); return true; });
  terminal.parser.registerOscHandler(7, payload => { handleOsc7(pane.id, payload); return true; });
  terminal.onTitleChange(title => {
    const displayTitle = displayTitleFrom(title);
    if (displayTitle === paneTerminal.title) return;
    paneTerminal.title = displayTitle;
    renderSidebar();
  });
  terminal.textarea.addEventListener('focus', () => setFocusedPane(pane.id));
  terminal.attachCustomKeyEventHandler(event => !handleClipboardShortcut(event, terminal));
  element.addEventListener('contextmenu', event => {
    event.preventDefault();
    if (terminal.hasSelection()) copySelection(terminal);
    else pasteClipboardInto(terminal);
  });
  new ResizeObserver(() => requestAnimationFrame(() => fitPaneTerminal(pane.id))).observe(element);
  emux.createPty(pane.id, pane.cwd, terminal.cols, terminal.rows);
}

function buildLayoutElement(node) {
  if (node.type === 'pane') {
    const paneTerminal = terminalsByPaneId.get(node.id) ?? createPaneTerminal(node);
    paneTerminal.element.onmousedown = () => setFocusedPane(node.id);
    return paneTerminal.element;
  }
  const splitElement = document.createElement('div');
  splitElement.className = `split ${node.direction}`;
  for (const child of node.children) splitElement.append(buildLayoutElement(child));
  return splitElement;
}

function renderWorkspace(workspace) {
  let workspaceElement = workspaceElementsById.get(workspace.id);
  if (!workspaceElement) {
    workspaceElement = document.createElement('div');
    workspaceElement.className = 'workspace';
    workspacesElement.append(workspaceElement);
    workspaceElementsById.set(workspace.id, workspaceElement);
  }
  workspaceElement.hidden = workspace.id !== state.activeWorkspaceId;
  workspaceElement.replaceChildren(buildLayoutElement(workspace.root));
  for (const pane of listPanes(workspace.root)) {
    terminalsByPaneId.get(pane.id).element.classList.toggle('focused', pane.id === workspace.focusedPaneId);
  }
  if (!workspaceElement.hidden) for (const pane of listPanes(workspace.root)) openPaneTerminal(pane);
}

function paneLabel(pane) {
  return pane.name || terminalsByPaneId.get(pane.id)?.title || folderName(pane.cwd || homeDirectory);
}

function paneRowOf(workspace, pane) {
  const paneTerminal = terminalsByPaneId.get(pane.id);
  return {
    paneId: pane.id,
    name: pane.name ?? '',
    label: paneLabel(pane),
    color: pane.color ?? null,
    attentionKind: paneTerminal?.attentionKind ?? null,
    isWorking: Boolean(paneTerminal?.isWorking),
    isFocused: pane.id === workspace.focusedPaneId,
  };
}

function strongestAttentionKind(paneRows) {
  if (paneRows.some(paneRow => paneRow.attentionKind === 'input')) return 'input';
  if (paneRows.some(paneRow => paneRow.attentionKind === 'finished')) return 'finished';
  return null;
}

function workspaceLabel(workspace) {
  return workspace.name || paneLabel(focusedPaneOf(workspace));
}

function workspaceRowOf(workspace) {
  const panes = listPanes(workspace.root);
  const paneRows = panes.map(pane => paneRowOf(workspace, pane));
  return {
    workspaceId: workspace.id,
    name: workspace.name ?? '',
    label: workspaceLabel(workspace),
    rootFolder: workspace.rootFolder ?? null,
    color: workspace.color ?? null,
    isActive: workspace.id === state.activeWorkspaceId,
    attentionKind: strongestAttentionKind(paneRows),
    panes: paneRows,
  };
}

function updateWorkspace(workspaceId, change) {
  const workspace = state.workspaces.find(candidate => candidate.id === workspaceId);
  change(workspace);
  renderSidebar();
  scheduleSessionSave();
}

function applyClaudeRename(paneId, newName) {
  const workspace = workspaceOfPane(paneId);
  if (!workspace) return;
  if (listPanes(workspace.root).length === 1) workspace.name = undefined;
  updatePane(paneId, pane => {
    pane.name = newName ?? undefined;
    if (!newName) resetPaneToOpen(pane);
  });
}

function resetPaneToOpen(pane) {
  pane.color = undefined;
  const paneTerminal = terminalsByPaneId.get(pane.id);
  if (paneTerminal) paneTerminal.title = exitedPaneTitle;}

function updatePane(paneId, change) {
  change(findPane(workspaceOfPane(paneId).root, paneId));
  renderSidebar();
  scheduleSessionSave();
}

const sidebarHandlers = {
  activateWorkspace: workspaceId => activateWorkspace(workspaceId),
  focusPane: paneId => focusPane(paneId),
  renameWorkspace: (workspaceId, name) => updateWorkspace(workspaceId, workspace => { workspace.name = name || undefined; }),
  renamePane: (paneId, name) => updatePane(paneId, pane => { pane.name = name || undefined; }),
  colorWorkspace: (workspaceId, color) => updateWorkspace(workspaceId, workspace => { workspace.color = color ?? undefined; }),
  colorPane: (paneId, color) => updatePane(paneId, pane => { pane.color = color ?? undefined; }),
  closePane: paneId => closePaneRemembering(paneId),
  closeWorkspace: workspaceId => closeWorkspaceAfterConfirming(state.workspaces.find(workspace => workspace.id === workspaceId)),
  moveWorkspace: (workspaceId, toIndex) => {
    moveTab(state.workspaces, state.workspaces.findIndex(workspace => workspace.id === workspaceId), toIndex);
    renderSidebar();
    scheduleSessionSave();
  },
  palette: {
    colours: () => paletteColours(customColoursFromSettings(settingsDialog.settings)),
    isRemovable: colour => !isDefaultColour(colour),
    add: colour => saveCustomColours(addCustomColour(customColoursFromSettings(settingsDialog.settings), colour)),
    remove: colour => saveCustomColours(removeCustomColour(customColoursFromSettings(settingsDialog.settings), colour)),
  },
  chooseRootFolder: async workspaceId => {
    const workspace = state.workspaces.find(candidate => candidate.id === workspaceId);
    const chosenFolder = await emux.chooseFolder(workspace.rootFolder || focusedPaneOf(workspace).cwd);
    if (chosenFolder) updateWorkspace(workspaceId, target => { target.rootFolder = chosenFolder; });
  },
  clearRootFolder: workspaceId => updateWorkspace(workspaceId, workspace => { workspace.rootFolder = undefined; }),
  refresh: () => renderSidebar(),
};

function renderTitlebarContext() {
  const workspace = activeWorkspace();
  if (!workspace) return;
  const tabLabel = workspaceLabel(workspace);
  const paneLabelText = paneLabel(focusedPaneOf(workspace));
  titlebarContextElement.textContent = tabLabel === paneLabelText ? tabLabel : `${tabLabel}  /  ${paneLabelText}`;
}

function renderSidebar() {
  if (isSidebarRenderPending) return;
  isSidebarRenderPending = true;
  requestAnimationFrame(() => {
    isSidebarRenderPending = false;
    renderSidebarRows(workspaceListElement, state.workspaces.map(workspaceRowOf), sidebarHandlers);
    renderTitlebarContext();
  });
}

function applyTheme(themeId) {
  const theme = themeOrDefault(themeId);
  applyChromeTheme(theme);
  currentTerminalTheme = theme.terminal;
  for (const paneTerminal of terminalsByPaneId.values()) paneTerminal.terminal.options.theme = theme.terminal;
  emux.setTitleBarColours(theme.chrome.sidebar, theme.chrome.muted);
}

function focusTerminalOf(workspace) {
  terminalsByPaneId.get(focusedPaneOf(workspace).id)?.terminal.focus();
}

function setFocusedPane(paneId) {
  const workspace = workspaceOfPane(paneId);
  if (!workspace) return;
  workspace.focusedPaneId = paneId;
  for (const pane of listPanes(workspace.root)) {
    terminalsByPaneId.get(pane.id).element.classList.toggle('focused', pane.id === paneId);
  }
  clearAttention(paneId);
  renderSidebar();
  scheduleSessionSave();
}

function showOnlyWorkspace(workspace) {
  if (!workspaceElementsById.has(workspace.id)) renderWorkspace(workspace);
  for (const [workspaceId, workspaceElement] of workspaceElementsById) workspaceElement.hidden = workspaceId !== workspace.id;
  for (const pane of listPanes(workspace.root)) {
    terminalsByPaneId.get(pane.id).element.classList.toggle('focused', pane.id === workspace.focusedPaneId);
    openPaneTerminal(pane);
  }
}

function activateWorkspace(workspaceId) {
  state.activeWorkspaceId = workspaceId;
  const workspace = activeWorkspace();
  showOnlyWorkspace(workspace);
  clearAttention(focusedPaneOf(workspace).id);
  focusTerminalOf(workspace);
  renderSidebar();
  scheduleSessionSave();
}

function createWorkspace(cwd) {
  const pane = createPane(newId(), cwd);
  const workspace = { id: newId(), root: pane, focusedPaneId: pane.id };
  state.workspaces.push(workspace);
  activateWorkspace(workspace.id);
}

function splitFocusedPane(direction) {
  const workspace = activeWorkspace();
  const focusedPane = focusedPaneOf(workspace);
  const newPane = createPane(newId(), workspace.rootFolder || focusedPane.cwd);
  workspace.root = splitPane(workspace.root, focusedPane.id, direction, newPane);
  workspace.focusedPaneId = newPane.id;
  renderWorkspace(workspace);
  focusTerminalOf(workspace);
  renderSidebar();
  scheduleSessionSave();
}

function removeWorkspace(workspace) {
  const removedIndex = state.workspaces.indexOf(workspace);
  state.workspaces.splice(removedIndex, 1);
  workspaceElementsById.get(workspace.id)?.remove();
  workspaceElementsById.delete(workspace.id);
  if (state.workspaces.length === 0) {
    createWorkspace(settingsDialog.settings.defaultRootFolder || homeDirectory);
    return;
  }
  activateWorkspace(state.workspaces[Math.max(0, removedIndex - 1)].id);
}

function disposePaneTerminal(paneId) {
  const paneTerminal = terminalsByPaneId.get(paneId);
  terminalsByPaneId.delete(paneId);
  emux.killPty(paneId);
  paneTerminal?.terminal.dispose();
  paneTerminal?.element.remove();
}

function rememberClosed(reopen) {
  closedItemReopeners.push(reopen);
  if (closedItemReopeners.length > maxRememberedClosedItems) closedItemReopeners.shift();
}

function reopenLastClosed() {
  closedItemReopeners.pop()?.();
}

function saveCustomColours(customColours) {
  settingsDialog.settings.customColours = customColours;
  delete settingsDialog.settings.colourPalette;
  emux.saveSettings(settingsDialog.settings);
}

async function closeWorkspaceAfterConfirming(workspace) {
  const paneCount = listPanes(workspace.root).length;
  if (paneCount > 1) {
    const isConfirmed = await askToConfirm(`Close "${workspaceLabel(workspace)}" and its ${paneCount} panes?`, 'Close tab');
    if (!isConfirmed || !state.workspaces.includes(workspace)) return;
  }
  closeWorkspace(workspace);
}

function closeWorkspace(workspace) {
  const closedWorkspace = { workspace: structuredClone(workspace), index: state.workspaces.indexOf(workspace) };
  rememberClosed(() => reopenClosedWorkspace(closedWorkspace));
  for (const pane of listPanes(workspace.root)) disposePaneTerminal(pane.id);
  removeWorkspace(workspace);
  scheduleSessionSave();
}

function closePaneRemembering(paneId) {
  const workspace = workspaceOfPane(paneId);
  if (!workspace) return;
  if (listPanes(workspace.root).length === 1) {
    closeWorkspace(workspace);
    return;
  }
  const closedPane = { workspaceId: workspace.id, pane: structuredClone(findPane(workspace.root, paneId)), placement: panePlacement(workspace.root, paneId) };
  rememberClosed(() => reopenClosedPane(closedPane));
  closePane(paneId);
}

function reopenClosedPane({ workspaceId, pane, placement }) {
  const reopenedPane = { ...pane, id: newId() };
  const workspace = state.workspaces.find(candidate => candidate.id === workspaceId);
  if (!workspace) {
    const workspaceForPane = { id: newId(), root: reopenedPane, focusedPaneId: reopenedPane.id };
    state.workspaces.push(workspaceForPane);
    activateWorkspace(workspaceForPane.id);
    return;
  }
  workspace.root = restorePane(workspace.root, placement, reopenedPane)
    ?? splitPane(workspace.root, focusedPaneOf(workspace).id, placement.direction, reopenedPane);
  workspace.focusedPaneId = reopenedPane.id;
  renderWorkspace(workspace);
  activateWorkspace(workspace.id);
}

function reopenClosedWorkspace(closedWorkspace) {
  const { root, freshIdsByOriginalId } = copyWithFreshPaneIds(closedWorkspace.workspace.root, newId);
  const reopenedWorkspace = {
    ...closedWorkspace.workspace,
    root,
    focusedPaneId: freshIdsByOriginalId.get(closedWorkspace.workspace.focusedPaneId) ?? listPanes(root)[0].id,
  };
  state.workspaces.splice(Math.min(closedWorkspace.index, state.workspaces.length), 0, reopenedWorkspace);
  activateWorkspace(reopenedWorkspace.id);
}

function closePane(paneId) {
  const workspace = workspaceOfPane(paneId);
  if (!workspace) return;
  disposePaneTerminal(paneId);
  workspace.root = removePane(workspace.root, paneId);
  if (!workspace.root) {
    removeWorkspace(workspace);
    return;
  }
  if (workspace.focusedPaneId === paneId) workspace.focusedPaneId = listPanes(workspace.root)[0].id;
  renderWorkspace(workspace);
  if (workspace.id === state.activeWorkspaceId) activateWorkspace(workspace.id);
  scheduleSessionSave();
}

function cycleWorkspace(offset) {
  const currentIndex = state.workspaces.indexOf(activeWorkspace());
  const nextIndex = (currentIndex + offset + state.workspaces.length) % state.workspaces.length;
  activateWorkspace(state.workspaces[nextIndex].id);
}

function cyclePane(offset) {
  const paneIdsInSidebarOrder = state.workspaces.flatMap(workspace => listPanes(workspace.root).map(pane => pane.id));
  focusPane(stepThroughPanes(paneIdsInSidebarOrder, focusedPaneOf(activeWorkspace()).id, offset));
}

const toggleSidebarButton = document.getElementById('toggle-sidebar');

function showSidebarCollapsed(isSidebarCollapsed) {
  state.isSidebarCollapsed = isSidebarCollapsed;
  document.body.classList.toggle('sidebar-collapsed', isSidebarCollapsed);
  const toggleLabel = `${isSidebarCollapsed ? 'Expand' : 'Collapse'} sidebar`;
  toggleSidebarButton.title = `${toggleLabel} (Ctrl+Shift+B)`;
  toggleSidebarButton.setAttribute('aria-label', toggleLabel);
}

function toggleSidebar() {
  showSidebarCollapsed(!state.isSidebarCollapsed);
  scheduleSessionSave();
}

function newTabFolder() {
  return settingsDialog.settings.defaultRootFolder || focusedPaneOf(activeWorkspace()).cwd || homeDirectory;
}

function jumpToNextAttention() {
  const panesInSidebarOrder = state.workspaces.flatMap(workspace => listPanes(workspace.root).map(pane => ({
    paneId: pane.id,
    attentionKind: terminalsByPaneId.get(pane.id)?.attentionKind ?? null,
  })));
  const targetPaneId = nextPaneNeedingAttention(panesInSidebarOrder, focusedPaneOf(activeWorkspace()).id);
  if (targetPaneId) focusPane(targetPaneId);
}

function copySelection(terminal) {
  emux.writeClipboard(terminal.getSelection());
  terminal.clearSelection();
}

async function pasteClipboardInto(terminal) {
  terminal.paste(await emux.readClipboard());
}

function handleClipboardShortcut(event, terminal) {
  const isPlainControl = event.type === 'keydown' && event.ctrlKey && !event.shiftKey && !event.altKey;
  if (isPlainControl && event.code === 'KeyC' && terminal.hasSelection()) {
    event.preventDefault();
    copySelection(terminal);
    return true;
  }
  if (isPlainControl && event.code === 'KeyV') {
    event.preventDefault();
    pasteClipboardInto(terminal);
    return true;
  }
  return false;
}

function focusedTerminal() {
  return terminalsByPaneId.get(focusedPaneOf(activeWorkspace()).id)?.terminal;
}

const shortcutActions = {
  'Ctrl+KeyW': () => closePaneRemembering(focusedPaneOf(activeWorkspace()).id),
  'Ctrl+Shift+KeyT': () => reopenLastClosed(),
  'Ctrl+Shift+KeyD': () => splitFocusedPane('row'),
  'Ctrl+Shift+KeyE': () => splitFocusedPane('column'),
  'Ctrl+Shift+KeyW': () => closePaneRemembering(focusedPaneOf(activeWorkspace()).id),
  'Ctrl+PageDown': () => cycleWorkspace(1),
  'Ctrl+PageUp': () => cycleWorkspace(-1),
  [emux.platform === 'darwin' ? 'Meta+Enter' : 'Ctrl+Enter']: () => jumpToNextAttention(),
  'Ctrl+Shift+KeyB': () => toggleSidebar(),
  'Ctrl+Comma': () => settingsDialog.openSettings(),
  'Ctrl+Tab': () => cyclePane(1),
  'Ctrl+Shift+Tab': () => cyclePane(-1),
  'Ctrl+Shift+KeyC': () => emux.writeClipboard(focusedTerminal()?.getSelection() ?? ''),
  'Ctrl+Shift+KeyV': async () => focusedTerminal()?.paste(await emux.readClipboard()),
};

function shortcutName(event) {
  return `${event.metaKey ? 'Meta+' : ''}${event.ctrlKey ? 'Ctrl+' : ''}${event.shiftKey ? 'Shift+' : ''}${event.altKey ? 'Alt+' : ''}${event.code}`;
}

window.addEventListener('keydown', event => {
  if (document.querySelector('dialog[open]')) return;
  const digitMatch = /^Digit([1-9])$/.exec(event.code);
  if (event.ctrlKey && !event.shiftKey && !event.altKey && digitMatch) {
    const workspace = state.workspaces[Number(digitMatch[1]) - 1];
    event.preventDefault();
    event.stopPropagation();
    if (workspace) activateWorkspace(workspace.id);
    return;
  }
  const action = shortcutActions[shortcutName(event)];
  if (!action) return;
  event.preventDefault();
  event.stopPropagation();
  action();
}, true);

window.addEventListener('focus', () => {
  const workspace = activeWorkspace();
  if (workspace) clearAttention(focusedPaneOf(workspace).id);
});

document.getElementById('new-workspace').onclick = () => createWorkspace(newTabFolder());
startUsagePanel(emux);
toggleSidebarButton.onclick = () => toggleSidebar();
document.getElementById('split-right').onclick = () => splitFocusedPane('row');
document.getElementById('split-down').onclick = () => splitFocusedPane('column');

emux.onPtyData((paneId, output) => terminalsByPaneId.get(paneId)?.terminal.write(output));
emux.onPtyExit(paneId => closePane(paneId));
emux.onAttention((paneId, _message, attentionKind) => markAttention(paneId, attentionKind));
function focusPane(paneId) {
  const workspace = workspaceOfPane(paneId);
  if (!workspace) return;
  workspace.focusedPaneId = paneId;
  activateWorkspace(workspace.id);
}

emux.onFocusPane(focusPane);
emux.onPaneRenamed(applyClaudeRename);
emux.onPaneWorking((paneId, isWorking) => {
  const paneTerminal = terminalsByPaneId.get(paneId);
  if (!paneTerminal || paneTerminal.isWorking === isWorking) return;
  paneTerminal.isWorking = isWorking;
  renderSidebar();
});
emux.onClaudeSession((paneId, claudeSessionId) => {
  if (!workspaceOfPane(paneId)) return;
  updatePane(paneId, pane => { pane.claudeSessionId = claudeSessionId; });
});
emux.onClaudeSessionEnded((paneId, endedSessionId) => {
  if (!workspaceOfPane(paneId)) return;
  updatePane(paneId, pane => {
    if (pane.claudeSessionId !== endedSessionId) return;
    pane.claudeSessionId = undefined;
    pane.name = undefined;
    resetPaneToOpen(pane);
  });
});

homeDirectory = await emux.homeDir();
const appIdentity = await emux.appIdentity();
document.title = appIdentity.displayName;
document.getElementById('app-display-name').textContent = appIdentity.displayName;
document.querySelector('#titlebar .app-icon').src = `../../assets/${appIdentity.iconFileStem}.svg`;
settingsDialog = await setupSettingsDialog(emux, applyTheme);
applyTheme(settingsDialog.settings.themeId);
const savedSession = await emux.loadSession();
showSidebarCollapsed(Boolean(savedSession?.isSidebarCollapsed));
if (savedSession?.workspaces?.length) {
  state.workspaces = savedSession.workspaces;
  activateWorkspace(state.workspaces.some(workspace => workspace.id === savedSession.activeWorkspaceId)
    ? savedSession.activeWorkspaceId
    : state.workspaces[0].id);
  offerToResumeAllChats();
} else {
  createWorkspace(settingsDialog.settings.defaultRootFolder || homeDirectory);
}
