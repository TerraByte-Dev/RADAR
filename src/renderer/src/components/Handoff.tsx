import { useEffect, useRef, useState } from 'react'
import { BookOpenText, ClipboardCopy, ScanText, X } from 'lucide-react'
import { recentDecisions, type HandoffMode, type HandoffOptions } from 'radar-blip/memory'
import type { ProjectRecord } from '@shared/model'
import { reEntryPrompt } from '../lib/prompts'
import { copyText } from '../lib/projectActions'
import { useShell } from '../store/shell'
import { Button, Segmented } from './atoms'

interface Props {
  r: ProjectRecord
  owner: string | null
}

export function Handoff({ r, owner }: Props): JSX.Element {
  const [open, setOpen] = useState(false)
  const decisions = recentDecisions(r.doc?.log ?? [])
  const recall = (kind: string): void => {
    useShell.setState({ recall: { query: '', project: r.id, kind } })
    useShell.getState().go({ view: 'recall' })
  }
  return (
    <section className="memory-tools" aria-label="BLIP tools">
      <button onClick={() => setOpen(true)}><ScanText size={16} />Preview handoff</button>
      <button onClick={() => recall('')}><BookOpenText size={16} />Search this BLIP</button>
      {decisions[0] && (
        <button className="last-decision" onClick={() => recall('decision')}>
          <span>{decisions[0].text}</span>
          <small>{decisions[0].date}</small>
        </button>
      )}
      {open && <Preview r={r} owner={owner} close={() => setOpen(false)} />}
    </section>
  )
}

function Preview({ r, owner, close }: Props & { close(): void }): JSX.Element {
  const dialog = useRef<HTMLDialogElement>(null)
  const [mode, setMode] = useState<HandoffMode>(r.state === 'ok' ? 'continue' : 'review')
  const [include, setInclude] = useState<HandoffOptions>({})
  const [failed, setFailed] = useState(false)
  const text = reEntryPrompt(r, owner, { ...include, mode })
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  const copy = async (): Promise<void> => {
    if (!(await copyText(text))) return setFailed(true)
    close()
    useShell.getState().say({ text: 'Handoff copied. Paste it into your agent.' })
  }
  const extras = [
    ['activity', 'Activity', r.activity],
    ['queue', 'Following tasks', r.doc?.tasks.open[1]],
    ['decisions', 'Decisions', recentDecisions(r.doc?.log ?? []).length],
    ['verified', 'Previous checks', recentDecisions(r.doc?.log ?? [], 'verified').length],
    ['history', 'Recent sessions', r.doc?.log.some((e) => e.bullets.length)]
  ] as const
  return (
    <dialog ref={dialog} className="handoff" aria-labelledby="handoff-title" onCancel={close} onKeyDown={(e) => e.stopPropagation()}>
      <header>
        <h2 id="handoff-title">Agent handoff</h2>
        <button aria-label="Close handoff" onClick={close}><X size={18} /></button>
      </header>
      {r.state === 'ok' && <Segmented<HandoffMode>
        label="Purpose" value={mode} onChange={setMode}
        options={[{ value: 'continue', label: 'Continue' }, { value: 'review', label: 'Read-only review' }, { value: 'catch-up', label: 'Catch up log' }]}
      />}
      <div className="extras">
        {extras.map(([key, label, available]) => available ? (
          <label key={key}>
            <input type="checkbox" checked={include[key] !== false} onChange={(e) => setInclude({ ...include, [key]: e.target.checked })} />
            {label}
          </label>
        ) : null)}
      </div>
      <textarea aria-label="Handoff preview" spellCheck={false} readOnly value={text} />
      <footer>
        {failed ? <span role="alert">Copy failed. Select the preview and copy manually.</span> : <span>Markdown · {text.length.toLocaleString()} characters</span>}
        <Button variant="primary" onClick={() => void copy()}><ClipboardCopy size={15} />Copy handoff</Button>
      </footer>
    </dialog>
  )
}
