import { test } from 'node:test';
import assert from 'node:assert/strict';
import claudeSettings from '../scripts/claudeSettings.js';
const { claudeSettingsWithEmux } = claudeSettings;

const repoPath = String.raw`D:\Code\emux`;
const commandsFor = (settings, hookEventName) => (settings.hooks[hookEventName] ?? []).flatMap(group => group.hooks.map(hook => hook.command));

test('FreshSettingsGetEveryEmuxHookPointingAtThisRepo', () => {
  const settings = claudeSettingsWithEmux({}, repoPath);
  for (const hookEventName of ['Stop', 'Notification', 'SessionStart', 'SessionEnd', 'PermissionRequest', 'UserPromptSubmit', 'SubagentStart', 'SubagentStop']) {
    assert.ok(commandsFor(settings, hookEventName).includes(`node "D:/Code/emux/bin/emux-notify.mjs" ${hookEventName}`), hookEventName);
  }
  assert.deepEqual(commandsFor(settings, 'StopFailure'), ['node "D:/Code/emux/bin/notify-sound.mjs" StopFailure']);
});

test('MacRepoPathsWorkTheSame', () => {
  const settings = claudeSettingsWithEmux({}, '/Users/creator/emux');
  assert.ok(commandsFor(settings, 'Stop').includes('node "/Users/creator/emux/bin/emux-notify.mjs" Stop'));
  assert.equal(settings.statusLine.command, 'node "/Users/creator/emux/bin/statusline.mjs"');
});

test('OldPowerShellSoundHookIsReplaced', () => {
  const oldSettings = { hooks: { Stop: [{ hooks: [{ type: 'command', command: 'powershell -File "C:/old/claude/notify-sound.ps1" Stop' }] }] } };
  const commands = commandsFor(claudeSettingsWithEmux(oldSettings, repoPath), 'Stop');
  assert.ok(!commands.some(command => command.includes('notify-sound.ps1')));
});

test('NotificationAlertOnlyFiresForPromptsThatNeedInput', () => {
  const settings = claudeSettingsWithEmux({}, repoPath);
  const emuxGroup = settings.hooks.Notification.find(group => group.hooks[0].command.includes('emux-notify'));
  assert.equal(emuxGroup.matcher, 'permission_prompt|elicitation_dialog');
});

test('NotificationSoundOnlyPlaysForPromptsThatNeedInput', () => {
  const settings = claudeSettingsWithEmux({}, repoPath);
  const soundGroup = settings.hooks.Notification.find(group => group.hooks[0].command.includes('notify-sound'));
  assert.equal(soundGroup.matcher, 'permission_prompt|elicitation_dialog');
});

test('RunningTwiceLeavesOneCopyOfEachHook', () => {
  const settings = claudeSettingsWithEmux(claudeSettingsWithEmux({}, repoPath), repoPath);
  assert.equal(commandsFor(settings, 'Stop').length, 2);
});

test('OldEmuxHooksFromAnotherFolderAreReplaced', () => {
  const oldSettings = { hooks: { Stop: [{ hooks: [{ type: 'command', command: 'node C:/old/emux/bin/emux-notify.mjs Stop' }] }] } };
  const commands = commandsFor(claudeSettingsWithEmux(oldSettings, repoPath), 'Stop');
  assert.ok(!commands.some(command => command.includes('C:/old')));
});

test('UnrelatedHooksAndSettingsAreKept', () => {
  const oldSettings = { model: 'opus', hooks: { PreToolUse: [{ hooks: [{ type: 'command', command: 'node gate.mjs' }] }] } };
  const settings = claudeSettingsWithEmux(oldSettings, repoPath);
  assert.equal(settings.model, 'opus');
  assert.deepEqual(commandsFor(settings, 'PreToolUse'), ['node gate.mjs']);
});

test('StatusLineIsAddedOnlyWhenNoneExists', () => {
  assert.equal(claudeSettingsWithEmux({}, repoPath).statusLine.command, 'node "D:/Code/emux/bin/statusline.mjs"');
  const ownStatusLine = { type: 'command', command: 'mine.ps1' };
  assert.deepEqual(claudeSettingsWithEmux({ statusLine: ownStatusLine }, repoPath).statusLine, ownStatusLine);
});
