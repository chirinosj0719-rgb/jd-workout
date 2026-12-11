import { lazy, Suspense, useEffect, useState } from 'react'
import { ensureSeed, requestPersist } from './db/db'
import { NavContext, type Route, type Tab } from './lib/nav'
import { useSettings } from './lib/hooks'
import { RestBar, TimerProvider } from './lib/timer'
import { ErrorBoundary } from './components/ErrorBoundary'
import { getActiveSession } from './lib/sessions'
import Today from './screens/Today'
import SessionScreen from './screens/Session'
import RoutineScreen from './screens/Routine'
import FoodScreen from './screens/Food'
const ProgressScreen = lazy(() => import('./screens/Progress'))
import MoreScreen from './screens/More'
const RunScreen = lazy(() => import('./screens/Run'))
const BodyScreen = lazy(() => import('./screens/Body'))
import VideosScreen from './screens/Videos'
import { EditDay, EditRoutine } from './screens/EditRoutine'
import BackupScreen from './screens/Backup'
import SettingsScreen from './screens/Settings'
const ExerciseDetail = lazy(() => import('./screens/ExerciseDetail'))
import GuideScreen from './screens/Guide'
import HistoryScreen from './screens/History'
import SessionDetail from './screens/SessionDetail'

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'hoy', label: 'Hoy', icon: '🏠' },
  { id: 'rutina', label: 'Rutina', icon: '🏋️' },
  { id: 'comida', label: 'Comida', icon: '🍽️' },
  { id: 'progreso', label: 'Progreso', icon: '📈' },
  { id: 'mas', label: 'Más', icon: '☰' },
]

const TAB_KEY = 'jd-tab'

export default function App() {
  const [ready, setReady] = useState(false)
  // vuelve a la última pestaña solo si saliste hace poco (ej. fuiste a TikTok y regresaste)
  const [tab, setTabState] = useState<Tab>(() => {
    const at = Number(localStorage.getItem(TAB_KEY + '-at') || 0)
    return Date.now() - at < 10 * 60_000 ? ((localStorage.getItem(TAB_KEY) as Tab) || 'hoy') : 'hoy'
  })
  const [stack, setStack] = useState<Route[]>([])
  const settings = useSettings()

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

  if (!ready) return <div className="p-6 text-neutral-400">Cargando…</div>

  const top = stack[stack.length - 1]
  const showTabs = !top

  return (
    <NavContext.Provider value={nav}>
      <TimerProvider sound={settings?.sound ?? true} vibration={settings?.vibrate ?? true}>
        <main className="mx-auto max-w-xl min-h-screen">
          <ErrorBoundary key={`${tab}-${stack.length}`} onReset={() => setTab('hoy')}>
            <Suspense fallback={<div className="p-6 text-neutral-500">Cargando…</div>}>
              {top ? <RouteView r={top} /> : <TabView tab={tab} />}
            </Suspense>
          </ErrorBoundary>
        </main>
        <RestBar bottomOffset={showTabs ? 64 : 0} />
        {showTabs && (
          <nav className="fixed bottom-0 left-0 right-0 z-30 border-t border-neutral-800 bg-neutral-950/95 backdrop-blur pb-safe">
            <div className="mx-auto max-w-xl grid grid-cols-5">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`h-16 flex flex-col items-center justify-center gap-0.5 ${tab === t.id ? 'text-lime-400' : 'text-neutral-400'}`}
                >
                  <span className="text-xl leading-none">{t.icon}</span>
                  <span className="text-xs font-medium">{t.label}</span>
                </button>
              ))}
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
    case 'comida': return <FoodScreen />
    case 'progreso': return <ProgressScreen />
    case 'mas': return <MoreScreen />
  }
}

function RouteView({ r }: { r: Route }) {
  switch (r.name) {
    case 'session': return <SessionScreen key={r.id} id={r.id} />
    case 'run': return <RunScreen />
    case 'body': return <BodyScreen />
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
