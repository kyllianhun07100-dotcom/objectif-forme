import { Component, lazy, Suspense, useState, type ReactNode } from 'react'
import { BarChart3, CalendarDays, CloudOff, Droplets, Dumbbell, FileText, Home as HomeI, LayoutGrid, ListChecks, Moon, Scale, UserRound, Utensils, type LucideIcon } from 'lucide-react'
import { useStore } from './data/store'
import { useSync } from './data/sync'
import { go, useRoute, type Route } from './ui/app'
import { Modal, Note, Toasts } from './ui/kit'
import { Home } from './pages/Home'
import { Onboarding } from './pages/Onboarding'

const L = <K extends string>(f: () => Promise<Record<K, () => ReactNode>>, k: K) => lazy(() => f().then(m => ({ default: m[k] })))
const NAV: { r: Route; l: string; i: LucideIcon; C: React.ComponentType }[] = [
  { r: 'accueil', l: 'Accueil', i: HomeI, C: Home },
  { r: 'programme', l: 'Programme', i: ListChecks, C: L(() => import('./pages/Program'), 'Program') },
  { r: 'entrainements', l: 'Entraînements', i: Dumbbell, C: L(() => import('./pages/Training'), 'Training') },
  { r: 'hydratation', l: 'Hydratation', i: Droplets, C: L(() => import('./pages/Hydration'), 'Hydration') },
  { r: 'repas', l: 'Repas', i: Utensils, C: L(() => import('./pages/Meals'), 'Meals') },
  { r: 'sommeil', l: 'Sommeil', i: Moon, C: L(() => import('./pages/Sleep'), 'SleepPage') },
  { r: 'poids', l: 'Suivi du poids', i: Scale, C: L(() => import('./pages/Weight'), 'WeightPage') },
  { r: 'statistiques', l: 'Statistiques', i: BarChart3, C: L(() => import('./pages/Stats'), 'Stats') },
  { r: 'bilans', l: 'Bilans mensuels', i: FileText, C: L(() => import('./pages/Reports'), 'Reports') },
  { r: 'calendrier', l: 'Calendrier', i: CalendarDays, C: L(() => import('./pages/Calendar'), 'Calendar') },
  { r: 'profil', l: 'Profil', i: UserRound, C: L(() => import('./pages/ProfilePage'), 'ProfilePage') },
]
const TABS: Route[] = ['accueil', 'entrainements', 'hydratation', 'sommeil']
const SHORT: Partial<Record<Route, string>> = { entrainements: 'Sport', hydratation: 'Eau' }

class Boundary extends Component<{ children: ReactNode }, { err: boolean }> {
  state = { err: false }
  static getDerivedStateFromError() { return { err: true } }
  componentDidCatch(e: unknown) { console.error(e) }
  render() { return this.state.err ? <div className="card mt-6"><h2>Cette page a rencontré une erreur</h2><p className="my-3 text-mute">Tes données sont intactes.</p><button className="btn btn-p" onClick={() => location.reload()}>Recharger</button></div> : this.props.children }
}

export function App() {
  const profile = useStore(s => s.data.profile), saveError = useStore(s => s.saveError), route = useRoute(), sync = useSync(), [more, setMore] = useState(false), [skip, setSkip] = useState(false)
  // Données distantes attendues mais non reçues : ne pas proposer le questionnaire, il écraserait le profil existant.
  if (!profile && sync.ready && !skip && (sync.state === 'error' || sync.state === 'offline')) return <main className="mx-auto max-w-md px-4 py-16"><h1>Tes données n’ont pas pu être chargées</h1><p className="my-4 text-mute">Vérifie ta connexion, puis réessaie. {sync.error}</p><div className="flex flex-wrap gap-2"><button className="btn btn-p" onClick={() => location.reload()}>Réessayer</button><button className="btn" onClick={() => setSkip(true)}>Première visite : commencer</button></div></main>
  if (!profile) return sync.ready ? <Boundary><Onboarding /><Toasts /></Boundary> : <div className="grid min-h-dvh place-items-center text-mute" role="status">Chargement de tes données…</div>
  const Cur = NAV.find(n => n.r === route)!.C
  const off = sync.state === 'offline' || sync.state === 'error'
  return <div className="md:flex">
    <aside className="sticky top-0 hidden h-dvh w-60 flex-none flex-col overflow-y-auto border-r border-line px-3 py-6 md:flex"><div className="mb-6 px-3 font-num text-2xl font-bold">Objectif <span className="text-accent">Forme</span></div>
      <nav aria-label="Navigation principale" className="grid gap-0.5">{NAV.map(n => <a key={n.r} href={`#${n.r}`} aria-current={route === n.r ? 'page' : undefined} className={`flex min-h-11 items-center gap-3 rounded-xl px-3 font-medium ${route === n.r ? 'bg-accent text-on' : 'text-mute hover:bg-up hover:text-ink'}`}><n.i size={20} aria-hidden />{n.l}</a>)}</nav></aside>
    <main className="mx-auto w-full min-w-0 max-w-6xl px-4 pb-32 md:px-8 md:pb-16" style={{ paddingTop: 'max(28px, env(safe-area-inset-top))' }}>
      {saveError && <div className="mb-4"><Note tone="warn">{saveError}</Note></div>}{off && <p className="mb-4 flex items-center gap-2 text-sm text-mute"><CloudOff size={16} />{sync.state === 'offline' ? 'Hors ligne : tes saisies sont gardées ici.' : 'Synchronisation en échec : tes saisies sont gardées ici.'}</p>}
      <Boundary key={route}><Suspense fallback={<div className="py-20 text-center text-mute" role="status">Chargement…</div>}><Cur /></Suspense></Boundary></main>
    <nav aria-label="Navigation principale" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-card md:hidden" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>{TABS.map(r => NAV.find(n => n.r === r)!).map(n => <a key={n.r} href={`#${n.r}`} aria-current={route === n.r ? 'page' : undefined} className={`flex min-h-16 flex-col items-center justify-center gap-1 text-[.8rem] font-medium ${route === n.r ? 'text-accent' : 'text-mute'}`}><n.i size={22} aria-hidden />{SHORT[n.r] ?? n.l}</a>)}<button onClick={() => setMore(true)} className={`flex flex-col items-center justify-center gap-1 text-[.8rem] font-medium ${TABS.includes(route) ? 'text-mute' : 'text-accent'}`}><LayoutGrid size={22} aria-hidden />Plus</button></nav>
    {more && <Modal title="Toutes les rubriques" onClose={() => setMore(false)}><div className="grid grid-cols-2 gap-2">{NAV.filter(n => !TABS.includes(n.r)).map(n => <button key={n.r} className="flex min-h-16 items-center gap-3 rounded-2xl bg-up px-4 text-left font-medium" onClick={() => { go(n.r); setMore(false) }}><n.i size={20} className="flex-none text-accent" aria-hidden />{n.l}</button>)}</div></Modal>}
    <Toasts />
  </div>
}
