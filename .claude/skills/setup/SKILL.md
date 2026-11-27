---
name: setup
description: Use when setting up emux on a Windows or Mac computer, after moving the emux folder, or when emux alerts, the working pulse, the usage panel or the finish sound stop working. Installs, tests and packages the app and wires Claude Code to it.
---

# Set up emux

Run every step in order from the repo root. Stop and report if a step fails. emux runs on Windows and macOS.

## 1. Check prerequisites

- Windows 10 or 11, or macOS.
- `node --version` works (Node 20 or newer). Every Claude hook runs with `node`, so it must be on PATH.
- `claude --version` works.
- macOS only: `xcode-select -p` works. If not, run `xcode-select --install` and wait for it to finish (packaging needs `codesign`).

## 2. Install packages

```
npm install
```

Then confirm Electron unpacked: `node_modules/electron/dist/electron.exe` on Windows, `node_modules/electron/dist/Electron.app` on macOS. If it is missing (Electron's download unzip can fail on new Node versions):

1. Find the cached zip: `%LOCALAPPDATA%\electron\Cache` on Windows, `~/Library/Caches/electron` on macOS.
2. Create `node_modules/electron/dist` and extract the zip into it: `tar -xf <zip> -C node_modules/electron/dist` on Windows, `ditto -x -k <zip> node_modules/electron/dist` on macOS.
3. Write `node_modules/electron/path.txt` with no newline, containing `electron.exe` on Windows or `Electron.app/Contents/MacOS/Electron` on macOS.

## 3. Run the tests

```
npm test
```

All tests must pass.

## 4. Wire Claude Code to emux

```
node scripts/setup-claude.js
```

This updates `~/.claude/settings.json` (a copy of the old file is saved as `settings.json.before-emux`):

- Points every emux hook at this folder: alerts, working pulse, subagent tracking, resume.
- Points the finish sound at `bin/notify-sound.mjs`.
- Uses `bin/statusline.mjs` as the status line if none is set.

Earlier emux hooks from any other folder are replaced, so it is safe to run again.

If it prints `STATUS LINE NEEDS USAGE SNAPSHOT`, an existing status line is kept and must also save the usage numbers for the emux usage panel. Open the script named in that line and add the matching block right after it reads the status JSON, using that script's own variable for the input.

PowerShell:

```powershell
if ($null -ne $statusInput.rate_limits) {
    $usageSnapshotPath = Join-Path $env:USERPROFILE '.claude\emux-usage.json'
    $usageSnapshotTemporaryPath = "$usageSnapshotPath.tmp"
    [System.IO.File]::WriteAllText($usageSnapshotTemporaryPath, ($statusInput.rate_limits | ConvertTo-Json -Depth 4 -Compress))
    Move-Item -Path $usageSnapshotTemporaryPath -Destination $usageSnapshotPath -Force
}
```

Bash or zsh (needs `jq`):

```bash
rate_limits=$(printf '%s' "$input" | jq -c '.rate_limits // empty')
if [ -n "$rate_limits" ]; then
  printf '%s' "$rate_limits" > ~/.claude/emux-usage.json.tmp
  mv ~/.claude/emux-usage.json.tmp ~/.claude/emux-usage.json
fi
```

Pipe a sample status JSON into the script afterwards to confirm its output is unchanged.

## 5. Package and install

Close emux first if it is running, then:

```
npm run package
```

- Windows: start `dist\emux-win32-x64\emux.exe` once. It adds the emux Start menu shortcut itself.
- macOS: drag `dist/emux-darwin-<arch>/emux.app` into Applications. The app is signed only for this Mac, so the first launch may need right-click, Open.

## 6. Confirm it works

Ask the Creator to open a Claude chat in an emux pane and check:

- The pane row pulses while Claude works.
- When Claude finishes in a pane that is not in view, the pane turns orange and the sound plays.
- The Session and Week usage rows appear under the New button after Claude's first reply.

Claude Code chats that were already open before step 4 must be restarted to pick up the hooks.
