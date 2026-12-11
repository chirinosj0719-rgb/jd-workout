// Correr: cronómetro con vueltas e intervalos trote/caminata, registro manual, historial y gráficos.
import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Bar as RBar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { db, uid } from '../db/db'
import type { Run } from '../db/types'
import { Btn, Card, Check, Empty, Field, Header, PageTitle, Section, Segmented, Stat, inputCls } from '../components/ui'
import { useNav } from '../lib/nav'
import { useNow, useSettings } from '../lib/hooks'
import { formatPace, pace, speedKmh } from '../lib/calc'
import { nextRunPlan } from '../lib/rules'
import { cap, fmtDuration, prettyDate, shortDate, weekStart, ymd } from '../lib/dates'
import { beep, keepAwake, unlockAudio, vibrate } from '../lib/sound'

interface Watch {
  startAt: number | null // momento en que arrancó el tramo actual
  acc: number // ms acumulados antes del tramo actual
  laps: number[] // ms totales al marcar cada vuelta
  trot: number
  walk: number
  intervals: boolean
}
const KEY = 'jd-run-watch'

function loadWatch(): Watch {
  try {
    const w = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (w) return w
  } catch { /* nada */ }
  return { startAt: null, acc: 0, laps: [], trot: 3, walk: 1, intervals: true }
}

export default function RunScreen({ asTab = false }: { asTab?: boolean }) {
  const nav = useNav()
  const runs = useLiveQuery(() => db.runs.toArray(), [])
  const [tab, setTab] = useState<'crono' | 'registrar' | 'historial'>('crono')
  const [prefill, setPrefill] = useState<Partial<Run> | null>(null)
  if (!runs) return null
  const plan = nextRunPlan(runs)
  const longest = runs.length ? Math.max(...runs.map((r) => r.durationMin || 0)) : 0
  return (
    <div className={asTab ? 'pb-28' : 'pb-24'}>
      {asTab ? <div className="px-3"><PageTitle title="Correr" /></div> : <Header title="Correr" onBack={nav.pop} />}
      <div className="p-3">
        <Segmented value={tab} onChange={setTab} options={[{ value: 'crono', label: 'Cronómetro' }, { value: 'registrar', label: 'Registrar' }, { value: 'historial', label: 'Historial' }]} />
        <div className="rounded-xl bg-neutral-900 border border-neutral-800 p-3 mt-3 text-sm">
          <b>Plan de hoy:</b> {plan.text} Hasta 1 h 30 min, a un ritmo en el que puedas hablar con frases cortas.
          <div className="mt-2 flex justify-between text-xs text-neutral-400"><span>Meta: 90 min seguidos</span><span>Tu más larga: {Math.round(longest)} min</span></div>
          <div className="mt-1 h-2 rounded-full bg-neutral-800 overflow-hidden"><div className="h-full bg-sky-400" style={{ width: `${Math.min(100, (longest / 90) * 100)}%` }} /></div>
        </div>
        {tab === 'crono' && <Stopwatch plan={plan} onSave={(p) => { setPrefill(p); setTab('registrar') }} />}
        {tab === 'registrar' && <RunForm key={JSON.stringify(prefill)} prefill={prefill} plan={plan} onSaved={() => { setPrefill(null); setTab('historial') }} />}
        {tab === 'historial' && <RunHistory runs={runs} />}
      </div>
    </div>
  )
}

function Stopwatch({ plan, onSave }: { plan: { trotMin: number; walkMin: number }; onSave: (p: Partial<Run>) => void }) {
  const settings = useSettings()
  const [w, setW] = useState<Watch>(() => {
    const l = loadWatch()
    if (!l.startAt && l.acc === 0 && plan.trotMin > 0) return { ...l, trot: plan.trotMin, walk: plan.walkMin }
    return l
  })
  const now = useNow(250)
  const running = w.startAt != null
  const elapsed = w.acc + (running ? now - (w.startAt as number) : 0)

  useEffect(() => localStorage.setItem(KEY, JSON.stringify(w)), [w])
  useEffect(() => {
    if (running) void keepAwake(true)
    return () => { void keepAwake(false) }
  }, [running])

  // fase de intervalo (trote/caminata)
  const cycle = (w.trot + w.walk) * 60_000
  const inCycle = cycle > 0 ? elapsed % cycle : 0
  const trotting = inCycle < w.trot * 60_000
  const phaseLeft = trotting ? w.trot * 60_000 - inCycle : cycle - inCycle
  const phaseId = cycle > 0 ? Math.floor(elapsed / cycle) * 2 + (trotting ? 0 : 1) : 0
  const lastPhase = useRef<number | null>(null)
  useEffect(() => {
    if (!running || !w.intervals || cycle === 0) { lastPhase.current = null; return }
    if (lastPhase.current != null && phaseId > lastPhase.current) {
      if (settings?.sound !== false) beep(trotting ? 2 : 1, trotting ? 990 : 660)
      if (settings?.vibrate !== false) vibrate(300)
    }
    lastPhase.current = phaseId
  }, [phaseId, trotting, running, w.intervals, cycle, settings])

  const start = () => { unlockAudio(); setW({ ...w, startAt: Date.now() }) }
  const pause = () => setW({ ...w, acc: elapsed, startAt: null })
  const lap = () => setW({ ...w, laps: [...w.laps, elapsed] })
  const reset = () => { if (confirm('¿Reiniciar el cronómetro?')) setW({ ...w, startAt: null, acc: 0, laps: [] }) }
  const finish = () => {
    const min = Math.round((elapsed / 60000) * 10) / 10
    const laps = w.laps.map((t, i) => t - (w.laps[i - 1] ?? 0))
    onSave({ durationMin: min, laps, alternated: w.intervals, trotMin: w.intervals ? w.trot : undefined, walkMin: w.intervals ? w.walk : undefined })
    setW({ ...w, startAt: null, acc: 0, laps: [] })
  }

  return (
    <div className="mt-3">
      <div className="text-center py-4">
        <div className="text-[64px] leading-none font-semibold num tracking-[-0.04em] drop-shadow-[0_0_24px_rgb(56_189_248/0.35)]">{fmtDuration(elapsed / 1000)}</div>
        {w.intervals && cycle > 0 && (elapsed > 0 || running) && (
          <div className={`mt-3 rounded-2xl p-3 text-2xl font-bold ${trotting ? 'bg-lime-400 text-black' : 'bg-sky-600 text-white'}`}>
            {trotting ? '🏃 TROTA' : '🚶 CAMINA'} · {fmtDuration(phaseLeft / 1000)}
          </div>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {running ? <Btn variant="secondary" onClick={pause}>⏸ Pausa</Btn> : <Btn variant="primary" onClick={start}>{elapsed > 0 ? '▶ Seguir' : '▶ Empezar'}</Btn>}
        <Btn onClick={lap} disabled={!running}>⏱ Vuelta</Btn>
        <Btn variant="ghost" onClick={reset} disabled={elapsed === 0}>Reiniciar</Btn>
        <Btn variant="success" onClick={finish} disabled={elapsed < 5000}>Terminar y guardar</Btn>
      </div>
      <Card className="mt-3">
        <Check label="Alternar trote y caminata" checked={w.intervals} onChange={(v) => setW({ ...w, intervals: v })} />
        {w.intervals && (
          <div className="grid grid-cols-2 gap-2 mt-2">
            <Field label="Trote (min)"><input className={inputCls} inputMode="numeric" value={w.trot} onChange={(e) => setW({ ...w, trot: Math.max(1, Number(e.target.value) || 1) })} /></Field>
            <Field label="Caminata (min)"><input className={inputCls} inputMode="numeric" value={w.walk} onChange={(e) => setW({ ...w, walk: Math.max(0, Number(e.target.value) || 0) })} /></Field>
          </div>
        )}
        <p className="text-xs text-neutral-500 mt-1">El tiempo se calcula con la hora de inicio, así que sigue bien aunque bloquees el teléfono. Los pitidos de cambio solo suenan con la app abierta: la pantalla se mantiene encendida mientras corre.</p>
      </Card>
      {w.laps.length > 0 && (
        <Section title="Vueltas">
          <Card>
            <ol className="space-y-1 tabular-nums">
              {w.laps.map((t, i) => (
                <li key={i} className="flex justify-between"><span>Vuelta {i + 1}</span><span>{fmtDuration((t - (w.laps[i - 1] ?? 0)) / 1000)} <span className="text-neutral-500">({fmtDuration(t / 1000)})</span></span></li>
              ))}
            </ol>
          </Card>
        </Section>
      )}
    </div>
  )
}

function RunForm({ prefill, plan, onSaved }: { prefill: Partial<Run> | null; plan: { trotMin: number; walkMin: number }; onSaved: () => void }) {
  const [date, setDate] = useState(ymd())
  const [dur, setDur] = useState(prefill?.durationMin != null ? String(prefill.durationMin) : '')
  const [km, setKm] = useState('')
  const [alt, setAlt] = useState(prefill?.alternated ?? plan.trotMin > 0)
  const [trot, setTrot] = useState(String(prefill?.trotMin ?? (plan.trotMin || 3)))
  const [walk, setWalk] = useState(String(prefill?.walkMin ?? (plan.walkMin || 1)))
  const [feeling, setFeeling] = useState<number | undefined>()
  const [notes, setNotes] = useState('')
  const d = Number(dur.replace(',', '.'))
  const k = Number(km.replace(',', '.'))
  const p = pace(d, k)
  const save = async () => {
    await db.runs.put({
      id: uid(), date, durationMin: d, distanceKm: k, alternated: alt,
      trotMin: alt ? Number(trot) || undefined : undefined, walkMin: alt ? Number(walk) || undefined : undefined,
      feeling, laps: prefill?.laps, notes: notes || undefined, createdAt: Date.now(),
    })
    onSaved()
  }
  return (
    <div className="mt-3">
      <Field label="Fecha"><input type="date" className={inputCls} value={date} max={ymd()} onChange={(e) => setDate(e.target.value)} /></Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Duración (min)"><input className={inputCls} inputMode="decimal" value={dur} onChange={(e) => setDur(e.target.value)} placeholder="45" /></Field>
        <Field label="Distancia (km)" hint="Del reloj, Strava o el mapa."><input className={inputCls} inputMode="decimal" value={km} onChange={(e) => setKm(e.target.value)} placeholder="5.2" /></Field>
      </div>
      <div className="grid grid-cols-2 gap-2 mb-3">
        <Stat label="Ritmo" value={`${formatPace(p)}`} sub="min/km" />
        <Stat label="Velocidad" value={speedKmh(d, k) ? (speedKmh(d, k) as number).toFixed(1) : '–'} sub="km/h" />
      </div>
      <Check label="Alterné trote y caminata" checked={alt} onChange={setAlt} />
      {alt && (
        <div className="grid grid-cols-2 gap-2 mt-2">
          <Field label="Trote (min)"><input className={inputCls} inputMode="numeric" value={trot} onChange={(e) => setTrot(e.target.value)} /></Field>
          <Field label="Caminata (min)"><input className={inputCls} inputMode="numeric" value={walk} onChange={(e) => setWalk(e.target.value)} /></Field>
        </div>
      )}
      <div className="my-3">
        <div className="text-sm text-neutral-400 mb-1">¿Cómo te sentiste? (sirve para el plan de la próxima)</div>
        <div className="grid grid-cols-5 gap-2">
          {['😫', '😕', '😐', '🙂', '💪'].map((e, i) => (
            <button key={i} type="button" onClick={() => setFeeling(i + 1)} className={`h-12 rounded-xl text-2xl ${feeling === i + 1 ? 'bg-lime-400' : 'bg-neutral-800'}`}>{e}</button>
          ))}
        </div>
      </div>
      <Field label="Notas"><textarea className={`${inputCls} py-2 min-h-[64px]`} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
      <Btn variant="primary" className="w-full" disabled={!(d > 0)} onClick={save}>Guardar carrera</Btn>
    </div>
  )
}

function RunHistory({ runs }: { runs: Run[] }) {
  if (runs.length === 0) return <div className="mt-3"><Empty>Aún no registras carreras.</Empty></div>
  const sorted = [...runs].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt)
  const byWeek = new Map<string, { km: number; min: number }>()
  for (const r of runs) {
    const w = weekStart(r.date)
    const cur = byWeek.get(w) ?? { km: 0, min: 0 }
    byWeek.set(w, { km: cur.km + (r.distanceKm || 0), min: cur.min + (r.durationMin || 0) })
  }
  const weekly = [...byWeek.entries()].sort(([a], [b]) => a.localeCompare(b)).slice(-12).map(([w, v]) => ({
    semana: shortDate(w), km: Math.round(v.km * 10) / 10, ritmo: v.km > 0 ? Math.round((v.min / v.km) * 100) / 100 : null,
  }))
  const total = runs.reduce((a, r) => a + (r.distanceKm || 0), 0)
  const best = runs.filter((r) => r.distanceKm > 0).map((r) => pace(r.durationMin, r.distanceKm) as number).sort((a, b) => a - b)[0]
  const longest = Math.max(...runs.map((r) => r.durationMin))
  return (
    <div className="mt-3">
      <div className="grid grid-cols-3 gap-2">
        <Stat label="Total" value={`${total.toFixed(1)}`} sub="km" />
        <Stat label="Mejor ritmo" value={formatPace(best ?? null)} sub="min/km" />
        <Stat label="Más larga" value={`${Math.round(longest)}`} sub="min" />
      </div>
      <Section title="Km por semana">
        <Card className="h-52 p-2">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={weekly}><CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} /><XAxis dataKey="semana" stroke="rgba(255,255,255,0.4)" tickLine={false} axisLine={false} fontSize={12} /><YAxis stroke="rgba(255,255,255,0.4)" tickLine={false} axisLine={false} fontSize={12} width={28} /><Tooltip contentStyle={{ background: 'rgba(22,25,31,0.85)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 14, backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)' }} /><RBar isAnimationActive={false} dataKey="km" fill="#a3e635" radius={[4, 4, 0, 0]} /></BarChart>
          </ResponsiveContainer>
        </Card>
      </Section>
      <Section title="Ritmo semanal (min/km, más bajo es mejor)">
        <Card className="h-52 p-2">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={weekly}><CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} /><XAxis dataKey="semana" stroke="rgba(255,255,255,0.4)" tickLine={false} axisLine={false} fontSize={12} /><YAxis stroke="rgba(255,255,255,0.4)" tickLine={false} axisLine={false} fontSize={12} width={32} reversed domain={['auto', 'auto']} tickFormatter={(v) => formatPace(v)} /><Tooltip contentStyle={{ background: 'rgba(22,25,31,0.85)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 14, backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)' }} formatter={(v) => formatPace(Number(v))} /><Line isAnimationActive={false} dataKey="ritmo" stroke="#38bdf8" strokeWidth={2} dot connectNulls /></LineChart>
          </ResponsiveContainer>
        </Card>
      </Section>
      <Section title="Carreras">
        <div className="space-y-2">
          {sorted.map((r) => (
            <Card key={r.id}>
              <div className="flex justify-between">
                <div>
                  <div className="font-semibold">{cap(prettyDate(r.date))}</div>
                  <div className="text-sm text-neutral-400">{r.distanceKm} km · {r.durationMin} min · {formatPace(pace(r.durationMin, r.distanceKm))} min/km</div>
                  <div className="text-xs text-neutral-500">{r.alternated ? `Trote/caminata ${r.trotMin ?? '?'}/${r.walkMin ?? '?'}` : 'Continuo'}{r.feeling ? ` · ${['😫', '😕', '😐', '🙂', '💪'][r.feeling - 1]}` : ''}{r.laps?.length ? ` · ${r.laps.length} vueltas` : ''}</div>
                  {r.notes && <div className="text-xs text-neutral-400 mt-1">📝 {r.notes}</div>}
                </div>
                <button type="button" className="h-10 w-10 rounded-lg bg-neutral-800 text-neutral-400" onClick={() => { if (confirm('¿Borrar esta carrera?')) void db.runs.delete(r.id) }}>🗑</button>
              </div>
            </Card>
          ))}
        </div>
      </Section>
    </div>
  )
}
