# emux

A Windows and macOS desktop app for running many terminals in tabs and split panes, with alerts when a Claude Code agent finishes or needs input.

## Setup

Open Claude Code in this folder and run `/setup`. It installs, tests and packages the app, and wires Claude Code's hooks, finish sound and usage panel to this folder. The steps are in `.claude/skills/setup/SKILL.md`.

Run it again after moving this folder.

## Commands

- `npm run dev`: run from source, restarting on code changes.
- `npm test`: run the unit tests.
- `npm run package`: build `dist/emux-win32-x64/emux.exe` on Windows or `dist/emux-darwin-<arch>/emux.app` on macOS. It can run from inside emux: the new version installs when emux is next closed and reopened.
