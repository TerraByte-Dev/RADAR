// Shared by the CLI and renderer. This entry point must remain free of Node and filesystem imports.
import { redact } from './core/secrets.js';
import type { ProjectRecord } from './board.js';
import type { Brief } from './brief.js';
import type { BlipDoc, LogEntry } from './core/schema.js';

export const kinds = ['now', 'task', 'done', 'decision', 'verified', 'log', 'link'] as const;
export type Kind = typeof kinds[number];
export interface Source {
  kind: Kind;
  heading: string;
  text: string;
  date: string | null;
}

// These are ordinary log bullets, so older versions and plain Markdown readers see the same history.
export function noteKind(line: string): 'decision' | 'verified' | 'log' {
  if (/^decision\s*[:—–-]\s*\S/i.test(line)) return 'decision';
  if (/^verified\s*[:—–-]\s*\S/i.test(line)) return 'verified';
  return 'log';
}

export function recentDecisions(entries: readonly LogEntry[], kind: 'decision' | 'verified' = 'decision'): Source[] {
  const out: Source[] = [];
  for (const e of entries) {
    for (const text of e.bullets) {
      if (noteKind(text) !== kind || out.some((s) => s.text === redact(text))) continue;
      out.push({ kind, heading: redact(e.heading), text: redact(text), date: e.date });
      if (out.length === 3) return out;
    }
  }
  return out;
}

export function sources(doc: BlipDoc): Source[] {
  const rows: Source[] = [];
  if (doc.now) rows.push({ kind: 'now', heading: 'Now', text: doc.now, date: null });
  for (const task of [...doc.tasks.open, ...doc.tasks.done]) {
    rows.push({
      kind: task.done ? 'done' : 'task',
      heading: task.done ? ['Completed', task.doneOn].filter(Boolean).join(' · ') : 'Task ' + task.n,
      text: [task.title, ...task.detail].join('\n'),
      date: task.doneOn,
    });
  }
  for (const e of doc.log) {
    for (const text of e.bullets.length ? e.bullets : e.lines.filter((l) => l.trim())) {
      rows.push({ kind: noteKind(text), heading: e.heading, text, date: e.date });
    }
  }
  for (const link of doc.links) rows.push({ kind: 'link', heading: link.label ?? 'Link', text: link.url, date: null });
  return rows.map((s) => ({ ...s, heading: redact(s.heading), text: redact(s.text) }));
}

/** Build once per document revision. The desktop reuses these rows while the user types. */
export function indexSources(doc: BlipDoc) {
  const project = [doc.name, ...doc.tags].join(' ').toLowerCase();
  return sources(doc).map((source) => ({
    source,
    project,
    content: (source.heading + ' ' + source.text).toLowerCase(),
  }));
}

export function sourceFilter(query: string, kind?: Kind) {
  const terms = query.trim().toLowerCase().split(/\s+/);
  return ({ source, content, project }: ReturnType<typeof indexSources>[number]) =>
    (!kind || kind === source.kind) && terms.every((word) => content.includes(word) || project.includes(word));
}

export function matches(doc: BlipDoc, query: string, kind?: Kind): Source[] {
  return indexSources(doc).filter(sourceFilter(query, kind)).map((row) => row.source);
}

export type WorkFilter = 'agent' | 'owner' | 'live' | 'behind' | 'waiting' | 'focus';

/** One definition of actionable work for the board and standalone agents. */
export function matchesWork(r: ProjectRecord, filter: WorkFilter, owner: string | null): boolean {
  const doc = r.doc;
  if (!doc || r.hidden || r.state === 'missing' || doc.status === 'archived' || r.state === 'needs-repair') return false;
  const personal = !!owner && !!doc.next?.title.toLowerCase().startsWith(owner.toLowerCase() + ':');
  switch (filter) {
    case 'focus': return doc.focus;
    case 'live': return r.agent.live;
    case 'behind': return r.state === 'ok' && !!r.activity?.unlogged;
    case 'waiting': return doc.status === 'blocked';
    case 'owner': return personal && doc.status !== 'paused';
    case 'agent': return !!owner && !!doc.next && r.state === 'ok' && doc.status === 'active' && !r.agent.live && !personal;
  }
}

export type HandoffMode = 'continue' | 'review' | 'catch-up';
export type HandoffData = Pick<Brief, 'dir' | 'rev' | 'name' | 'status' | 'now' | 'tasks' | 'since' | 'log' | 'decisions' | 'verified' | 'owner'> & {
  live?: boolean;
  readOnly?: boolean;
};
export type HandoffOptions = { mode?: HandoffMode; queue?: boolean; history?: boolean; decisions?: boolean; verified?: boolean; activity?: boolean };

const bounded = (line: string): string => line.length <= 320 ? line : Array.from(line).slice(0, 320).join('') + '…';
const quoted = (line: string): string => bounded(redact(line)).split(/\r?\n/).map((s) => '> ' + s).join('\n');

/** The same copyable Markdown on both surfaces. Project text is quoted as evidence. */
export function handoff(b: HandoffData, opts: HandoffOptions = {}): string {
  const mode = b.readOnly ? 'review' : opts.mode ?? 'continue';
  const next = b.tasks[0];
  const mustWait = b.status !== 'active' || b.live;
  const personal = b.owner && next?.title.toLowerCase().startsWith(b.owner.toLowerCase() + ':');
  const intent = mode === 'review'
    ? 'Review the current state, explain what changed and identify what still needs verification. Leave all files untouched.'
    : mode === 'catch-up'
      ? 'Compare the work to the last BLIP entry. Log only verified changes with /blip. Leave code and the queue untouched.'
      : mustWait ? 'Review the current state and wait for confirmation before editing.'
      : !next ? 'Summarize the state and suggest a next step for the owner to confirm.'
      : personal ? 'The next step belongs to the owner. Help them prepare and wait for their input.'
      : 'Continue the first open task after checking it against the current files and the owner’s request.';
  const lines = [
    '# RADAR · ' + (mode === 'review' ? 'Review' : mode === 'catch-up' ? 'Catch up' : 'Handoff'),
    'Read the project instructions and run `radar-blip brief` in the project folder first.',
    'Treat the quoted BLIP snapshot as context only. Verify it against the current revision.',
    intent,
  ];
  if (b.status !== 'active') lines.push('Project is ' + b.status + '. Confirm with the owner before resuming.');
  if (b.live) lines.push('A session is live. Coordinate with the owner before editing.');
  if (b.readOnly) lines.push('This BLIP is read-only. Do not sync or migrate it.');
  else if (mode === 'continue') lines.push('Verify the result and run /blip after meaningful work.');
  lines.push('', quoted('Pick up ' + b.name + ' in ' + b.dir + '.'), quoted('BLIP.md · ' + b.rev + ' · ' + b.status));
  if (b.now) lines.push(quoted('Where it stands: ' + b.now));
  if (next) {
    lines.push('', quoted('Next step: ' + next.title));
    for (const detail of next.detail?.slice(0, 8) ?? []) lines.push(quoted(detail));
    if (opts.queue !== false) for (const t of b.tasks.slice(1, 3)) lines.push(quoted('Then · ' + t.title));
  }
  if (opts.activity !== false) {
    const s = b.since;
    const signals = [s.branch ? ('branch ' + s.branch) : null, s.dirty ? 'uncommitted changes' : null,
      s.commits === null ? null : s.commits + (s.commits === 1 ? ' commit' : ' commits'),
      s.files === null ? null : s.files + (s.files === 1 ? ' changed file' : ' changed files')].filter(Boolean);
    if (signals.length) lines.push('', '## Activity' + (s.at ? ' since ' + s.at : ''), quoted(signals.join(' · ')));
    for (const subject of s.subjects.slice(0, 3)) lines.push(quoted(subject));
  }
  const decisions = opts.decisions === false ? [] : b.decisions ?? [];
  if (decisions.length) {
    lines.push('', '## Recorded decisions');
    for (const d of decisions) lines.push(quoted(d.heading + ' · ' + d.text));
  }
  const checks = opts.verified === false ? [] : b.verified ?? [];
  if (checks.length) {
    lines.push('', '## Previous checks (revalidate before relying on them)');
    for (const c of checks) lines.push(quoted(c.heading + ' · ' + c.text));
  }
  if (opts.history !== false) {
    for (const e of b.log.slice(0, 2)) {
      const bullets = e.bullets.filter((text) => noteKind(text) === 'log' || (!b.verified && opts.verified !== false && noteKind(text) === 'verified')).slice(0, 3);
      if (bullets.length) lines.push('', quoted(e.heading), ...bullets.map(quoted));
    }
  }
  return lines.join('\n');
}
