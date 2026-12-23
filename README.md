<!-- Hero: CRT wordmark. The image-gen prompt is in docs/assets/README.md. -->
<p align="center">
  <img src="docs/assets/radar-wordmark.png" alt="RADAR" width="680" />
</p>

<p align="center">
  <strong>Pick up where you left off. Remember why.</strong><br/>
  RADAR reads a plain <code>BLIP.md</code> in each project, so you and your coding agents can share a history across sessions.
</p>

<p align="center">
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/License-MIT-00FF88.svg"></a>
  <a href="https://github.com/TerraByte-Dev/RADAR/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/TerraByte-Dev/RADAR?color=00FF88&label=release"></a>
  <a href="https://www.npmjs.com/package/radar-blip"><img alt="radar-blip on npm" src="https://img.shields.io/npm/v/radar-blip?color=00FF88&label=radar-blip"></a>
  <img alt="Local files only" src="https://img.shields.io/badge/local%20files-only-00FF88">
  <img alt="Electron · React · TypeScript" src="https://img.shields.io/badge/Electron%20%C2%B7%20React%20%C2%B7%20TypeScript-00FF88">
</p>

<p align="center">
  <a href="#get-started">Get started</a> ·
  <a href="#features">Features</a> ·
  <a href="#what-a-blipmd-is">BLIP.md</a> ·
  <a href="#the-agent-loop">Agent loop</a> ·
  <a href="#the-cli">CLI</a> ·
  <a href="#privacy">Privacy</a> ·
  <a href="#upgrading-from-radar-2">Upgrading from 2.x</a> ·
  <a href="#build-from-source">Build from source</a> ·
  <a href="https://discord.gg/MXBYHMpWk8">Discord</a>
</p>

<p align="center">
  <sub>brought to you by</sub><br/>
  <a href="https://github.com/TerraByte-Dev"><img src="docs/assets/terrabyte-logo.png" alt="TerraByte Solutions LLC" width="84" /></a>
</p>

---

You remember fixing a problem with offline data, but you can't remember which project it was in.
Search **Recall** for `cached timestamp`. Find the decision, see who recorded it, and copy it
into a new session with its source. Or open that project and pick up its next task.

A README explains the project. **BLIP.md** records where you left off, the next step and the
reasoning worth keeping. **RADAR** brings those notes together on your machine. Claude Code
and Codex can keep them up to date with `/blip`.

> **RADAR 3.1.0** includes the matching `radar-blip` engine and agent skills. See the
> [release notes](CHANGELOG.md) for upgrade instructions. Building from source requires Node 22.12 or newer.

### Use BLIP with or without the desktop app

From this checkout run `npm ci` and `npm run pack:tools`. This builds the CLI, the skills for
both agents, a portable folder and a local npm package. Try these commands in PowerShell.

```powershell
$blip = Resolve-Path '.\dist\RADAR Tools\radar-blip.cmd'
& $blip setup --only codex --dry-run
& $blip next --for agent
& $blip next --for behind
& $blip brief --json
& $blip recall --kind decision --limit 3
& $blip handoff --mode review
```

Run `npm run verify:tools` to test a local installation and a complete session with disposable sample data.
Use `--path "project folder"` with brief, recall or handoff to choose a different project.
Use `npm run demo` to explore RADAR with sample projects or `npm run dev` for your own board.
The [package guide](packages/blip-core/README.md) covers installation, setup and sync.

Nothing is ever overdue. Projects are ordered by when work last happened, read from git and file
times, and a due date is only a date. Everything is local: Markdown files in your folders, no
account, no server.

<p align="center">
  <img src="docs/screenshots/pick-up.png" alt="Pick up: the Continue strip for Tidewatch with its next step, then projects grouped under This week, with the scope panel and the Since you were last here digest on the right" width="100%" />
  <br/><sub><b>Pick up</b> — Continue on top, then every project by when it was last worked on. The data in every screenshot is invented (<code>scripts/demo-data.mjs</code>).</sub>
</p>

## Get started

1. **[Download the latest release](https://github.com/TerraByte-Dev/RADAR/releases/latest)** or run `RADAR-Setup-3.1.0.exe` from the release folder.
2. **Choose your agent.** Review exactly which skills, Claude hooks and command paths will change.
   You can skip setup and use the board on its own.
3. **Pick a folder.** RADAR finds every `BLIP.md` under it and asks which to put on the board;
   *Start tracking a folder* writes a fresh one.
4. **Work as usual.** When a session ends with work the log does not mention, the Stop hook asks
   the agent to run `/blip`. The board updates on its own.

> **What you need.** Windows 10 or 11 for the installer. The app bundles its own copy of the CLI
> and a runtime for it, so Node is not required. git is optional: without it, recency comes from
> file times. The agent loop needs [Claude Code](https://docs.anthropic.com/en/docs/claude-code),
> or Codex with the `/blip` prompt run by hand. On macOS and Linux, [build from source](#build-from-source).

The engine and CLI alone: `npm i -g radar-blip` (Node 22.12 or later), then `radar-blip setup`.

Stuck on setup? [Ask in the Discord](https://discord.gg/MXBYHMpWk8).

## Features

- **Pick up** shows where you left off. Search by name, tag or next step. Click a name to open it, or click a task to see actions. The sidebar keeps pinned projects within reach and collapses into tabs on smaller screens. Open **How to use BLIP** below the next step for a walkthrough. Filter for focus pins, steps an agent can start, owner-only tasks, active sessions, missing log updates or blocked projects.
- **Recall** (`4`) finds words across project names, tags, notes, task details, completed work and saved links. Select excerpts across searches and copy the set with each source and revision.
- **Preview handoff** on any readable project lets you choose the purpose and see exactly what will go on the clipboard.
- **Pick one for me** (`P`) deals from your focus pins, then the rest of this week, and says why.
- **Re-entry prompts**: `C` copies one for a fresh agent session; `R` also opens the folder in your editor.
- **The project page**: the Now line, *Mark done*, *Not now*, the queue, the log, and `Ctrl Z` to undo.
- **The Scope** (`2`): distance is time since last work, and a project's bearing never changes.
- **The Log** (`3`): every entry from every project, newest first.
- **Derived, never typed**: last work, branch and "log behind" come from git and file times.
- **Keyboard first**: `Ctrl K` for anything, `?` for every key, `T` for light or dark.

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/project-page.png" alt="The Cloud Glide project page: the Now line, the next-step card with Mark done, Not now, Resume and Copy re-entry prompt, the queue, and the session log" /><br/>
      <sub><b>A project page</b>: Now line, next step, queue, and the session log.</sub>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/scope.png" alt="The Scope: projects as blips on rings at 1 day, 1 week and 6 weeks, with focus pins and a live session; paused projects are hollow where their last work puts them, and archived ones sit hollow on the rim" /><br/>
      <sub><b>The Scope</b>: paused projects are hollow where their last work puts them; archived ones sit hollow on the rim.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/log.png" alt="The Log: every project's session log entries under day headings, newest first, each with its project and author" /><br/>
      <sub><b>The Log</b>: every project's entries, newest first.</sub>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/pick-up-light.png" alt="Pick up in the light theme" /><br/>
      <sub><b>Light</b>: the same board after <code>T</code>.</sub>
    </td>
  </tr>
</table>

## When to use a BLIP

| Situation | Try this |
| --- | --- |
| A fresh agent needs context | Open a project and choose **Preview handoff** → **Continue**. Check the next step and copy the Markdown. |
| You need a second opinion | Choose **Read-only review**. The prompt asks the agent to explain the current state without editing files. |
| Work moved ahead of the notes | Filter **Catch up** and open the project. Choose **Catch up log** to ask an agent to verify the changes and update only the log. |
| You made a choice that will matter later | Use **+ Decision** in the session log and record both the choice and why. Use **+ Verified** for a check and its result. |
| You remember a detail from another project | Search **Recall**. Words can match in any order within a result. Narrow by project or source, then copy the excerpts you need. |

In the source CLI, `radar-blip recall "cached timestamp"` searches the current project. Add
`--all` to search across visible projects. Use `radar-blip handoff --mode review` for a
second opinion with the project history attached.

![Recall showing recorded decisions from the demo projects](docs/screenshots/recall.png)

The app copies text locally. Review it before pasting it elsewhere, especially when you include
notes from several projects. Each excerpt includes its folder path. A prompt communicates
intent to the receiving agent. It cannot enforce a read-only session.

## What a BLIP.md is

A Markdown file in the project's root folder, readable in any editor and diffable in git:

```markdown
---
blip: 3
name: Lantern Notes
now: Sync is merged but switched off until the conflict screen is designed.
status: blocked
due: 2026-11-18
tags: [product, mobile]
---

# Tasks

- [ ] Design the conflict screen so sync can be switched on
  Two sketches are in design/conflicts.md.
- [ ] Write the release notes for 4.2

## Done

- [x] Merge the sync engine (done 2026-10-10)

# Session log

## 2026-10-11 16:48 — Robin + Claude
- Merged the sync engine behind the sync_v2 flag
- Decision — Leave sync off until users can resolve conflicting edits.
- Verified — Replayed a failed upload and confirmed that the retry queue emptied.
```

The **name, due date, focus pin, tags, links, and pausing or archiving** are yours; agents write
the Now line, the tasks, the log, and the statuses `active` and `blocked`. Every write goes
through the engine, under a lock and atomically, and every byte it does not manage is copied as
it was. The full format is in **[docs/BLIP-SCHEMA.md](docs/BLIP-SCHEMA.md)**.

## The agent loop

`radar-blip setup` (or *Connect to Claude Code* in the app) shows a diff and asks before it
writes. It installs the **`/blip` skill**, which has the agent run `radar-blip brief`, write one
JSON payload and run `radar-blip sync`, and **three Claude Code hooks**:

- **SessionStart** tells the agent the project's Now line and next task, and mentions commits
  nobody has logged yet.
- **Stop** asks the agent to sync when the session made a commit, or edited three files, that the
  project's log does not cover: one project at a time, each at most once every 20 minutes.
- **SessionEnd** closes the marker the app uses to show *session live*.

Choose `radar-blip setup --only codex` for the native Codex skill and compatibility prompt.
Use `--only claude` for Claude Code with session hooks. Add `--dry-run` to inspect the plan,
or `--remove` to remove the selected integration. Personal native Codex skills are preserved.
Both skills read the brief, look up relevant decisions, and can record new decisions and
checks through `sync` without changing the file format.

## The CLI

`radar-blip` is the engine behind the app, published on npm and bundled inside the app. Agents
use `brief` and `sync`. From any terminal you have `next`, `recall`, `handoff`, `init`, `show`, `add`, `done`, `set`,
`status`, `track`, `lint`, `migrate`, `setup` and `doctor`, and `radar-blip <command> --help`
explains each. Every command, option and exit code, the sync payload and library use are in
[packages/blip-core/README.md](packages/blip-core/README.md).

## Privacy

- **Reads** the `BLIP.md` of each tracked project, git metadata and file times in those folders,
  and, in the Stop hook, the transcript of the session that is stopping.
- **Writes** `BLIP.md` only through the engine, its own data folder, and, after you confirm
  setup, Claude Code's `settings.json` (with a backup), the skill files and your user PATH.
- **Never writes** your source files, your git repositories or your agent transcripts, and never
  runs anything a `BLIP.md` contains.
- **Network:** only the app's update check against GitHub Releases. No account, no telemetry.

Every file it touches and every git command it runs: [docs/PRIVACY.md](docs/PRIVACY.md).

## Upgrading from RADAR 2

RADAR 3 shows version 2 files read-only and converts nothing until you run `radar-blip migrate`
on one. The steps are in the [CHANGELOG](CHANGELOG.md#upgrading-from-2x).

## Architecture

An npm workspaces monorepo: `packages/blip-core/` is the **`radar-blip`** engine and CLI,
`skills/` the `/blip` skill and Codex prompt, `src/` the Electron app (main, preload, React
renderer), and `e2e/` Playwright against the built app on the invented data set. The renderer
never touches disk: every change goes renderer → `window.radar` → main → engine → `BLIP.md`.
Design rules: [docs/DESIGN.md](docs/DESIGN.md). Releases: [docs/RELEASING.md](docs/RELEASING.md).

## Build from source

```bash
npm install
npm run dev          # builds the engine, then the app with hot reload
npm run typecheck    # engine build + main, renderer and e2e projects
npm test             # app and engine unit tests (vitest)
npm run e2e          # builds, then Playwright against the built app
npm run demo         # builds, then opens the app on the invented data set
npm run package      # electron-builder: an installer for the OS you build on, in dist/
npm run blip -- <args>   # the radar-blip CLI from source
```

Editing `src/main/**` or `src/preload/**` needs a restart of `npm run dev`; renderer changes
reload on their own. In PowerShell, quote the separator: `npm run blip "--" status`.

## License

MIT — see [LICENSE](LICENSE). The bundled Inter, IBM Plex Mono and VT323 fonts are under the SIL Open
Font License 1.1.

<p align="center">
  <a href="https://github.com/TerraByte-Dev"><img src="docs/assets/terrabyte-logo.png" alt="TerraByte Solutions LLC" width="64" /></a><br/>
  <sub>An open-source project by <strong>TerraByte Solutions LLC</strong></sub>
</p>
