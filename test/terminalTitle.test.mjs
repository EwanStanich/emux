import { test } from 'node:test';
import assert from 'node:assert/strict';
import { displayTitleFrom } from '../src/renderer/terminalTitle.mjs';

test('the status symbol Claude puts before its title is removed', () => {
  assert.equal(displayTitleFrom('✳ fix login bug'), 'fix login bug');
  assert.equal(displayTitleFrom('⠂  Claude Code'), 'Claude Code');
});

test('a plain title is kept as it is', () => {
  assert.equal(displayTitleFrom('api fix'), 'api fix');
});

test('a title that is a file path is not used as a name', () => {
  assert.equal(displayTitleFrom('C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe'), '');
  assert.equal(displayTitleFrom('\\\\server\\share'), '');
});
