// Temporizador de descanso global. Usa la hora de fin (no un contador), así sigue bien
// aunque cierres o bloquees el teléfono: al volver muestra el tiempo correcto.
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { beep, unlockAudio, vibrate } from './sound'

interface TimerState {
  endAt: number | null
  total: number
  label?: string
}

interface TimerApi extends TimerState {
  remaining: number // segundos
  finishedAt: number | null
  start: (sec: number, label?: string) => void
  add: (sec: number) => void
  stop: () => void
}

const KEY = 'jd-rest-timer'
const TimerContext = createContext<TimerApi>(null as unknown as TimerApi)
export const useRestTimer = () => useContext(TimerContext)

function load(): TimerState {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const s = JSON.parse(raw) as TimerState
      if (s.endAt && s.endAt > Date.now() - 5000) return s
    }
  } catch { /* nada */ }
  return { endAt: null, total: 0 }
}

export function TimerProvider({ children, sound, vibration }: { children: ReactNode; sound: boolean; vibration: boolean }) {
  const [st, setSt] = useState<TimerState>(load)
  const [now, setNow] = useState(Date.now())
  const [finishedAt, setFinishedAt] = useState<number | null>(null)
  const firedFor = useRef<number | null>(null)

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(st))
  }, [st])

  useEffect(() => {
    if (!st.endAt && !finishedAt) return
    const id = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(id)
  }, [st.endAt, finishedAt])

  useEffect(() => {
    if (st.endAt && now >= st.endAt && firedFor.current !== st.endAt) {
      firedFor.current = st.endAt
      if (sound) beep(3)
      if (vibration) vibrate([400, 150, 400])
      setFinishedAt(Date.now())
      setSt({ endAt: null, total: 0 })
    }
    if (finishedAt && now - finishedAt > 4000) setFinishedAt(null)
  }, [now, st.endAt, sound, vibration, finishedAt])

  const start = useCallback((sec: number, label?: string) => {
    unlockAudio()
    setFinishedAt(null)
    setSt({ endAt: Date.now() + sec * 1000, total: sec, label })
    setNow(Date.now())
  }, [])
  const add = useCallback((sec: number) => {
    setSt((s) => (s.endAt ? { ...s, endAt: Math.max(Date.now() + 1000, s.endAt + sec * 1000), total: Math.max(1, s.total + sec) } : s))
  }, [])
  const stop = useCallback(() => {
    setSt({ endAt: null, total: 0 })
    setFinishedAt(null)
  }, [])

  const remaining = st.endAt ? Math.max(0, Math.ceil((st.endAt - now) / 1000)) : 0
  return (
    <TimerContext.Provider value={{ ...st, remaining, finishedAt, start, add, stop }}>
      {children}
    </TimerContext.Provider>
  )
}

/** Barra flotante del descanso: aparece encima de la barra de navegación. */
export function RestBar({ bottomOffset = 0 }: { bottomOffset?: number }) {
  const t = useRestTimer()
  if (!t.endAt && !t.finishedAt) return null
  if (!t.endAt && t.finishedAt) {
    return (
      <div className="fixed left-2 right-2 z-40 rounded-2xl bg-lime-400 text-black p-3 text-center text-xl font-bold shadow-lg" style={{ bottom: `calc(${bottomOffset + 8}px + env(safe-area-inset-bottom))` }} onClick={t.stop}>
        ¡Descanso terminado! A la siguiente serie 💪
      </div>
    )
  }
  const m = Math.floor(t.remaining / 60)
  const s = t.remaining % 60
  const pct = t.total ? (t.remaining / t.total) * 100 : 0
  return (
    <div className="fixed left-2 right-2 z-40 rounded-2xl bg-neutral-800 border border-neutral-600 shadow-lg overflow-hidden" style={{ bottom: `calc(${bottomOffset + 8}px + env(safe-area-inset-bottom))` }}>
      <div className="h-1.5 bg-lime-400" style={{ width: `${pct}%` }} />
      <div className="flex items-center gap-2 p-2">
        <div className="flex-1 pl-2">
          <div className="text-xs text-neutral-400">Descanso{t.label ? ` · ${t.label}` : ''}</div>
          <div className="text-3xl font-bold tabular-nums">{m}:{String(s).padStart(2, '0')}</div>
        </div>
        <button type="button" className="h-12 w-14 rounded-xl bg-neutral-700 text-lg" onClick={() => t.add(-15)}>−15</button>
        <button type="button" className="h-12 w-14 rounded-xl bg-neutral-700 text-lg" onClick={() => t.add(15)}>+15</button>
        <button type="button" className="h-12 px-3 rounded-xl bg-neutral-600 text-lg" onClick={t.stop}>Saltar</button>
      </div>
    </div>
  )
}
