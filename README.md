# emux

A Windows and macOS desktop app for running many terminals in tabs and split panes, with alerts when a Claude Code agent finishes or needs input.

## Features

### Tabs and panes

- The sidebar lists every tab with its panes underneath. Click to switch, double-click to rename.
- Split the open pane right or down. Close a pane or tab with middle-click, and reopen the last one you closed.
- Drag a tab by the grip that appears in its top right on hover. The other tabs move aside and a dashed outline shows where it will land.
- Right-click a tab or pane to rename it, colour it from your palette or a hex code, or close it. A tab can also have a root folder, where its new panes open.
- Collapse the sidebar to give the terminals more room.
- Tabs, panes, names and colours are saved and come back the next time emux opens.

### Claude Code

- A pane takes its name from its Claude chat.
- When Claude finishes, you get a desktop notification and a flashing taskbar icon, and the pane is marked in the sidebar. Clicking the notification takes you to that pane.
- When Claude needs your input, the pane gets a red outline and a sound plays.
- A pane stays marked as working while Claude or its background tasks are still running.
- `/clear` and `/exit` reset the pane's name to "Open" and remove its colour.
- On launch, emux offers to resume the Claude chats that were open last time.
- The bottom of the sidebar shows how much of your Claude session and weekly usage you have used, and when each resets.

### Settings

- Colour themes: Graphite, Deep slate, Warm charcoal, True black and Daylight.
- The default folder for new tabs.

### Shortcuts

On macOS, use Cmd+Enter instead of Ctrl+Enter.

| Shortcut | Action |
| --- | --- |
| Ctrl+Shift+D | Split right |
| Ctrl+Shift+E | Split down |
| Ctrl+W or Ctrl+Shift+W | Close pane |
| Ctrl+Shift+T | Reopen last closed pane |
| Ctrl+Tab / Ctrl+Shift+Tab | Next or previous pane |
| Ctrl+PageDown / Ctrl+PageUp | Next or previous tab |
| Ctrl+1 to Ctrl+9 | Jump to a tab |
| Ctrl+Enter | Jump to the next pane that needs you |
| Ctrl+Shift+B | Collapse or expand the sidebar |
| Ctrl+, | Settings |
| Ctrl+C / Ctrl+V | Copy the selection, paste |
| Ctrl+Shift+C / Ctrl+Shift+V | Copy, paste |

## Setup

Open Claude Code in this folder and run `/setup`. It installs, tests and packages the app, and wires Claude Code's hooks, finish sound and usage panel to this folder. The steps are in `.claude/skills/setup/SKILL.md`.

Run it again after moving this folder.

## Commands

- `npm run dev`: run from source, restarting on code changes.
- `npm test`: run the unit tests.
- `npm run package`: build `dist/emux-win32-x64/emux.exe` on Windows or `dist/emux-darwin-<arch>/emux.app` on macOS. It can run from inside emux: the new version installs when emux is next closed and reopened.
