import { buildBoard } from '../../board.js';
import { ownerName } from '../../brief.js';
import { redact } from '../../core/secrets.js';
import { matchesWork, type WorkFilter } from '../../memory.js';
import { listProjects } from '../../registry.js';
import { registryWarning, str, usageError, type Command } from '../shared.js';

const filters: WorkFilter[] = ['agent', 'owner', 'live', 'behind', 'waiting', 'focus'];

export const next: Command = {
  usage: '[--for ' + filters.join('|') + '] [--limit N] [--json]',
  summary: 'list next steps across visible projects, focused first (default: agent-ready work)',
  options: { for: { type: 'string' }, limit: { type: 'string' }, json: { type: 'boolean' } },
  async run(args) {
    const filter = (str(args.values.for) ?? 'agent') as WorkFilter;
    if (!filters.includes(filter)) throw usageError('choose --for ' + filters.join(', '));
    const limit = Number(args.values.limit ?? 5);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw usageError('limit must be 1 to 100');
    const { projects, warning } = await listProjects();
    const [records, owner] = await Promise.all([buildBoard(projects.filter((p) => !p.hidden)), ownerName()]);
    const rows = records.filter((r) => matchesWork(r, filter, owner)).map((r) => ({
      name: redact(r.doc!.name), dir: r.dir, rev: r.rev, status: r.doc!.status, focus: r.doc!.focus,
      live: r.agent.live, unlogged: r.activity?.unlogged ?? false, touched: r.activity?.lastTouchedAt ?? r.doc!.lastLogAt,
      task: r.doc!.next ? redact(r.doc!.next.title) : null, now: r.doc!.now ? redact(r.doc!.now) : null,
    })).sort((a, b) => Number(b.focus) - Number(a.focus) || (b.touched ?? '').localeCompare(a.touched ?? '') || a.name.localeCompare(b.name));
    const results = rows.slice(0, limit);
    const guidance = !owner && (filter === 'owner' || filter === 'agent')
      ? 'Set your Git user.name to distinguish owner tasks from agent-ready work.' : null;
    return {
      data: { filter, total: rows.length, results, warning, guidance },
      lines: [...registryWarning(warning), ...(guidance ? [guidance] : []), results.length + ' of ' + rows.length + ' projects · ' + filter,
        ...results.flatMap((r) => ['', r.name + (r.focus ? '  ★' : '') + (r.unlogged ? ' · check recent work' : ''),
          r.dir, r.task ?? r.now ?? 'No next step recorded.'])],
    };
  },
};
