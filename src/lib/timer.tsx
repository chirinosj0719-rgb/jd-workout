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

/** Cápsula flotante del descanso: anillo que se vacía, números grandes y ±15 s. */
export function RestBar({ bottomOffset = 0 }: { bottomOffset?: number }) {
  const t = useRestTimer()
  if (!t.endAt && !t.finishedAt) return null
  const pos = { bottom: `calc(${bottomOffset + 8}px + env(safe-area-inset-bottom))` }
  if (!t.endAt && t.finishedAt) {
    return (
      <div className="fixed inset-x-3 z-40 mx-auto max-w-md" style={pos}>
        <button type="button" onClick={t.stop} className="liquid-lime animate-ring-pulse w-full rounded-full px-5 py-4 text-center text-lg font-bold">
          ¡Descanso terminado! A la siguiente serie
        </button>
      </div>
    )
  }
  const m = Math.floor(t.remaining / 60)
  const s = t.remaining % 60
  const frac = t.total ? t.remaining / t.total : 0
  const size = 52
  const r = (size - 6) / 2
  const c = 2 * Math.PI * r
  const low = t.remaining <= 10
  const pill = 'h-11 min-w-[52px] px-3 rounded-full bg-white/[0.09] border border-white/[0.08] text-[15px] font-semibold num active:bg-white/[0.16]'
  return (
    <div className="fixed inset-x-3 z-40 mx-auto max-w-md animate-rise" style={pos}>
      <div className="glass-chrome rim rounded-full flex items-center gap-2 p-1.5 pr-2">
        <div className="relative shrink-0" style={{ width: size, height: size }}>
          <svg width={size} height={size} className="-rotate-90">
            <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgb(255 255 255 / 0.1)" strokeWidth={5} />
            <circle
              cx={size / 2} cy={size / 2} r={r} fill="none" stroke={low ? '#fbbf24' : '#a3e635'} strokeWidth={5} strokeLinecap="round"
              strokeDasharray={c} strokeDashoffset={c * (1 - frac)}
              style={{ transition: 'stroke-dashoffset 260ms linear, stroke 300ms ease' }}
            />
          </svg>
        </div>
        <div className="flex-1 min-w-0 leading-none">
          <div className={`text-[28px] font-semibold num ${low ? 'text-amber-300' : ''}`}>{m}:{String(s).padStart(2, '0')}</div>
          <div className="text-[11px] text-white/50 truncate mt-1">Descanso{t.label ? ` · ${t.label}` : ''}</div>
        </div>
        <button type="button" className={pill} onClick={() => t.add(-15)} aria-label="Restar 15 segundos">−15</button>
        <button type="button" className={pill} onClick={() => t.add(15)} aria-label="Sumar 15 segundos">+15</button>
        <button type="button" className="h-11 px-4 rounded-full bg-white/[0.16] border border-white/[0.12] text-[15px] font-semibold active:bg-white/25" onClick={t.stop}>Saltar</button>
      </div>
    </div>
  )
}
