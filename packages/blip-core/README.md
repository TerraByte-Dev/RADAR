# radar-blip

**Pick up a project, find an old decision, or leave a handoff for the next session.**

One `BLIP.md` stays in the project folder. Its Now line, task queue and dated log are shared by
the CLI, the included Claude Code and Codex skills, and the optional [RADAR desktop app](https://github.com/TerraByte-Dev/RADAR).
Every write goes through the engine. A lock protects concurrent edits, and a revision check
prevents an old task number from being applied to a changed queue.

## Try the workflow

From a project directory, after installing the package or putting the portable folder on PATH,
run the commands below. In a tracked project start with `brief`. Only `init` creates a BLIP.

```sh
radar-blip init --name "Tidewatch" --now "The app works online." --task "Show the cache age offline"
radar-blip brief --json
radar-blip next --for agent
radar-blip handoff --mode review
```

After the work, ask the agent to save one decision and what it verified. In another session try
`radar-blip recall "cache" --kind decision` or `radar-blip recall --kind verified`.
The agent can use the [sync payload](#a-sync-payload) below. No desktop process needs to be running.

## Install

```sh
npm i -g radar-blip     # published version
# To install from the 3.1.0 release folder instead, use npm i -g ./radar-blip-3.1.0.tgz.
radar-blip setup --only codex --dry-run
radar-blip setup        # the /blip skill and the Claude Code hooks; shows the change and asks first
radar-blip doctor       # checks that everything is in place
```

Choose `setup --only codex` for the Codex skill and compatibility prompt, or
`setup --only claude` for Claude Code and its hooks. Plain `setup` includes Claude Code
and adds Codex if detected. The desktop app bundles the same engine and skill files.

- Codex gets the native `.agents/skills/blip/SKILL.md` beside the Codex configuration folder
  and a compatibility prompt at `~/.codex/prompts/blip.md`. A custom `CODEX_HOME` moves the
  prompt there and the native skill to its sibling `.agents` folder. An existing personal
  native skill without a RADAR stamp stays untouched. Check `doctor` if it needs review.
- Claude Code gets `~/.claude/skills/blip/SKILL.md` (or under `CLAUDE_CONFIG_DIR`) and
  three Claude Code hooks in `settings.json`: `SessionStart`, `Stop` and `SessionEnd`, each
  `radar-blip hook <event>`. Only RADAR's own entries are added or replaced; every other byte of
  the file stays as it was, and the original is copied to `settings.json.radar-bak` first.

It is safe to run again: a machine that is already set up prints `Already set up.` Without a
terminal it needs `--yes`; `--dry-run` only prints. `radar-blip setup --remove` takes the hooks
and RADAR's skill files out again.

## How the loop works

1. **SessionStart** tells the agent the project's Now line and next task, and says so when there
   are commits nobody has logged yet.
2. **Stop** looks at the files the session edited and the commits it made, maps each to its
   project (a linked git worktree maps to its main checkout), and asks the agent to sync when one
   project has a commit or three edited files that are not in its log. It asks about one project
   at a time, and about the same project at most once every 20 minutes. A read-only session is
   never asked.
3. The agent runs `radar-blip brief`, writes one JSON payload, and runs `radar-blip sync`.

The hooks never block a session they do not understand: any problem means no output and exit 0.

## Commands

```
radar-blip init [--name N] [--now TEXT] [--task TITLE]…    start tracking this folder (never overwrites)
radar-blip show [--json]                                  the whole project
radar-blip brief [--json]                                 what an agent reads before a sync (--json is at most 8 KB)
radar-blip next [--for agent|owner|focus|live|behind|waiting] [--limit N] [--json]
radar-blip recall [QUERY] [--kind KIND] [--limit N] [--path DIR | --all] [--json]
radar-blip handoff [--mode continue|review|catch-up] [--json]
radar-blip sync (--file PATH | -) [--agent NAME] [--dry-run]   apply one payload
radar-blip add "title" [--detail LINE]… [--due YYYY-MM-DD] [--top]
radar-blip done <n | "title">
radar-blip set <name | status | focus | due | tags> <value>
radar-blip lint [--all]                                   report problems; never rewrites
radar-blip migrate [--all] [--dry-run] [--allow-secret-shaped]   rewrite a v2 file as v3, once, with a backup
radar-blip status [--all] [--json]                        every tracked project, one row each
radar-blip track [DIR] [--find | --remove | --hide | --show]
radar-blip setup [--only codex|claude] [--dry-run] [--yes] [--remove]
radar-blip doctor [--json]
radar-blip hook <session-start | stop | session-end>      Claude Code hooks (JSON on stdin)
```

Every project command takes `--path DIR` (default: the nearest folder above the current one that
holds a `BLIP.md`) and `--json`. Exit codes: `0` success, `1` usage or a rejected payload
(nothing written), `2` no project here, `3` the file cannot be written safely, `4` `lint` found
errors or `doctor` found a failure. `hook` always exits 0.

### Find the next step

`next` shows up to five visible projects, pins first and newest activity first within each
group. Use `--limit 1` to pick one or up to 100 for a longer list. The default `agent` view
requires an active, writable project with an open task, no live agent and no owner prefix.
`owner` matches tasks starting with the owner's name and a colon. `behind` finds work since
the last log. `waiting`, `live` and `focus` show blocked, live and pinned projects.
These filters match the desktop board. Inspect the brief before acting on a result.
When Claude has recent session markers for this folder, the brief includes `live: true`
and a `sessions` count. It may include your session. Other agents may be active without a marker.

### Search and handoff

Run these inside a tracked folder or supply `--path DIR`. They leave the project file alone.

```sh
radar-blip recall "cached timestamp"
radar-blip recall "offline" --kind decision --all
radar-blip recall --kind decision --limit 5 --json
radar-blip handoff --mode review
```

`recall` searches this project's BLIP. Provide words, a kind, or both. All words must match the
same result, including its heading, project name or tags. The kinds are `now`, `task`, `done`,
`decision`, `verified`, `log` and `link`. The default limit is 20, with a range of 1 to 200.
JSON includes the total, source headings and the revision. To search all visible tracked projects explicitly, use
`--all` in place of `--path DIR`. Each result includes the project folder and revision. Dated
entries come first, newest first. The limit applies to the combined set. Hidden projects are
excluded, and the summary counts unavailable folders.

`handoff` produces Markdown for another agent. It includes the first task and its detail,
up to two following tasks, activity, recorded decisions, previous checks and recent sessions. The default is
`continue`. Use `review` for an explanation without edits or `catch-up` for updating the log
after checking what changed. Review folder paths and quoted text before sharing.

An ordinary log bullet beginning with `Decision —` or `Verified —` is searchable by kind.
The optional `decisions` and `verified` arrays in `brief --json` keep up to three distinct
entries each, newest first. Check `clipped` for fields dropped to fit the 8 KB limit.
Use `recall` to retrieve older entries. Recheck past results against the current revision.

### A sync payload

```json
{ "rev": "5f0c9a1e77b3d204",
  "now": "Sync is merged but switched off until the conflict screen is designed.",
  "log": ["Merged the sync engine behind a flag."],
  "decisions": ["Keep sync disabled until people can review conflicting edits."],
  "verified": ["Ran the conflict tests with two simultaneous edits."],
  "done": [2, "Renew the signing certificate"],
  "add": [{ "title": "Design the conflict screen", "detail": ["Two sketches are in design/conflicts.md"], "top": true }] }
```

Write the JSON to the latest brief's `payloadPath` and run
`radar-blip sync --agent Codex --file "<payloadPath>"`. Use `--agent Claude` for Claude Code.
Include `now` (up to 140 characters) whenever you send `log`, `decisions` or `verified`.
The engine joins them into one dated entry with at most six bullets, each up to 200 characters
including any `Decision — ` or `Verified — ` prefix. Omit unused fields. Older files stay readable.

A task is named by its number in the `brief` the agent just read (with that brief's `rev`) or by
its whole title. A payload that breaks a rule is rejected whole, with every problem listed at once.
`{}` acknowledges that the log already covers the work.

## What a BLIP.md looks like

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
```

`name`, `due`, `focus`, `tags`, `links` and the statuses `paused` / `archived` are the owner's;
agents write `now`, the tasks, the log and the statuses `active` / `blocked`. Last activity,
drift and branch are worked out from git and file times and never stored. The full format is in
[docs/BLIP-SCHEMA.md](https://github.com/TerraByte-Dev/RADAR/blob/main/docs/BLIP-SCHEMA.md).

Everything RADAR keeps besides `BLIP.md` (the project list, locks, backups, removed tasks) lives
in its data folder: `%APPDATA%\radar-blip` on Windows, `~/Library/Application Support/radar-blip`
on macOS, `${XDG_DATA_HOME:-~/.local/share}/radar-blip` on Linux, or `RADAR_BLIP_HOME`.

## Use as a library

```ts
import { buildBrief, parseSyncPayload, syncProject } from 'radar-blip';

const brief = await buildBrief(dir);
const res = await syncProject(dir, parseSyncPayload({ rev: brief.rev, done: [1] }), { author: 'Robin', agent: 'Claude' });
```

For a renderer, import the pure `matches`, `matchesWork`, `recentDecisions` and `handoff`
helpers from `radar-blip/memory` to avoid bundling Node filesystem code.

The package is ESM-only and needs Node 22.12 or later.

## License

MIT © TerraByte Solutions LLC
