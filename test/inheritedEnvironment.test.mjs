import { test } from 'node:test';
import assert from 'node:assert/strict';
import inheritedEnvironment from '../src/inheritedEnvironment.js';
const { withoutInheritedSessionVariables } = inheritedEnvironment;

test('ClaudeChatVariablesAreRemoved', () => {
  const clean = withoutInheritedSessionVariables({
    CLAUDECODE: '1',
    CLAUDE_CODE_CHILD_SESSION: '1',
    CLAUDE_CODE_SESSION_ID: 'abc',
    CLAUDE_PID: '42',
    CLAUDE_EFFORT: 'high',
    EMUX_PANE_ID: 'p1',
    EMUX_TOKEN: 't',
    PATH: '/usr/bin',
    HOME: '/Users/me',
  }, '/emux/shell/zsh');
  assert.deepEqual(clean, { PATH: '/usr/bin', HOME: '/Users/me' });
});

test('UserClaudeSettingsAreKept', () => {
  const clean = withoutInheritedSessionVariables({ CLAUDE_CONFIG_DIR: '/x', ANTHROPIC_API_KEY: 'k' }, '/emux/shell/zsh');
  assert.deepEqual(clean, { CLAUDE_CONFIG_DIR: '/x', ANTHROPIC_API_KEY: 'k' });
});

test('OnlyEmuxOwnZdotdirIsRemoved', () => {
  assert.deepEqual(withoutInheritedSessionVariables({ ZDOTDIR: '/emux/shell/zsh' }, '/emux/shell/zsh'), {});
  assert.deepEqual(withoutInheritedSessionVariables({ ZDOTDIR: '/Users/me/.zsh' }, '/emux/shell/zsh'), { ZDOTDIR: '/Users/me/.zsh' });
});
