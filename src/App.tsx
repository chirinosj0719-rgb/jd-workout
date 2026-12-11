import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { ChartColumn, Dumbbell, Footprints, House, LayoutGrid, type LucideIcon } from 'lucide-react'
import { ensureSeed, requestPersist } from './db/db'
import { NavContext, type Route, type Tab } from './lib/nav'
import { useSettings } from './lib/hooks'
import { RestBar, TimerProvider } from './lib/timer'
import { ErrorBoundary } from './components/ErrorBoundary'
import { getActiveSession } from './lib/sessions'
import Today from './screens/Today'
import SessionScreen from './screens/Session'
import RoutineScreen from './screens/Routine'
const ProgressScreen = lazy(() => import('./screens/Progress'))
import MoreScreen from './screens/More'
const RunScreen = lazy(() => import('./screens/Run'))
const ExerciseDetail = lazy(() => import('./screens/ExerciseDetail'))
// pantallas de uso ocasional: se cargan al abrirlas (la app arranca más rápido)
const VideosScreen = lazy(() => import('./screens/Videos'))
const EditRoutine = lazy(() => import('./screens/EditRoutine').then((m) => ({ default: m.EditRoutine })))
const EditDay = lazy(() => import('./screens/EditRoutine').then((m) => ({ default: m.EditDay })))
const BackupScreen = lazy(() => import('./screens/Backup'))
const SettingsScreen = lazy(() => import('./screens/Settings'))
const GuideScreen = lazy(() => import('./screens/Guide'))
const HistoryScreen = lazy(() => import('./screens/History'))
const SessionDetail = lazy(() => import('./screens/SessionDetail'))

const TABS: { id: Tab; label: string; icon: LucideIcon }[] = [
  { id: 'hoy', label: 'Hoy', icon: House },
  { id: 'rutina', label: 'Rutina', icon: Dumbbell },
  { id: 'correr', label: 'Correr', icon: Footprints },
  { id: 'progreso', label: 'Progreso', icon: ChartColumn },
  { id: 'mas', label: 'Más', icon: LayoutGrid },
]

const TAB_KEY = 'jd-tab'

export default function App() {
  const [ready, setReady] = useState(false)
  // vuelve a la última pestaña solo si saliste hace poco (ej. fuiste a TikTok y regresaste)
  const [tab, setTabState] = useState<Tab>(() => {
    const at = Number(localStorage.getItem(TAB_KEY + '-at') || 0)
    const saved = localStorage.getItem(TAB_KEY) as Tab | null
    // una pestaña que ya no existe (ej. la vieja "comida") vuelve a Hoy
    return Date.now() - at < 10 * 60_000 && saved && TABS.some((t) => t.id === saved) ? saved : 'hoy'
  })
  const [stack, setStack] = useState<Route[]>([])
  const settings = useSettings()
  // dirección de la transición: entrar a una pantalla desliza desde la derecha, volver desde la izquierda
  // (se decide solo cuando cambia la pantalla, así un re-render no repite la animación)
  const screenKey = `${tab}-${stack.length}-${stack[stack.length - 1]?.name ?? ''}`
  const animRef = useRef({ key: '', depth: 0, cls: '' })
  if (animRef.current.key !== screenKey) {
    const d = animRef.current.depth
    const cls = !animRef.current.key ? '' : stack.length > d ? 'animate-push-in' : stack.length < d ? 'animate-pop-in' : 'animate-screen-in'
    animRef.current = { key: screenKey, depth: stack.length, cls }
  }
  const anim = animRef.current.cls

  useEffect(() => {
    void (async () => {
      await ensureSeed()
      void requestPersist()
      // si cerraste la app a mitad de sesión, vuelves directo a ella
      const act = await getActiveSession()
      if (act && Date.now() - act.startedAt < 12 * 3600_000) setStack([{ name: 'session', id: act.id }])
      setReady(true)
    })()
  }, [])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [tab, stack.length])

  useEffect(() => {
    const mark = () => localStorage.setItem(TAB_KEY + '-at', String(Date.now()))
    mark()
    document.addEventListener('visibilitychange', mark)
    window.addEventListener('pagehide', mark)
    return () => { document.removeEventListener('visibilitychange', mark); window.removeEventListener('pagehide', mark) }
  }, [])

  const setTab = (t: Tab) => {
    setStack([])
    setTabState(t)
    localStorage.setItem(TAB_KEY, t)
  }
  const nav = {
    tab,
    setTab,
    push: (r: Route) => setStack((s) => [...s, r]),
    pop: () => setStack((s) => s.slice(0, -1)),
    replace: (r: Route) => setStack((s) => [...s.slice(0, -1), r]),
  }

  if (!ready) return <div className="min-h-dvh flex items-center justify-center text-white/40">Cargando…</div>

  const top = stack[stack.length - 1]
  const showTabs = !top

  return (
    <NavContext.Provider value={nav}>
      <TimerProvider sound={settings?.sound ?? true} vibration={settings?.vibrate ?? true}>
        <main className="mx-auto max-w-xl min-h-dvh" style={showTabs ? { paddingBottom: 'calc(env(safe-area-inset-bottom) + 24px)' } : undefined}>
          <ErrorBoundary key={`${tab}-${stack.length}`} onReset={() => setTab('hoy')}>
            <Suspense fallback={<div className="min-h-[50dvh]" />}>
              <div key={screenKey} className={anim}>
                {top ? <RouteView r={top} /> : <TabView tab={tab} />}
              </div>
            </Suspense>
          </ErrorBoundary>
        </main>
        <RestBar bottomOffset={showTabs ? 82 : 0} />
        {showTabs && (
          <nav className="fixed inset-x-0 z-30 px-3 pointer-events-none" style={{ bottom: 'calc(env(safe-area-inset-bottom) + 8px)' }}>
            <div className="pointer-events-auto relative mx-auto max-w-md grid grid-cols-5 p-1.5 rounded-full glass-chrome rim">
              {/* lente de vidrio que se desliza a la pestaña activa */}
              <div
                className="tab-lens absolute top-1.5 bottom-1.5 left-1.5 rounded-full bg-white/[0.13] border border-white/[0.12] shadow-[inset_0_1px_0_rgb(255_255_255/0.28),0_4px_14px_-4px_rgb(0_0_0/0.5)]"
                style={{ width: 'calc((100% - 12px) / 5)', transform: `translateX(${TABS.findIndex((t) => t.id === tab) * 100}%)` }}
              />
              {TABS.map((t) => {
                const on = tab === t.id
                const Icon = t.icon
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    aria-current={on ? 'page' : undefined}
                    className={`tab-btn relative z-10 h-[54px] rounded-full flex flex-col items-center justify-center gap-0.5 ${on ? 'text-lime-300' : 'text-white/55'}`}
                  >
                    <Icon className="tab-icon" size={22} strokeWidth={on ? 2.4 : 2} />
                    <span className="text-[11px] font-semibold tracking-tight">{t.label}</span>
                  </button>
                )
              })}
            </div>
          </nav>
        )}
      </TimerProvider>
    </NavContext.Provider>
  )
}

function TabView({ tab }: { tab: Tab }) {
  switch (tab) {
    case 'hoy': return <Today />
    case 'rutina': return <RoutineScreen />
    case 'correr': return <RunScreen asTab />
    case 'progreso': return <ProgressScreen />
    case 'mas': return <MoreScreen />
  }
}

function RouteView({ r }: { r: Route }) {
  switch (r.name) {
    case 'session': return <SessionScreen key={r.id} id={r.id} />
    case 'run': return <RunScreen />
    case 'videos': return <VideosScreen />
    case 'editRoutine': return <EditRoutine />
    case 'editDay': return <EditDay dayId={r.dayId} />
    case 'backup': return <BackupScreen />
    case 'settings': return <SettingsScreen />
    case 'exercise': return <ExerciseDetail id={r.id} />
    case 'guide': return <GuideScreen />
    case 'history': return <HistoryScreen />
    case 'sessionDetail': return <SessionDetail id={r.id} />
  }
}
