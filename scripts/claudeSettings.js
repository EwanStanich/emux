const path = require('node:path');

const emuxNotifyEvents = ['Stop', 'Notification', 'SessionStart', 'SessionEnd', 'PermissionRequest', 'UserPromptSubmit', 'SubagentStart', 'SubagentStop'];
const soundEvents = ['Stop', 'StopFailure', 'Notification'];
const inputNeededNotificationMatcher = 'permission_prompt|elicitation_dialog';
const emuxOwnedScriptNames = ['emux-notify.mjs', 'notify-sound.ps1', 'notify-sound.mjs'];

function isEmuxOwnedHook(hook) {
  return emuxOwnedScriptNames.some(scriptName => (hook.command ?? '').includes(scriptName));
}

function hooksWithoutEmux(hooks) {
  const remainingHooks = {};
  for (const [hookEventName, groups] of Object.entries(hooks ?? {})) {
    const remainingGroups = groups
      .map(group => ({ ...group, hooks: group.hooks.filter(hook => !isEmuxOwnedHook(hook)) }))
      .filter(group => group.hooks.length > 0);
    if (remainingGroups.length > 0) remainingHooks[hookEventName] = remainingGroups;
  }
  return remainingHooks;
}

function addHookGroup(hooks, hookEventName, group) {
  hooks[hookEventName] = [...(hooks[hookEventName] ?? []), group];
}

function nodeScriptCommand(repoPath, scriptName) {
  const scriptPath = path.posix.join(repoPath.replaceAll(path.win32.sep, path.posix.sep), 'bin', scriptName);
  return `node "${scriptPath}"`;
}

function claudeSettingsWithEmux(settings, repoPath) {
  const hooks = hooksWithoutEmux(settings.hooks);
  for (const hookEventName of soundEvents) {
    const group = { hooks: [{ type: 'command', command: `${nodeScriptCommand(repoPath, 'notify-sound.mjs')} ${hookEventName}`, timeout: 10 }] };
    if (hookEventName === 'Notification') group.matcher = inputNeededNotificationMatcher;
    addHookGroup(hooks, hookEventName, group);
  }
  for (const hookEventName of emuxNotifyEvents) {
    const group = { hooks: [{ type: 'command', command: `${nodeScriptCommand(repoPath, 'emux-notify.mjs')} ${hookEventName}`, timeout: 5 }] };
    if (hookEventName === 'Notification') group.matcher = inputNeededNotificationMatcher;
    addHookGroup(hooks, hookEventName, group);
  }
  const statusLine = settings.statusLine ?? { type: 'command', command: nodeScriptCommand(repoPath, 'statusline.mjs'), padding: 0 };
  return { ...settings, hooks, statusLine };
}

module.exports = { claudeSettingsWithEmux };
