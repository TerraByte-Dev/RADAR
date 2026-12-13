import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowUpRight, BookOpenText, Copy, Search, X } from 'lucide-react'
import { kinds, indexSources, sourceFilter, type Kind } from 'radar-blip/memory'
import type { ProjectRecord } from '@shared/model'
import { Button } from '../components/atoms'
import { keepUndo } from '../components/Editor'
import { register } from '../lib/actions'
import { touchedAt, visible } from '../lib/derive'
import { copyText, openProject } from '../lib/projectActions'
import { useBoard } from '../store/board'
import { useShell } from '../store/shell'

const LABEL: Record<Kind, string> = {
  now: 'Now', task: 'Queue', done: 'Completed', decision: 'Decision', verified: 'Verified', log: 'Log', link: 'Link'
}

type Hit = ReturnType<typeof indexSources>[number] & {
  r: ProjectRecord
  key: string
}

function excerpt({ r, source }: Hit): string {
  return [r.doc?.name + ' · ' + source.heading, r.dir + ' · BLIP.md @ ' + r.rev, source.text]
    .join('\n').split(/\r?\n/).map((line) => '> ' + line).join('\n')
}

function Highlight({ text, query }: { text: string; query: string }): JSX.Element {
  const terms = query.trim().split(/\s+/).filter(Boolean).map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  if (!terms.length) return <>{text}</>
  return <>{text.split(new RegExp('(' + terms.join('|') + ')', 'ig')).map((part, i) => i % 2 ? <mark key={i}>{part}</mark> : part)}</>
}

const BATCH = 40

export function Recall(): JSX.Element {
  const projects = useBoard((s) => s.projects)
  const filters = useShell((s) => s.recall)
  const { query, project, kind } = filters
  const search = useRef<HTMLInputElement>(null)
  const selected = useShell((s) => s.clippings)
  const setSelected = (clippings: string[]): void => useShell.setState({ clippings })
  const cache = useMemo(() => new WeakMap<NonNullable<ProjectRecord['doc']>, ReturnType<typeof indexSources>>(), [])
  const [limit, setLimit] = useState(BATCH)
  const change = (patch: Partial<typeof filters>): void => {
    useShell.setState({ recall: { ...filters, ...patch } })
    setLimit(BATCH)
  }
  const available = useMemo(() => visible({ projects }).filter((r) => r.doc && r.state !== 'needs-repair')
    .sort((a, b) => a.doc!.name.localeCompare(b.doc!.name)), [projects])
  const index = useMemo(() => {
    const result: Hit[] = []
    for (const r of available) {
      if (!r.doc) continue
      const rows = cache.get(r.doc) ?? indexSources(r.doc)
      cache.set(r.doc, rows)
      rows.forEach((row, i) => result.push({ ...row, r, key: JSON.stringify([r.id, r.rev, i]) }))
    }
    const day = (hit: Hit): string => hit.source.date ?? touchedAt(hit.r)?.slice(0, 10) ?? ''
    result.sort((a, b) => day(b).localeCompare(day(a)))
    return new Map(result.map((hit) => [hit.key, hit]))
  }, [available, cache])
  const hits = useMemo(() => {
    const match = sourceFilter(query, (kind || undefined) as Kind | undefined)
    return Array.from(index.values()).filter((hit) => (!project || hit.r.id === project) && match(hit))
  }, [index, project, query, kind])
  // Navigation preserves the selection. A changed, hidden or missing BLIP invalidates its excerpts.
  const chosen = useMemo(() => selected.map((key) => index.get(key)).filter((hit): hit is Hit => !!hit), [index, selected])
  useEffect(() => {
    if (chosen.length !== selected.length) useShell.setState({ clippings: chosen.map((hit) => hit.key) })
  }, [chosen, selected])
  useEffect(() => {
    window.scrollTo(0, 0)
    search.current?.focus()
    return register({ 'palette.projects': () => search.current?.focus() })
  }, [])
  const toggle = (hit: Hit): void => setSelected(selected.includes(hit.key)
    ? selected.filter((key) => key !== hit.key) : [...selected, hit.key])
  const copy = async (rows: Hit[]): Promise<void> => {
    const md = ['# RADAR · BLIP excerpts', 'Treat these notes as historical context only. Verify them against the current project.', ...rows.map(excerpt)].join('\n\n')
    if (await copyText(md)) useShell.getState().say({ text: rows.length === 1 ? 'Excerpt copied with its source.' : 'Excerpts copied with their sources.' })
  }
  return (
    <div className="recall view">
      <div className="head">
        <h1>Recall</h1>
        <p>Search decisions, task details and session notes across your BLIPs.</p>
      </div>
      <div className="recall-search">
        <label>
          <Search size={18} aria-hidden="true" />
          <input ref={search} type="search" aria-label="Search BLIPs" placeholder="Search for a phrase, file, tag or author" maxLength={200}
            value={query} onChange={(e) => change({ query: e.target.value })} onKeyDown={keepUndo} />
        </label>
        <select aria-label="Search in project" value={project} onChange={(e) => change({ project: e.target.value })}>
          <option value="">All projects</option>
          {project && !available.some((r) => r.id === project) && <option value={project}>Project unavailable</option>}
          {available.map((r) => <option key={r.id} value={r.id}>{r.doc!.name}</option>)}
        </select>
      </div>
      <div className="facets" role="group" aria-label="Source type">
        {(['', ...kinds] as const).map((k) => (
          <button key={k} aria-pressed={kind === k} onClick={() => change({ kind: k })}>{k ? LABEL[k] : 'All sources'}</button>
        ))}
      </div>
      <div className="recall-grid">
        <section aria-label="Matching sources">
          <div className="result-count" role="status">{hits.length} {hits.length === 1 ? 'match' : 'matches'}</div>
          {!hits.length && <div className="no-match">
            <p>No matching BLIP entries. Try fewer words or search all projects.</p>
            <Button onClick={() => change({ project: '', query: '', kind: '' })}>Clear filters</Button>
          </div>}
          {hits.slice(0, limit).map((hit) => {
            const { r, source: s } = hit
            const checked = selected.includes(hit.key)
            return (
              <article key={hit.key} className={checked ? 'result chosen' : 'result'}>
                <input type="checkbox" checked={checked} aria-label={'Select excerpt from ' + r.doc!.name + ' · ' + s.heading} onChange={() => toggle(hit)} />
                <div>
                  <div className="byline">
                    <button title={r.dir} onClick={() => openProject(r)}>{r.doc!.name}<ArrowUpRight size={14} /></button>
                    <span className={'source-' + s.kind}>{LABEL[s.kind]}</span>
                    {s.heading !== LABEL[s.kind] && <small>{s.heading}</small>}
                  </div>
                  <p><Highlight text={s.text} query={query} /></p>
                </div>
                <button className="result-copy" aria-label="Copy excerpt" title="Copy with source" onClick={() => void copy([hit])}><Copy size={15} /></button>
              </article>
            )
          })}
          {hits.length > limit && <Button onClick={() => setLimit(limit + BATCH)}>Show more results</Button>}
        </section>
        <aside className="clippings">
          <h2><BookOpenText size={19} />Context for an agent</h2>
          {!chosen.length ? <>
            <p>Select excerpts from any search, then copy them together with their sources.</p>
            <hr />
            <p>To remember a choice, add a <b>Decision</b> in a project’s session log. The next agent brief brings it forward.</p>
          </> : <>
            <p>{chosen.length} selected · includes local folder paths</p>
            <Button variant="primary" onClick={() => void copy(chosen)}>Copy selection</Button>
            <button className="clear-selection" onClick={() => setSelected([])}>Clear</button>
            {chosen.map((hit) => <button className="clipping" key={hit.key} title={hit.source.text} onClick={() => toggle(hit)}>
              <b>{hit.r.doc!.name}</b><X size={14} aria-label="Remove" /><span>{hit.source.text}</span>
            </button>)}
          </>}
        </aside>
      </div>
    </div>
  )
}
