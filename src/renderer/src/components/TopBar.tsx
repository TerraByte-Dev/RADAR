// Workspace navigation collapses into the title bar when the content needs the space.
import { type LucideIcon, Settings2, Search, BookOpenText, Radar, LayoutDashboard, History, Keyboard, Sun, Moon, PanelLeft, ChevronLeft, Pin, FolderPlus, CircleDot } from 'lucide-react'
import { run } from '../lib/actions'
import type { KeyId } from '../lib/keymap'
import { nothingTracked, useBoard } from '../store/board'
import { useShell, type Route } from '../store/shell'
import { Keys } from './atoms'
import { openProject } from '../lib/projectActions'

const TABS: { view: Route['view']; label: string; id: KeyId; icon: LucideIcon }[] = [
  { view: 'pickup', label: 'Pick up', id: 'view.pickup', icon: LayoutDashboard },
  { view: 'scope', label: 'Scope', id: 'view.scope', icon: Radar },
  { view: 'log', label: 'Log', id: 'view.log', icon: History },
  { view: 'recall', label: 'Recall', id: 'view.recall', icon: BookOpenText }
]

export function TopBar(): JSX.Element {
  const route = useShell((s) => s.route)
  const view = route.view
  const theme = useShell((s) => s.theme)
  const collapsed = useShell((s) => s.sidebarClosed)
  const canGoBack = useShell((s) => s.back.length > 0)
  const projects = useBoard((s) => s.projects)
  const pinned = Object.values(projects).filter((r) => !r.hidden && r.doc?.focus && r.doc.status !== 'archived' && r.state !== 'missing')
  const home = (): void => {
    useShell.setState({ filter: 'all', projectQuery: '', selectedId: null })
    run('view.pickup')
  }
  // The project page belongs to Pick up, where it was opened from; so does first run while it is forced.
  const empty = useBoard((s) => s.status !== 'ready' || nothingTracked(s))
  const on = view === 'project' || empty ? 'pickup' : view
  return (
    <header className={'top' + (!empty && !collapsed ? ' with-drawer' : '')}>
      <button className="brand" type="button" aria-label="RADAR home" onClick={home}>
        <Radar size={28} strokeWidth={2.2} />
        <span>RADAR</span>
      </button>
      {!empty && <button className="tool drawer-toggle" aria-label={collapsed ? 'Show sidebar' : 'Collapse sidebar'} title="Toggle sidebar"
        onClick={() => useShell.getState().toggleSidebar()}><PanelLeft size={17} /></button>}
      <div className="navigator">
        <nav className="tabs" aria-label="Views">
          {TABS.map((t) => (
            <button key={t.view} type="button" title={t.label} aria-current={on === t.view ? 'page' : undefined} onClick={t.view === 'pickup' ? home : () => run(t.id)}>
              <t.icon size={18} aria-hidden="true" />{t.label}
            </button>
          ))}
        </nav>
        {!empty && <div className="drawer-more">
          <button className="drawer-action" onClick={() => useShell.getState().go({ view: 'settings', section: 'projects' })}><FolderPlus size={17} />Add projects</button>
          {pinned.length > 0 && <section className="pinned">
            <h2><Pin size={13} />Pinned</h2>
            {pinned.map((r) => <button key={r.id} title={r.dir} onClick={() => openProject(r)}
              aria-current={route.view === 'project' && route.id === r.id ? 'true' : undefined}>
              <CircleDot size={13} /><span>{r.doc!.name}</span>
            </button>)}
          </section>}
          <div className="drawer-end">
            <button onClick={() => run('keys.show')}><Keyboard size={17} />Shortcuts<Keys caps="?" /></button>
            <button aria-current={on === 'settings' ? 'page' : undefined} onClick={() => run('view.settings')}><Settings2 size={17} />Settings</button>
          </div>
        </div>}
      </div>
      {canGoBack && !empty && <button className="tool return-link" aria-label="Go back" title="Go back" onClick={() => useShell.getState().goBack()}><ChevronLeft size={19} /></button>}
      <span className="sp" />
      <button type="button" className="cmd" title="Search or run a command" aria-keyshortcuts="Control+K" onClick={() => run('palette.open')}>
        <Search size={15} aria-hidden="true" /><span className="sr-only">Search or run a command</span>
        <span aria-hidden="true" className="long">Search or run a command</span>
        <span aria-hidden="true" className="short">Search</span>
        <span className="caps" aria-hidden="true">
          <Keys caps="Ctrl K" />
        </span>
      </button>
      <button type="button" className="tool switch-theme" aria-label={'Use ' + (theme === 'dark' ? 'light' : 'dark') + ' theme'} title="Switch theme" onClick={() => run('theme.toggle')}>
        {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
      </button>
      {!empty && <button type="button" className="settings-link" aria-label="Settings" title="Settings (Ctrl + ,)" aria-current={on === 'settings' ? 'page' : undefined} onClick={() => run('view.settings')}>
        <Settings2 size={18} aria-hidden="true" />
      </button>}
      <div className="wc" aria-hidden="true" />
    </header>
  )
}
