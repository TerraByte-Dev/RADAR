import { buildBrief } from '../../brief.js';
import { BlipError } from '../../core/schema.js';
import { readProject } from '../../io.js';
import { listProjects } from '../../registry.js';
import { handoff as format, kinds, matches, type Kind, type Source } from '../../memory.js';
import { PROJECT_OPTIONS, projectDir, registryWarning, str, usageError, worktreeOf, type Command } from '../shared.js';

// Explicit opt-in. Read visible BLIPs without running a Git activity scan or building a disk index.
// Keep only the best N candidates across files, even for large registries.
async function recallAll(query: string, kind: Kind | undefined, limit: number) {
  const registry = await listProjects();
  const results: (Source & { name: string; dir: string; rev: string })[] = [];
  let total = 0;
  let searched = 0;
  let skipped = 0;
  for (const { dir, hidden } of registry.projects) {
    if (hidden) continue;
    const read = await readProject(dir).catch(() => null);
    const doc = read?.file.doc();
    if (!read || !doc || (!doc.writable && doc.schema !== 2)) {
      skipped++;
      continue;
    }
    searched++;
    const hits = matches(doc, query, kind);
    total += hits.length;
    if (!hits.length) continue;
    for (const hit of hits) results.push({ name: doc.name, dir, rev: read.rev, ...hit });
    results.sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
    results.length = Math.min(limit, results.length);
  }
  return {
    data: { total, searched, skipped, results, warning: registry.warning },
    lines: [...registryWarning(registry.warning),
      `${results.length} of ${total} matches · projects searched ${searched} · unavailable ${skipped}`,
      ...results.flatMap((s) => ['', s.name + ' · ' + s.dir + ' · BLIP.md @ ' + s.rev, '[' + s.kind + '] ' + s.heading, s.text])],
  };
}

export const recall: Command = {
  usage: '[QUERY] [--kind ' + kinds.join('|') + '] [--limit N] [--path DIR | --all] [--json]',
  summary: 'find notes, decisions and task detail in this BLIP, or all visible BLIPs with --all',
  options: { ...PROJECT_OPTIONS, all: { type: 'boolean' }, kind: { type: 'string' }, limit: { type: 'string' } },
  positionals: { min: 0, max: 1 },
  async run(args) {
    const kind = str(args.values.kind) as Kind | undefined;
    if (kind !== undefined && !kinds.includes(kind)) throw usageError('choose a kind from ' + kinds.join(', '));
    const limit = Number(args.values.limit ?? 20);
    if (!Number.isInteger(limit) || limit < 1 || limit > 200) throw usageError('limit must be 1 to 200');
    const query = args.positionals[0]?.trim() ?? '';
    if (!query && !kind) throw usageError('give a search term or --kind');
    if (args.values.all) {
      if (args.values.path !== undefined) throw usageError('choose --all or --path DIR');
      return recallAll(query, kind, limit);
    }
    const dir = projectDir(args);
    const { file, rev } = await readProject(dir);
    const doc = file.doc();
    if (!doc.writable && doc.schema !== 2) throw new BlipError('E_UNWRITABLE', 'cannot search this BLIP.md safely');
    const all = matches(doc, query, kind);
    const results = all.slice(0, limit);
    return {
      data: { dir, rev, name: doc.name, total: all.length, results },
      lines: [doc.name + ' · BLIP.md · ' + rev, results.length + ' of ' + all.length + ' matches',
        ...results.flatMap((s) => ['', '[' + s.kind + '] ' + s.heading, s.text])],
    };
  },
};

export const handoff: Command = {
  usage: '[--mode continue|review|catch-up] [--path DIR] [--json]',
  summary: 'prepare a Markdown brief for another agent without changing the project',
  options: { ...PROJECT_OPTIONS, mode: { type: 'string' } },
  async run(args) {
    const mode = str(args.values.mode) ?? 'continue';
    if (mode !== 'continue' && mode !== 'review' && mode !== 'catch-up') throw usageError('choose continue, review or catch-up');
    const dir = projectDir(args);
    const worktree = worktreeOf(args, dir);
    const b = await buildBrief(dir, worktree ? { worktree } : {});
    if (b.problems.some((p) => p.severity === 'error' || p.code === 'schema-v2')) {
      throw new BlipError('E_UNWRITABLE', 'check radar-blip lint before preparing a handoff');
    }
    const { file, rev } = await readProject(dir);
    if (!file.doc().writable || rev !== b.rev) throw new BlipError('E_UNWRITABLE', 'the file changed or is read-only, refresh the brief');
    const markdown = format({ ...b, dir: worktree ?? dir }, { mode });
    return { data: { dir: worktree ?? dir, rev: b.rev, mode, markdown }, lines: [markdown] };
  },
};
