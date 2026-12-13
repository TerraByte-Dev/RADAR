// The desktop uses the same Markdown builder as the CLI, with the activity already on the board.
import type { ProjectRecord } from '@shared/model'
import { handoff, recentDecisions, type HandoffOptions } from 'radar-blip/memory'
import { folderName } from './derive'

export function reEntryPrompt(r: ProjectRecord, owner: string | null = null, options: HandoffOptions = {}): string {
  const d = r.state === 'needs-repair' ? null : r.doc
  const activity = r.activity
  const git = activity?.git
  return handoff({
    dir: r.dir,
    rev: r.rev,
    name: d?.name ?? folderName(r.dir),
    owner,
    status: d?.status ?? 'active',
    live: r.agent.live,
    readOnly: !d?.writable,
    now: d?.now ?? null,
    tasks: (d?.tasks.open ?? []).slice(0, 3).map((task, i) => ({ n: i + 1, title: task.title, detail: task.detail })),
    log: d?.log.slice(0, 2) ?? [],
    decisions: recentDecisions(d?.log ?? []),
    verified: recentDecisions(d?.log ?? [], 'verified'),
    since: {
      at: activity?.drift.since ?? null,
      commits: activity?.drift.commits ?? null,
      files: activity?.drift.files ?? null,
      subjects: [],
      dirty: git?.dirty ?? null,
      branch: git?.branch ?? null
    }
  }, options)
}

export const catchUpPrompt = (r: ProjectRecord): string =>
  `In ${r.dir}, the BLIP.md log is behind the work. Run \`radar-blip brief\`, read what changed since the last entry, then run /blip to log it. Do not change any code.`
