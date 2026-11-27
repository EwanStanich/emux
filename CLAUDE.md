# emux

Windows and macOS desktop app (Electron + xterm.js + node-pty) for running several terminals side by side, with alerts when an agent in a pane needs attention.

## Audience

- The Creator is the only person who will ever use emux. Design, defaults and trade-offs are for one user.
- Once packaged, the app never leaves this device. No installers for other machines, auto-update, code signing, telemetry or distribution work.

## Setup

- Setting up emux on a computer, or after moving this folder, uses the `/setup` skill (`.claude/skills/setup/SKILL.md`). It covers everything emux needs outside this repo: Claude hooks, finish sound and status line usage snapshot.

## Testing

- Check how the app looks and behaves with the Playwright MCP: launch `node_modules/electron/dist/electron.exe . --remote-debugging-port=9334`, connect with `browserType().connectOverCDP('http://127.0.0.1:9334')` in `browser_run_code_unsafe`, and confirm with screenshots. Call `browser_close` when testing is done, so the blank Playwright browser window does not stay open.
- Port 9333 belongs to the Creator's own `npm run dev` window. Tests use 9334 and must never connect to, change or close a window on 9333. Check the launch log for "Cannot start http server for devtools" before connecting: it means the port is taken and the connection would reach someone else's window.
- To test alerts without running an agent, launch with `EMUX_NOTIFY_PORT=47123 EMUX_NOTIFY_TOKEN=e2e-test` and POST `{"paneId","message","kind":"finished"|"input"}` to `http://127.0.0.1:47123/notify` with header `x-emux-token: e2e-test`. Pane ids are in `%APPDATA%\emux-dev\session.json` (unpackaged runs use `emux-dev`; the packaged app the Creator uses keeps `%APPDATA%\emux`, which tests must not touch).
- Terminals draw with the GPU, so terminal text is not in the page. Wait for `.pane canvas`, not `.xterm-rows`.
- Package with `npm run package`; it writes `dist\emux-win32-x64\emux.exe`.
- While testing, NEVER type any command into an emux terminal pane except `pwd`. The panes run real shells on the Creator's machine.
- Before typing `pwd`, press Escape in that pane to clear the line. Restored panes can already hold an unrun `claude --resume <id>` line, and typing after it runs Claude.
