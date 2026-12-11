// "Videito" de cómo se hace cada ejercicio: una animación de vectores (no un video), así
// funciona sin internet, pesa nada y sirve también para los ejercicios que crees tú.
import { useEffect, useId, useMemo, useReducer, useRef, useState, type ReactNode } from 'react'
import { Maximize2, Pause, Play } from 'lucide-react'
import type { Exercise } from '../db/types'
import { demoFor, type Demo, type Phase, type Tempo } from '../demo/patterns'
import { drawFrame, fitBox, lerpDeep, trackPoint, type Pad, type Paint, type Prim, type Vec } from '../demo/rig'
import { muscleLabel } from '../lib/labels'
import { tiktokUrl, youtubeUrl } from '../lib/links'
import { Sheet } from './ui'

const PAINT: Record<Paint, string> = {
  body: '#eef2f7',
  far: 'rgb(238 242 247 / 0.28)',
  prop: 'rgb(255 255 255 / 0.07)',
  propHi: 'rgb(255 255 255 / 0.17)',
  pad: '#5d6878',
  metal: 'rgb(203 213 225 / 0.42)',
  plate: '#8d9aad',
  hole: '#1a212c',
  cable: 'rgb(255 255 255 / 0.42)',
  hl: '#bef264',
  shadow: 'rgb(0 0 0 / 0.5)',
}
const HALO = '#0c1118'

const easeInOut = (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * t)

interface Clock { p: number; phase: Phase; rep: number; local: number; cycle: number }

function clockAt(ms: number, t: Tempo): Clock {
  const cycle = t.hold0 + t.up + t.hold1 + t.down
  const rep = Math.floor(ms / cycle)
  const local = ms - rep * cycle
  if (local < t.hold0) return { p: 0, phase: 'hold0', rep, local, cycle }
  if (local < t.hold0 + t.up) return { p: easeInOut((local - t.hold0) / t.up), phase: 'up', rep, local, cycle }
  if (local < t.hold0 + t.up + t.hold1) return { p: 1, phase: 'hold1', rep, local, cycle }
  return { p: 1 - easeInOut((local - t.hold0 - t.up - t.hold1) / t.down), phase: 'down', rep, local, cycle }
}

function useReducedMotion() {
  const [r, setR] = useState(() => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const m = matchMedia('(prefers-reduced-motion: reduce)')
    const on = () => setR(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return r
}

/** Reloj de la animación: avanza solo mientras se ve en pantalla y no está en pausa. */
function useDemoClock(active: boolean, start = 0) {
  const [, tick] = useReducer((x: number) => x + 1, 0)
  const c = useRef({ elapsed: start, last: 0 })
  useEffect(() => {
    if (!active) return
    let raf = 0
    const step = (ts: number) => {
      const s = c.current
      if (s.last) s.elapsed += Math.min(64, ts - s.last) // tras volver de otra app no salta
      s.last = ts
      tick()
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => { cancelAnimationFrame(raf); c.current.last = 0 }
  }, [active])
  return c.current.elapsed
}

function useInView<T extends Element>() {
  const ref = useRef<T>(null)
  const [inView, setInView] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') { setInView(true); return }
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { rootMargin: '40px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return [ref, inView] as const
}

// encuadre: la miniatura se acerca a la figura; la grande deja aire arriba (fase, rep) y abajo (línea de tiempo)
const FRAMING: Record<'thumb' | 'stage', { pad: Pad; minW: number }> = {
  thumb: { pad: { t: 7, r: 8, b: 5, l: 8 }, minW: 118 },
  stage: { pad: { t: 30, r: 16, b: 22, l: 16 }, minW: 160 },
}

function Prims({ prims, glowId, halo }: { prims: Prim[]; glowId: string; halo: boolean }) {
  const out: ReactNode[] = []
  prims.forEach((p, i) => {
    if (p.k === 'l') {
      const pts = p.pts.map((v) => `${v[0].toFixed(2)},${v[1].toFixed(2)}`).join(' ')
      if (p.c === 'hl') {
        out.push(<polyline key={`g${i}`} points={pts} stroke={PAINT.hl} strokeWidth={p.w + 5} opacity={(p.o ?? 1) * 0.55} filter={`url(#${glowId})`} />)
      } else if (halo && p.c === 'body' && p.w < 14) {
        out.push(<polyline key={`h${i}`} points={pts} stroke={HALO} strokeWidth={p.w + 3.2} />)
      }
      out.push(<polyline key={i} points={pts} stroke={PAINT[p.c]} strokeWidth={p.w} opacity={p.o} />)
    } else if (p.k === 'c') {
      if (p.f === 'hl') out.push(<circle key={`g${i}`} cx={p.c[0]} cy={p.c[1]} r={p.r + 3} fill={PAINT.hl} opacity={(p.o ?? 1) * 0.55} filter={`url(#${glowId})`} />)
      out.push(<circle key={i} cx={p.c[0]} cy={p.c[1]} r={p.r} fill={PAINT[p.f]} opacity={p.o} />)
    } else {
      out.push(<ellipse key={i} cx={p.c[0]} cy={p.c[1]} rx={p.rx} ry={p.ry} fill={PAINT[p.f]} opacity={p.o} />)
    }
  })
  return <>{out}</>
}

/** La escena animada. freeze: muestra una pose fija (0 = inicio, 1 = contracción). */
export function DemoCanvas({ demo, playing = true, freeze, detail = false, hud, framing = 'thumb' }: {
  demo: Demo
  framing?: 'thumb' | 'stage'
  playing?: boolean
  freeze?: number
  detail?: boolean // trayectoria + marcas (versión grande)
  hud?: (c: Clock) => ReactNode
}) {
  const uid = useId().replace(/:/g, '')
  const reduced = useReducedMotion()
  const [ref, inView] = useInView<HTMLDivElement>()
  const elapsed = useDemoClock(playing && inView && !reduced && freeze == null, demo.tempo.hold0 * 0.6)
  const c = clockAt(elapsed, demo.tempo)
  const still = reduced || freeze != null
  const p = freeze ?? (reduced ? 1 : c.p)

  const pose = lerpDeep(demo.A, demo.B, p)
  const far = demo.alt ? lerpDeep(demo.A, demo.B, 1 - p) : undefined
  // el músculo se enciende al trabajar: sube en la fase concéntrica, se mantiene al apretar
  const glow = still ? 0.9 : c.phase === 'down' ? 0.4 + 0.6 * p : 0.25 + 0.75 * p
  const prims = drawFrame(demo, pose, demo.muscle, glow, far)

  const path = useMemo(() => {
    if (!detail || demo.alt) return null
    const pts: Vec[] = []
    for (let i = 0; i <= 24; i++) {
      const v = trackPoint(demo, lerpDeep(demo.A, demo.B, i / 24))
      if (v) pts.push(v)
    }
    if (pts.length < 2) return null
    const len = pts.slice(1).reduce((a, v, i) => a + Math.hypot(v[0] - pts[i][0], v[1] - pts[i][1]), 0)
    return len < 14 ? null : pts
  }, [demo, detail])
  const dot = path ? trackPoint(demo, pose) : null
  const vb = useMemo(() => fitBox(demo, FRAMING[framing].pad, FRAMING[framing].minW).map((n) => n.toFixed(1)).join(' '), [demo, framing])
  const ghost = still && !demo.alt ? drawFrame(demo, demo.A, null, 0) : null

  return (
    <div ref={ref} className="relative h-full w-full">
      <svg viewBox={vb} className="block h-full w-full" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <defs>
          <filter id={uid} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3" /></filter>
          <radialGradient id={`${uid}-spot`} cx="50%" cy="38%" r="60%">
            <stop offset="0%" stopColor="rgb(190 242 100 / 0.10)" />
            <stop offset="100%" stopColor="rgb(190 242 100 / 0)" />
          </radialGradient>
          <linearGradient id={`${uid}-floor`} x1="0" x2="1">
            <stop offset="0%" stopColor="rgb(255 255 255 / 0)" />
            <stop offset="50%" stopColor="rgb(255 255 255 / 0.22)" />
            <stop offset="100%" stopColor="rgb(255 255 255 / 0)" />
          </linearGradient>
        </defs>
        <rect x="-100" y="-100" width="400" height="400" fill={`url(#${uid}-spot)`} />
        <line x1="-40" x2="240" y1="150.5" y2="150.5" stroke={`url(#${uid}-floor)`} strokeWidth="1.2" />
        {ghost && <g opacity="0.22"><Prims prims={ghost} glowId={uid} halo={false} /></g>}
        <Prims prims={prims} glowId={uid} halo />
        {path && (
          <>
            <polyline points={path.map((v) => v.join(',')).join(' ')} stroke="rgb(190 242 100 / 0.55)" strokeWidth="1.3" strokeDasharray="2.5 3.5" />
            <Arrow at={path[path.length - 1]} from={path[path.length - 3]} />
            <Arrow at={path[0]} from={path[2]} />
          </>
        )}
        {dot && !still && <circle cx={dot[0]} cy={dot[1]} r="3.4" fill="#bef264" stroke={HALO} strokeWidth="1.5" />}
      </svg>
      {hud?.(still ? { ...c, p, phase: 'hold1' } : c)}
    </div>
  )
}

function Arrow({ at, from }: { at: Vec; from: Vec }) {
  const a = Math.atan2(at[1] - from[1], at[0] - from[0])
  const s = 4.2
  const p1: Vec = [at[0] - s * Math.cos(a - 0.55), at[1] - s * Math.sin(a - 0.55)]
  const p2: Vec = [at[0] - s * Math.cos(a + 0.55), at[1] - s * Math.sin(a + 0.55)]
  return <polyline points={`${p1.join(',')} ${at.join(',')} ${p2.join(',')}`} stroke="rgb(190 242 100 / 0.75)" strokeWidth="1.4" />
}

type ExLike = Pick<Exercise, 'id' | 'name' | 'muscle' | 'equipment'>

/** Miniatura que va al costado del ejercicio; al tocarla se abre la versión grande. */
export function DemoThumb({ ex, onOpen, className = '' }: { ex: ExLike; onOpen: () => void; className?: string }) {
  const demo = useMemo(() => demoFor(ex), [ex])
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Ver cómo se hace: ${ex.name}`}
      className={`demo-thumb relative shrink-0 overflow-hidden rounded-[18px] border border-white/[0.09] bg-[radial-gradient(120%_100%_at_30%_0%,rgb(255_255_255/0.09),rgb(255_255_255/0.025))] shadow-[inset_0_1px_0_rgb(255_255_255/0.1)] ${className}`}
    >
      <DemoCanvas demo={demo} />
      <span className="absolute right-1.5 top-1.5 h-[22px] w-[22px] rounded-full bg-black/45 backdrop-blur-sm flex items-center justify-center text-white/85">
        <Maximize2 size={11} strokeWidth={2.6} />
      </span>
    </button>
  )
}

/** Animación grande con fase, repetición y línea de tiempo. Tocar = pausa. */
export function DemoStage({ ex }: { ex: ExLike }) {
  const demo = useMemo(() => demoFor(ex), [ex])
  const [paused, setPaused] = useState(false)
  const t = demo.tempo
  const segs: { ph: Phase; ms: number }[] = (['hold0', 'up', 'hold1', 'down'] as Phase[]).map((ph) => ({ ph, ms: t[ph] })).filter((s) => s.ms > 0)
  const total = segs.reduce((a, s) => a + s.ms, 0)
  const secs = (ms: number) => `${Math.round(ms / 100) / 10} s`.replace('.', ',')
  return (
    <div>
      <button
        type="button"
        onClick={() => setPaused((v) => !v)}
        aria-label={paused ? 'Reanudar animación' : 'Pausar animación'}
        className="no-press relative block w-full aspect-[5/4] overflow-hidden rounded-[26px] border border-white/[0.09] bg-[radial-gradient(130%_100%_at_30%_0%,rgb(255_255_255/0.09),rgb(255_255_255/0.02))] shadow-[inset_0_1px_0_rgb(255_255_255/0.12)]"
      >
        <DemoCanvas
          demo={demo}
          detail
          framing="stage"
          playing={!paused}
          hud={(c) => (
            <>
              <div className="absolute left-3 top-3 flex items-center gap-2">
                <span key={c.phase} className="demo-phase rounded-full bg-black/45 backdrop-blur-md border border-white/[0.1] px-3 py-1 text-[13px] font-semibold text-lime-200">
                  {demo.verbs[c.phase]}
                  {(c.phase === 'up' || c.phase === 'down') && t[c.phase] >= 900 ? <span className="text-white/55 font-medium"> · {secs(t[c.phase])}</span> : null}
                </span>
              </div>
              <div className="absolute right-3 top-3 rounded-full bg-black/45 backdrop-blur-md border border-white/[0.1] px-3 py-1 text-[13px] font-semibold num text-white/80">
                Rep {c.rep + 1}
              </div>
              {paused && (
                <span className="absolute inset-0 flex items-center justify-center">
                  <span className="h-14 w-14 rounded-full bg-black/50 backdrop-blur-md border border-white/15 flex items-center justify-center"><Play size={24} fill="currentColor" className="ml-0.5" /></span>
                </span>
              )}
              {/* línea de tiempo de cada repetición */}
              <div className="absolute inset-x-3 bottom-3">
                <div className="relative flex h-1.5 gap-[3px]">
                  {segs.map((s) => (
                    <span key={s.ph} style={{ flexGrow: s.ms }} className={`rounded-full ${s.ph === 'up' ? 'bg-lime-300/70' : s.ph === 'down' ? 'bg-sky-300/60' : 'bg-white/20'}`} />
                  ))}
                  <span className="absolute -top-[3px] h-3 w-[3px] rounded-full bg-white shadow-[0_0_8px_rgb(255_255_255/0.8)]" style={{ left: `calc(${(c.local / total) * 100}% - 1.5px)` }} />
                </div>
              </div>
            </>
          )}
        />
      </button>
      <div className="mt-2 flex items-center justify-between px-1 text-[12px] text-white/50">
        <span className="flex items-center gap-1.5"><span className="h-1.5 w-3 rounded-full bg-lime-300/70" /> {demo.verbs.up}{t.up >= 900 ? ` ${secs(t.up)}` : ''}</span>
        <span className="flex items-center gap-1.5"><span className="h-1.5 w-3 rounded-full bg-sky-300/60" /> {demo.verbs.down}{t.down >= 900 ? ` ${secs(t.down)}` : ''}</span>
        <span className="flex items-center gap-1">{paused ? <Play size={11} /> : <Pause size={11} />} toca para {paused ? 'seguir' : 'pausar'}</span>
      </div>
    </div>
  )
}

const EQUIP: Record<string, string> = { maquina: 'Máquina', polea: 'Polea', barra: 'Barra', mancuerna: 'Mancuernas', corporal: 'Peso corporal' }

/** Pasos clave numerados. */
export function DemoCues({ ex, tip }: { ex: ExLike; tip?: string }) {
  const demo = useMemo(() => demoFor(ex), [ex])
  return (
    <div>
      <div className="flex flex-wrap gap-1.5">
        <span className="rounded-full border border-lime-300/25 bg-lime-300/[0.12] px-2.5 py-1 text-[12px] font-semibold text-lime-200">{muscleLabel(ex.muscle)}</span>
        <span className="rounded-full border border-white/[0.08] bg-white/[0.07] px-2.5 py-1 text-[12px] font-semibold text-white/75">{EQUIP[ex.equipment] ?? ex.equipment}</span>
      </div>
      <ol className="mt-3 space-y-2.5">
        {demo.cues.map((c, i) => (
          <li key={i} className="flex gap-3 text-[15px] leading-snug text-white/85">
            <span className="mt-[1px] h-6 w-6 shrink-0 rounded-full bg-white/[0.09] text-[13px] num font-semibold flex items-center justify-center text-white/70">{i + 1}</span>
            <span>{c}</span>
          </li>
        ))}
      </ol>
      {tip && <p className="mt-3 rounded-2xl bg-white/[0.05] border border-white/[0.07] px-3 py-2.5 text-[14px] text-white/75">💡 {tip}</p>}
    </div>
  )
}

/** Hoja con la animación grande, los pasos y los videos reales. */
export function DemoSheet({ ex, open, onClose, tip }: { ex: (ExLike & Pick<Exercise, 'tiktokQuery' | 'youtubeQuery'>) | null; open: boolean; onClose: () => void; tip?: string }) {
  return (
    <Sheet open={open && !!ex} onClose={onClose} title={ex?.name ?? ''}>
      {ex && (
        <div className="pb-2">
          <DemoStage ex={ex} />
          <div className="mt-4"><DemoCues ex={ex} tip={tip} /></div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <a href={tiktokUrl(ex.tiktokQuery)} target="_blank" rel="noreferrer" className="min-h-[46px] rounded-full bg-white/[0.07] border border-white/[0.07] flex items-center justify-center gap-1.5 text-[15px] active:bg-white/[0.14]"><Play size={14} fill="currentColor" /> TikTok</a>
            <a href={youtubeUrl(ex.youtubeQuery || ex.tiktokQuery)} target="_blank" rel="noreferrer" className="min-h-[46px] rounded-full bg-white/[0.07] border border-white/[0.07] flex items-center justify-center gap-1.5 text-[15px] active:bg-white/[0.14]"><Play size={14} fill="currentColor" /> YouTube</a>
          </div>
        </div>
      )}
    </Sheet>
  )
}
