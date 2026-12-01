const { app, BrowserWindow, clipboard, dialog, ipcMain, Menu, Notification, shell } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const http = require('node:http');
const crypto = require('node:crypto');
const pty = require('node-pty');
const { writeJsonAtomically, readJsonFile } = require('./jsonFile');
const { PaneOutputBatcher } = require('./paneOutputBatcher');
const { isDeliberateClaudeExit } = require('./claudeSessionEnd');
const { watchForCodeChanges } = require('./codeChangeWatcher');
const { PaneActivity, attentionKindFor } = require('./paneActivity');
const { watchTranscriptTitles } = require('./transcriptTitles');
const { withoutInheritedSessionVariables } = require('./inheritedEnvironment');
const { startPendingWindowsUpdate } = require('./pendingWindowsUpdate');

const notifyToken = process.env.EMUX_NOTIFY_TOKEN || crypto.randomUUID();
const requestedNotifyPort = Number(process.env.EMUX_NOTIFY_PORT || 0);
const ptyShutdownTimeoutMs = 3000;
const titleBarHeightPixels = 34;
const ptyReaderFlushMs = 1500;
const claudeSessionIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const webLinkProtocols = new Set(['http:', 'https:']);
const ptysByPaneId = new Map();
const paneActivity = new PaneActivity();
const transcriptFollowersByPaneId = new Map();
const sessionFilePath = () => path.join(app.getPath('userData'), 'session.json');
const settingsFilePath = () => path.join(app.getPath('userData'), 'settings.json');
const claudeUsageSnapshotPath = path.join(os.homedir(), '.claude', 'emux-usage.json');
const isWindows = process.platform === 'win32';
const isMac = process.platform === 'darwin';
const shellExecutable = process.env.EMUX_SHELL || (isWindows ? 'powershell.exe' : process.env.SHELL || '/bin/zsh');
const powerShellIntegrationPath = path.join(__dirname, 'shell', 'powershell-integration.ps1');
const zshIntegrationFolder = path.join(__dirname, 'shell', 'zsh');
const cleanParentEnvironment = withoutInheritedSessionVariables(process.env, zshIntegrationFolder);
const macTrafficLightPosition = { x: 12, y: 10 };
const ptyOutputFlushDelayMs = 4;
const codeChangeQuietPeriodMs = 300;
const isDevMode = process.argv.includes('--dev');
let isRestartingForCodeChange = false;
let mainWindow = null;
let notifyPort = 0;
const ptyOutputBatcher = new PaneOutputBatcher((paneId, output) => sendToRenderer('pty:data', paneId, output), ptyOutputFlushDelayMs);

function existingDirectoryOrHome(cwd) {
  if (cwd && fs.existsSync(cwd) && fs.statSync(cwd).isDirectory()) return cwd;
  return os.homedir();
}

function sendToRenderer(channel, ...args) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.webContents.send(channel, ...args);
}

function shellLaunch() {
  const shellName = path.basename(shellExecutable);
  if (/^(powershell|pwsh)(\.exe)?$/i.test(shellName)) {
    return { shellArguments: ['-NoExit', '-Command', `. '${powerShellIntegrationPath}'`], shellEnvironment: {} };
  }
  if (shellName === 'zsh') {
    return { shellArguments: ['-l'], shellEnvironment: { ZDOTDIR: zshIntegrationFolder, EMUX_USER_ZDOTDIR: cleanParentEnvironment.ZDOTDIR || os.homedir() } };
  }
  return { shellArguments: isWindows ? [] : ['-l'], shellEnvironment: {} };
}

function spawnPty(paneId, cwd, cols, rows) {
  const { shellArguments, shellEnvironment } = shellLaunch();
  const terminalProcess = pty.spawn(shellExecutable, shellArguments, {
    name: 'xterm-256color',
    useConptyDll: true,
    cols,
    rows,
    cwd: existingDirectoryOrHome(cwd),
    env: { ...cleanParentEnvironment, ...shellEnvironment, EMUX_PANE_ID: paneId, EMUX_PORT: String(notifyPort), EMUX_TOKEN: notifyToken },
  });
  terminalProcess.onData(output => ptyOutputBatcher.add(paneId, output));
  terminalProcess.onExit(() => {
    ptyOutputBatcher.flushPane(paneId);
    ptysByPaneId.delete(paneId);
    stopFollowingPaneTranscript(paneId);
    sendToRenderer('pty:exit', paneId);
  });
  ptysByPaneId.set(paneId, terminalProcess);
}

function isTranscriptPath(candidatePath) {
  return typeof candidatePath === 'string' && path.isAbsolute(candidatePath) && candidatePath.endsWith('.jsonl');
}

function followPaneTranscript(paneId, transcriptPath) {
  if (transcriptFollowersByPaneId.get(paneId)?.transcriptPath === transcriptPath) return;
  stopFollowingPaneTranscript(paneId);
  paneActivity.clearBackgroundTasks(paneId);
  const stopWatching = watchTranscriptTitles(
    transcriptPath,
    title => sendToRenderer('pane:renamed', paneId, title),
    ({ started, ended }) => {
      let isPaneStillWorking;
      for (const taskId of started) isPaneStillWorking = paneActivity.record({ paneId, kind: 'backgroundTaskStart', taskId });
      for (const taskId of ended) isPaneStillWorking = paneActivity.record({ paneId, kind: 'backgroundTaskEnd', taskId });
      sendToRenderer('pane:working', paneId, isPaneStillWorking);
    },
    () => {
      if (paneActivity.resumeReply(paneId)) sendToRenderer('pane:working', paneId, true);
    },
  );
  transcriptFollowersByPaneId.set(paneId, { transcriptPath, stopWatching });
}

function stopFollowingPaneTranscript(paneId) {
  transcriptFollowersByPaneId.get(paneId)?.stopWatching();
  transcriptFollowersByPaneId.delete(paneId);
}

function showDesktopNotification(paneId, title, message) {
  if (mainWindow.isFocused()) return;
  const desktopNotification = new Notification({ title, body: message });
  desktopNotification.on('click', () => {
    mainWindow.show();
    mainWindow.focus();
    mainWindow.webContents.send('pane:focus', paneId);
  });
  desktopNotification.show();
  mainWindow.flashFrame(true);
}

function receiveAgentNotification(paneId, title, message, attentionKind) {
  sendToRenderer('pane:attention', paneId, message, attentionKind);
  if (attentionKind === 'finished') showDesktopNotification(paneId, title, message);
}

function startNotifyServer() {
  const server = http.createServer((request, response) => {
    if (request.method !== 'POST' || request.url !== '/notify' || request.headers['x-emux-token'] !== notifyToken) {
      response.writeHead(404).end();
      return;
    }
    let body = '';
    request.on('data', chunk => { body += chunk; });
    request.on('end', () => {
      const notice = JSON.parse(body);
      const hasClaudeSessionId = claudeSessionIdPattern.test(notice.sessionId ?? '');
      if (notice.kind === 'sessionEnd') {
        stopFollowingPaneTranscript(notice.paneId);
        if (hasClaudeSessionId && isDeliberateClaudeExit(notice.reason)) sendToRenderer('pane:sessionEnded', notice.paneId, notice.sessionId);
      } else if (hasClaudeSessionId) {
        sendToRenderer('pane:session', notice.paneId, notice.sessionId);
        if (notice.kind === 'session' && notice.source === 'clear') sendToRenderer('pane:renamed', notice.paneId, null);
        if (isTranscriptPath(notice.transcriptPath) && ptysByPaneId.has(notice.paneId)) followPaneTranscript(notice.paneId, notice.transcriptPath);
      }
      if (notice.kind === 'session') {
        response.writeHead(204).end();
        return;
      }
      const isPaneStillWorking = paneActivity.record(notice);
      sendToRenderer('pane:working', notice.paneId, isPaneStillWorking);
      const attentionKind = attentionKindFor(notice, isPaneStillWorking);
      if (attentionKind) receiveAgentNotification(notice.paneId, notice.title || 'Agent', notice.message || 'Finished', attentionKind);
      response.writeHead(204).end();
    });
  });
  return new Promise(resolve => server.listen(requestedNotifyPort, '127.0.0.1', () => resolve(server.address().port)));
}

function registerIpc() {
  ipcMain.on('pty:create', (_event, paneId, cwd, cols, rows) => spawnPty(paneId, cwd, cols, rows));
  ipcMain.on('pty:write', (_event, paneId, input) => ptysByPaneId.get(paneId)?.write(input));
  ipcMain.on('pty:resize', (_event, paneId, cols, rows) => ptysByPaneId.get(paneId)?.resize(cols, rows));
  ipcMain.on('pty:kill', (_event, paneId) => {
    const terminalProcess = ptysByPaneId.get(paneId);
    ptysByPaneId.delete(paneId);
    stopFollowingPaneTranscript(paneId);
    terminalProcess?.kill();
  });
  ipcMain.on('pane:attention', (_event, paneId, title, message) => showDesktopNotification(paneId, title, message));
  ipcMain.on('titlebar:colours', (_event, backgroundColour, symbolColour) => {
    if (isMac) return;
    mainWindow.setTitleBarOverlay({ color: backgroundColour, symbolColor: symbolColour, height: titleBarHeightPixels });
  });
  ipcMain.handle('session:load', () => readJsonFile(sessionFilePath(), null));
  ipcMain.on('session:save', (_event, session) => writeJsonAtomically(sessionFilePath(), session));
  ipcMain.handle('home:dir', () => os.homedir());
  ipcMain.handle('claude:usage', () => readJsonFile(claudeUsageSnapshotPath, null));
  ipcMain.handle('app:identity', () => ({ displayName: appDisplayName, iconFileStem: appIconFileStem }));
  ipcMain.handle('clipboard:read', () => clipboard.readText());
  ipcMain.on('clipboard:write', (_event, text) => clipboard.writeText(text));
  ipcMain.on('link:open', (_event, uri) => openInBrowser(uri));
  ipcMain.handle('dialog:folder', (_event, startFolder) => chooseFolder(startFolder));
  ipcMain.handle('settings:load', () => readJsonFile(settingsFilePath(), {}));
  ipcMain.on('settings:save', (_event, settings) => writeJsonAtomically(settingsFilePath(), settings));
}

async function chooseFolder(startFolder) {
  const selection = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory'],
    defaultPath: existingDirectoryOrHome(startFolder),
  });
  return selection.canceled ? null : selection.filePaths[0];
}

function openInBrowser(uri) {
  if (webLinkProtocols.has(new URL(uri).protocol)) shell.openExternal(uri);
}

function sendLinksToBrowser(webContents) {
  webContents.setWindowOpenHandler(({ url }) => {
    openInBrowser(url);
    return { action: 'deny' };
  });
  webContents.on('will-navigate', (event, url) => {
    event.preventDefault();
    openInBrowser(url);
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    backgroundColor: '#111318',
    icon: path.join(__dirname, '..', 'assets', `${appIconFileStem}.ico`),
    title: appDisplayName,
    titleBarStyle: 'hidden',
    ...(isMac
      ? { trafficLightPosition: macTrafficLightPosition }
      : { titleBarOverlay: { color: '#181b22', symbolColor: '#8a92a3', height: titleBarHeightPixels } }),
    webPreferences: { preload: path.join(__dirname, 'preload.js') },
  });
  mainWindow.on('focus', () => mainWindow.flashFrame(false));
  sendLinksToBrowser(mainWindow.webContents);
  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));
}

const appUserModelId = app.isPackaged ? 'emux' : 'emux-dev';
const appDisplayName = app.isPackaged ? 'emux' : 'emux dev';
const appIconFileStem = app.isPackaged ? 'icon' : 'icon-dev';
app.setAppUserModelId(appUserModelId);
if (!app.isPackaged) app.setPath('userData', path.join(app.getPath('appData'), 'emux-dev'));

function keepStartMenuShortcutCurrent() {
  const shortcutPath = path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'emux.lnk');
  const operation = fs.existsSync(shortcutPath) ? 'replace' : 'create';
  shell.writeShortcutLink(shortcutPath, operation, { target: process.execPath, appUserModelId: appUserModelId, description: 'emux' });
}

app.whenReady().then(async () => {
  if (app.isPackaged && isWindows && startPendingWindowsUpdate(process.execPath)) {
    app.exit(0);
    return;
  }
  Menu.setApplicationMenu(isMac ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }]) : null);
  if (isMac) app.dock.setIcon(path.join(__dirname, '..', 'assets', `${appIconFileStem}.png`));
  if (app.isPackaged && isWindows) keepStartMenuShortcutCurrent();
  notifyPort = await startNotifyServer();
  registerIpc();
  createWindow();
  if (isDevMode) watchForCodeChanges(__dirname, restartForCodeChange, codeChangeQuietPeriodMs);
});

function restartForCodeChange() {
  if (isRestartingForCodeChange) return;
  isRestartingForCodeChange = true;
  app.relaunch();
  mainWindow.close();
}

function killPtyAndWait(terminalProcess) {
  return new Promise(resolve => {
    terminalProcess.onExit(resolve);
    terminalProcess.kill();
  });
}

async function killAllPtys() {
  const shutdownTimeout = new Promise(resolve => setTimeout(resolve, ptyShutdownTimeoutMs));
  await Promise.race([Promise.all([...ptysByPaneId.values()].map(killPtyAndWait)), shutdownTimeout]);
  await new Promise(resolve => setTimeout(resolve, ptyReaderFlushMs));
}

app.on('window-all-closed', async () => {
  await killAllPtys();
  app.quit();
});
