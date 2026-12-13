import { describe, expect, it, beforeEach } from 'vitest';
import { briefBytes, buildBrief, fitBrief } from '../src/brief.js';
import { handoff, matches } from '../src/memory.js';
import { registerProject, setHidden } from '../src/registry.js';
import { parseSyncPayload } from '../src/core/sync.js';
import { readProject } from '../src/io.js';
import { isolate, project, run, bytesOf } from './helpers.js';

const sample = `---
blip: 3
name: Pine Archive
now: Testing a local index.
tags: [paper]
---

# Tasks

- [ ] Robin: Review the prints
  - Look in proof/prints.pdf
- [ ] Update the heading
- [x] Print a sample

# Session log

## 2026-10-05 — Robin
- Verified — Compared three prints.

## 2026-10-04 — Robin
- Added a dimmer.

## 2026-10-03 — Robin
- Decision — Use recycled paper to reduce waste.
`;

beforeEach(() => { isolate(); });

describe('project memory', () => {
  it('finds source text by words, project and kind and keeps the session heading', async () => {
    const doc = (await readProject(project(sample))).file.doc();
    expect(matches(doc, 'PINE prints.pdf', 'task')).toHaveLength(1);
    expect(matches(doc, 'recycled Robin')).toMatchObject([{ kind: 'decision', heading: '2026-10-03 — Robin' }]);
    expect(matches(doc, 'printed', 'verified')).toEqual([]);
    expect(matches(doc, 'three', 'verified')).toHaveLength(1);
    expect(matches(doc, 'sample', 'done')).toHaveLength(1);
    expect(matches(doc, '[.*')).toEqual([]);
  });

  it('carries decisions older than the last two entries and drops them before clipping the queue', async () => {
    const b = await buildBrief(project(sample), { git: null });
    expect(b.log).toHaveLength(2);
    expect(b.decisions?.[0]?.date).toBe('2026-10-03');
    expect(b.verified?.[0]?.text).toContain('Compared three prints');
    const cap = briefBytes(b) - Buffer.byteLength(JSON.stringify(b.verified)) - 30;
    fitBrief(b, cap);
    expect(briefBytes(b)).toBeLessThanOrEqual(cap);
    expect(b.clipped?.decisions).toBe(1);
    expect(b.clipped?.verified).toBe(1);
    expect(b.tasks).toHaveLength(2);
    expect(b.log).toHaveLength(2);
  });

  it('honours the owner, purpose and context choices, quoting project data', async () => {
    const b = await buildBrief(project(sample), { git: null });
    b.owner = 'Robin';
    expect(handoff(b)).toContain('belongs to the owner');
    expect(handoff(b)).toContain('> Next step: Robin: Review the prints');
    expect(handoff(b)).toContain('recycled paper');
    expect(handoff(b).match(/Compared three prints/g)).toHaveLength(1);
    expect(handoff(b, { verified: false })).not.toContain('three prints');
    expect(handoff(b, { history: false })).toContain('three prints');
    const review = handoff(b, { mode: 'review', history: false, decisions: false, verified: false, queue: false });
    expect(review).toContain('Leave all files untouched');
    expect(review).not.toMatch(/recycled|three prints|Update the heading|\/blip/);
    expect(handoff({ ...b, live: true })).toContain('session is live');
    expect(handoff({ ...b, status: 'paused' })).toContain('Project is paused');
  });

  it('applies structured decisions and checks in the same atomic log entry and enforces the combined limits', async () => {
    const dir = project(sample);
    const before = await buildBrief(dir, { git: null });
    const payload = { rev: before.rev, now: 'The new paper has been printed.', log: ['Printed a sample.'],
      decisions: ['Use matte paper to reduce glare.'], verified: ['Read three pages outdoors.'] };
    expect(() => parseSyncPayload({ ...payload, verified: Array(5).fill('A test passed.') })).toThrow();
    expect(() => parseSyncPayload({ ...payload, decisions: [' '] })).toThrow();
    expect(() => parseSyncPayload({ verified: ['A check'] })).toThrow();
    expect(() => parseSyncPayload({ ...payload, decisions: ['a'.repeat(200)] })).toThrow();
    const out = run(['sync', '--path', dir, '--agent', 'Codex', '-'], { input: JSON.stringify(payload) });
    expect(out.code, out.stderr).toBe(0);
    const b = await buildBrief(dir, { git: null });
    expect(b.log[0]?.bullets).toEqual(['Printed a sample.', 'Decision — Use matte paper to reduce glare.', 'Verified — Read three pages outdoors.']);
    expect(b.verified?.[0]?.heading).toContain('Codex');
    expect(b.decisions?.[0]?.text).toContain('matte paper');
  }, 30000);

  it('shows the next actionable step on the CLI without claiming blocked or hidden projects', async () => {
    const dir = project(sample.replace('Robin: ', ''));
    const blocked = project(sample.replace('blip: 3', 'blip: 3\nstatus: blocked'));
    const hidden = project(sample);
    for (const d of [dir, blocked, hidden]) await registerProject(d);
    await setHidden(hidden, true);
    const visible = run(['next', '--json']);
    expect(visible.code, visible.stderr).toBe(0);
    expect(JSON.parse(visible.stdout).data.results).toMatchObject([{ dir, task: 'Review the prints' }]);
    expect(JSON.parse(run(['next', '--for', 'waiting', '--json']).stdout).data.results).toMatchObject([{ dir: blocked }]);
    expect(run(['next', '--for', 'bogus']).code).toBe(1);
  }, 30000);

  it('searches across visible BLIPs only on request and limits the combined results', async () => {
    const first = project(sample);
    const latest = project(sample.replace('Pine Archive', 'Birch Archive').replace('10-03', '10-04'));
    const hidden = project(sample.replace('Pine Archive', 'Oak Archive').replace('10-03', '10-09'));
    for (const dir of [first, latest, hidden]) await registerProject(dir);
    await setHidden(hidden, true);
    const result = run(['recall', '--kind', 'decision', '--all', '--limit', '1', '--json']);
    expect(result.code).toBe(0);
    expect(JSON.parse(result.stdout).data).toMatchObject({
      total: 2, searched: 2, skipped: 0, results: [{ name: 'Birch Archive', dir: latest, rev: expect.any(String) }],
    });
    expect(run(['recall', 'recycled', '--path', first, '--all']).code).toBe(1);
  }, 30000);

  it('both commands work from the project without changing its bytes', () => {
    const dir = project(sample);
    const before = bytesOf(dir);
    const recall = run(['recall', '--kind', 'decision', '--json', '--path', dir]);
    expect(recall.code).toBe(0);
    expect(JSON.parse(recall.stdout).data).toMatchObject({ total: 1, results: [{ kind: 'decision' }] });
    const brief = run(['handoff', '--mode', 'review', '--path', dir]);
    expect(brief.stdout).toContain('# RADAR · Review');
    expect(brief.stdout).toContain('recycled paper');
    expect(run(['recall', '--limit', '-1', '--path', dir]).code).toBe(1);
    expect(run(['handoff', '--mode', 'other', '--path', dir]).code).toBe(1);
    expect(bytesOf(dir)).toEqual(before);
  }, 30000);
});
