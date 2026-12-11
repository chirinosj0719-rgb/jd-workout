// Progreso: resumen semanal y mensual, calendario con racha, series por músculo y ejercicios.
import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Bar as RBar, BarChart, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { db } from '../db/db'
import type { DayLog, Exercise, Meal, Muscle, RoutineDay, RoutineItem, Run, Session } from '../db/types'
import { Bar, Btn, Card, Chip, Empty, PageTitle, Section, Segmented, Stat } from '../components/ui'
import { ChevronLeft, ChevronRight, Flame } from 'lucide-react'
import { InsightsView, SummaryView } from '../components/Summary'
import { useNav } from '../lib/nav'
import { useProteinTarget, useSettings, useToday } from '../lib/hooks'
import { exerciseHistory, fmtKg, proteinFromMeals, sessionDoneSets, sessionVolume } from '../lib/calc'
import { isStagnant, recompVerdict } from '../lib/rules'
import { dayStatus, findPRs, insights, monthRange, periodSummary, personalRecords, setsPerMuscle, weekCompleted, weekRange, weekStreak, type DayStatus } from '../lib/stats'
import { addDays, cap, monthName, parseYmd, shortDate, weekStart } from '../lib/dates'
import { muscleLabel } from '../lib/labels'

type View = 'semana' | 'mes' | 'calendario' | 'ejercicios'

export default function ProgressScreen() {
  const nav = useNav()
  const today = useToday()
  const settings = useSettings()
  const target = useProteinTarget()
  const sessions = useLiveQuery(() => db.sessions.where('status').equals('done').toArray(), [])
  const runs = useLiveQuery(() => db.runs.toArray(), [])
  const meals = useLiveQuery(() => db.meals.toArray(), [])
  const logs = useLiveQuery(() => db.dayLogs.toArray(), [])
  const body = useLiveQuery(() => db.body.toArray(), [])
  const exercises = useLiveQuery(() => db.exercises.toArray(), [])
  const days = useLiveQuery(() => db.days.toArray(), [])
  const items = useLiveQuery(() => db.items.toArray(), [])
  const [view, setView] = useState<View>(() => (localStorage.getItem('jd-progress-view') as View) || 'semana')
  const [anchor, setAnchor] = useState(today)
  const exMap = useMemo(() => new Map((exercises ?? []).map((e) => [e.id, e])), [exercises])
  const allPRs = useMemo(() => (sessions ? findPRs(sessions) : []), [sessions])

  if (!settings || !target || !sessions || !runs || !meals || !logs || !body || !exercises || !days || !items) return null
  const data = { sessions, runs, meals, dayLogs: logs, body }
  const pick = (v: View) => { setView(v); setAnchor(today); localStorage.setItem('jd-progress-view', v) }
  const streak = weekStreak(sessions, runs, today, settings.gymTarget, settings.runTarget)

  return (
    <div className="px-3 pb-32">
      <PageTitle title="Progreso" right={<div className="pb-1"><Chip tone="lime"><Flame size={14} strokeWidth={2.4} /> {streak} sem. seguidas</Chip></div>} />
      <RecompCard v={recompVerdict(body, sessions, today)} />
      <div className="mt-3">
        <Segmented value={view} onChange={pick} options={[{ value: 'semana', label: 'Semana' }, { value: 'mes', label: 'Mes' }, { value: 'calendario', label: 'Calendario' }, { value: 'ejercicios', label: 'Ejercicios' }]} />
      </div>

      {view === 'semana' && (() => {
        const [from, to] = weekRange(anchor)
        const sum = periodSummary(data, from, to, allPRs)
        const weekSessions = sessions.filter((s) => s.date >= from && s.date <= to)
        const muscles = setsPerMuscle(weekSessions, exMap)
        const planned = plannedPerMuscle(days, items, exMap)
        const gymDays = new Set(weekSessions.map((s) => s.date)).size
        const runCount = runs.filter((r) => r.date >= from && r.date <= to).length
        const done = weekCompleted(sessions, runs, from, settings.gymTarget, settings.runTarget)
        return (
          <>
            <PeriodNav label={`Semana del ${shortDate(from)} al ${shortDate(to)}`} onPrev={() => setAnchor(addDays(from, -7))} onNext={() => setAnchor(addDays(from, 7))} canNext={to < today} />
            <Card>
              <div className="flex justify-between items-center mb-2">
                <span className="font-semibold">{done ? '✅ Semana cumplida' : 'Meta de la semana'}</span>
                <span className="text-sm text-neutral-400">pesas {gymDays}/{settings.gymTarget} · correr {runCount}/{settings.runTarget}</span>
              </div>
              <Bar value={Math.min(gymDays, settings.gymTarget) + Math.min(runCount, settings.runTarget)} max={settings.gymTarget + settings.runTarget} color={done ? 'bg-emerald-500' : 'bg-lime-400'} />
            </Card>
            <Card className="mt-3"><SummaryView sum={sum} exMap={exMap} proteinMin={target.min} /></Card>
            <InsightsView items={insights(data, from, to, { exName: (id) => exMap.get(id)?.name ?? id, proteinMin: target.min, plannedPerMuscle: to < today ? planned : {}, exMap, weeks: 1, creatineId: 'creatina' })} />
            <Section title="Series por músculo (hechas / plan)">
              <Card>
                <div className="space-y-2">
                  {(Object.keys(planned) as Muscle[]).map((m) => (
                    <div key={m}>
                      <div className="flex justify-between text-sm"><span>{cap(muscleLabel(m))}</span><span className="tabular-nums text-neutral-400">{muscles[m] ?? 0} / {planned[m]}</span></div>
                      <Bar value={muscles[m] ?? 0} max={planned[m] ?? 1} color={(muscles[m] ?? 0) >= (planned[m] ?? 0) ? 'bg-emerald-500' : 'bg-lime-400'} />
                    </div>
                  ))}
                </div>
              </Card>
            </Section>
            <HabitsWeek logs={logs} from={from} to={to} habits={settings.habits} />
          </>
        )
      })()}

      {view === 'mes' && (() => {
        const [from, to] = monthRange(anchor)
        const sum = periodSummary(data, from, to, allPRs)
        const d = parseYmd(from)
        const plannedGym = countPlanned(days, from, to < today ? to : today, settings.startDate)
        const gymDays = new Set(sessions.filter((s) => s.date >= from && s.date <= to).map((s) => s.date)).size
        return (
          <>
            <PeriodNav label={`${cap(monthName(d.getMonth()))} ${d.getFullYear()}`} onPrev={() => setAnchor(addDays(from, -1))} onNext={() => setAnchor(addDays(to, 1))} canNext={to < today} />
            <div className="grid grid-cols-2 gap-2 mb-3">
              <Stat label="Cumplimiento de pesas" value={plannedGym ? `${Math.round((gymDays / plannedGym) * 100)}%` : '–'} sub={`${gymDays} de ${plannedGym} días planeados`} />
              <Stat label="Récords del mes" value={sum.prs.length} sub="peso o reps" />
            </div>
            <Card><SummaryView sum={sum} exMap={exMap} proteinMin={target.min} /></Card>
            <InsightsView items={insights(data, from, to < today ? to : today, { exName: (id) => exMap.get(id)?.name ?? id, proteinMin: target.min, plannedPerMuscle: to < today ? plannedPerMuscle(days, items, exMap) : {}, exMap, weeks: Math.max(1, Math.round(((parseYmd(to < today ? to : today).getTime() - parseYmd(from).getTime()) / 86400000 + 1) / 7)), creatineId: 'creatina' })} />
            <WeeklyCharts sessions={sessions} meals={meals} logs={logs} runs={runs} until={to < today ? to : today} proteinMin={target.min} />
          </>
        )
      })()}

      {view === 'calendario' && (
        <Calendar anchor={anchor} setAnchor={setAnchor} today={today} sessions={sessions} runs={runs} days={days} startDate={settings.startDate} onOpenSession={(id) => nav.push({ name: 'sessionDetail', id })} />
      )}

      {view === 'ejercicios' && <ExerciseList sessions={sessions} exMap={exMap} onOpen={(id) => nav.push({ name: 'exercise', id })} />}

      <Section title="Más">
        <div className="grid grid-cols-2 gap-2">
          <Btn onClick={() => nav.push({ name: 'body' })}>⚖️ Cuerpo</Btn>
          <Btn onClick={() => nav.push({ name: 'run' })}>🏃 Carreras</Btn>
          <Btn onClick={() => nav.push({ name: 'history' })}>📋 Todas las sesiones</Btn>
          <Btn onClick={() => nav.push({ name: 'videos' })}>⭐ Videos</Btn>
        </div>
      </Section>
    </div>
  )
}

function RecompCard({ v }: { v: ReturnType<typeof recompVerdict> }) {
  const tone = v.status === 'bien' ? 'border-emerald-600 bg-emerald-950/40' : v.status === 'faltan-datos' ? 'border-neutral-700 bg-neutral-900' : 'border-amber-600 bg-amber-950/30'
  return (
    <div className={`mt-3 rounded-2xl border p-4 ${tone}`}>
      <div className="text-xs uppercase tracking-wide text-neutral-400">¿Vas bien? · cintura vs. fuerza (últimas semanas)</div>
      <div className="text-lg font-bold mt-1">{v.title}</div>
      <div className="text-sm text-neutral-300 mt-1">{v.text}</div>
      {(v.waistChange != null || v.strengthPct != null) && (
        <div className="flex gap-4 text-sm mt-2 tabular-nums">
          <span>Cintura: <b>{v.waistChange != null ? `${v.waistChange > 0 ? '+' : ''}${v.waistChange} cm` : '–'}</b></span>
          <span>Fuerza: <b>{v.strengthPct != null ? `${v.strengthPct > 0 ? '+' : ''}${v.strengthPct}%` : '–'}</b></span>
        </div>
      )}
    </div>
  )
}

function PeriodNav({ label, onPrev, onNext, canNext }: { label: string; onPrev: () => void; onNext: () => void; canNext: boolean }) {
  return (
    <div className="flex items-center justify-between my-3">
      <button type="button" className="h-11 w-11 rounded-full bg-white/[0.08] border border-white/[0.08] flex items-center justify-center" aria-label="Anterior" onClick={onPrev}><ChevronLeft size={22} /></button>
      <div className="font-semibold">{label}</div>
      <button type="button" className="h-11 w-11 rounded-full bg-white/[0.08] border border-white/[0.08] flex items-center justify-center disabled:opacity-30" aria-label="Siguiente" disabled={!canNext} onClick={onNext}><ChevronRight size={22} /></button>
    </div>
  )
}

function plannedPerMuscle(days: RoutineDay[], items: RoutineItem[], exMap: Map<string, Exercise>): Partial<Record<Muscle, number>> {
  const out: Partial<Record<Muscle, number>> = {}
  const gymIds = new Set(days.filter((d) => d.type === 'gym' && d.weekday != null).map((d) => d.id))
  for (const it of items) {
    if (!gymIds.has(it.dayId)) continue
    const m = exMap.get(it.exerciseId)?.muscle
    if (m) out[m] = (out[m] ?? 0) + it.sets
  }
  return out
}

function countPlanned(days: RoutineDay[], from: string, to: string, startDate: string): number {
  let n = 0
  for (let d = from; d <= to; d = addDays(d, 1)) {
    if (d < startDate) continue
    const wd = parseYmd(d).getDay()
    if (days.some((x) => x.type === 'gym' && x.weekday === wd)) n++
  }
  return n
}

function HabitsWeek({ logs, from, to, habits }: { logs: DayLog[]; from: string; to: string; habits: { id: string; name: string }[] }) {
  const week = Array.from({ length: 7 }, (_, i) => addDays(from, i)).filter((d) => d <= to)
  return (
    <Section title="Hábitos de la semana">
      <Card>
        <div className="space-y-2">
          {habits.map((h) => {
            const n = week.filter((d) => logs.find((l) => l.date === d)?.habits[h.id]).length
            return (
              <div key={h.id}>
                <div className="flex justify-between text-sm"><span className="truncate pr-2">{h.name}</span><span className="tabular-nums text-neutral-400">{n}/7</span></div>
                <div className="flex gap-1 mt-1">
                  {week.map((d) => <span key={d} className={`h-3 flex-1 rounded ${logs.find((l) => l.date === d)?.habits[h.id] ? 'bg-emerald-500' : 'bg-neutral-800'}`} />)}
                </div>
              </div>
            )
          })}
        </div>
      </Card>
    </Section>
  )
}

function WeeklyCharts({ sessions, meals, logs, runs, until, proteinMin }: { sessions: Session[]; meals: Meal[]; logs: DayLog[]; runs: Run[]; until: string; proteinMin: number }) {
  const weeks = Array.from({ length: 8 }, (_, i) => weekStart(addDays(until, -7 * (7 - i))))
  const rows = weeks.map((w) => {
    const to = addDays(w, 6)
    const ses = sessions.filter((s) => s.date >= w && s.date <= to)
    const dates = Array.from({ length: 7 }, (_, i) => addDays(w, i))
    const prot = dates
      .map((d) => proteinFromMeals(meals.filter((m) => m.date === d), logs.find((l) => l.date === d)?.extraProtein ?? 0))
      .filter((g) => g > 0)
    return {
      semana: shortDate(w),
      series: ses.reduce((a, s) => a + sessionDoneSets(s), 0),
      volumen: Math.round(ses.reduce((a, s) => a + sessionVolume(s), 0) / 100) / 10,
      proteina: prot.length ? Math.round(prot.reduce((a, b) => a + b, 0) / prot.length) : null,
      km: Math.round(runs.filter((r) => r.date >= w && r.date <= to).reduce((a, r) => a + r.distanceKm, 0) * 10) / 10,
    }
  })
  const tip = { contentStyle: { background: 'rgba(22,25,31,0.85)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 14, backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)', boxShadow: '0 12px 30px -10px rgba(0,0,0,0.7)' } }
  return (
    <>
      <Section title="Series y volumen por semana (t)">
        <Card className="h-56 p-2">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={rows}><CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} /><XAxis dataKey="semana" stroke="rgba(255,255,255,0.4)" tickLine={false} axisLine={false} fontSize={11} /><YAxis yAxisId="a" stroke="rgba(255,255,255,0.4)" tickLine={false} axisLine={false} fontSize={11} width={28} /><YAxis yAxisId="b" orientation="right" stroke="rgba(255,255,255,0.4)" tickLine={false} axisLine={false} fontSize={11} width={28} /><Tooltip {...tip} /><RBar isAnimationActive={false} yAxisId="a" dataKey="series" fill="#a3e635" radius={[4, 4, 0, 0]} /><Line isAnimationActive={false} yAxisId="b" dataKey="volumen" stroke="#38bdf8" strokeWidth={2} /></ComposedChart>
          </ResponsiveContainer>
        </Card>
      </Section>
      <Section title={`Proteína promedio por semana (meta ${proteinMin} g)`}>
        <Card className="h-48 p-2">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows}><CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} /><XAxis dataKey="semana" stroke="rgba(255,255,255,0.4)" tickLine={false} axisLine={false} fontSize={11} /><YAxis stroke="rgba(255,255,255,0.4)" tickLine={false} axisLine={false} fontSize={11} width={32} /><Tooltip {...tip} /><RBar isAnimationActive={false} dataKey="proteina" fill="#f59e0b" radius={[4, 4, 0, 0]} /></BarChart>
          </ResponsiveContainer>
        </Card>
      </Section>
    </>
  )
}

const STATUS_STYLE: Record<DayStatus, string> = {
  gym: 'bg-lime-500 text-black',
  run: 'bg-sky-500 text-black',
  both: 'bg-gradient-to-br from-lime-500 to-sky-500 text-black',
  rest: 'bg-neutral-800 text-neutral-400',
  missed: 'bg-red-950 text-red-300 border border-red-800',
  future: 'bg-neutral-900 text-neutral-600',
  today: 'bg-neutral-800 ring-2 ring-lime-400',
  none: 'bg-neutral-900 text-neutral-700',
}

export function Calendar({ anchor, setAnchor, today, sessions, runs, days, startDate, onOpenSession }: {
  anchor: string; setAnchor: (d: string) => void; today: string; sessions: Session[]; runs: Run[]; days: RoutineDay[]; startDate: string; onOpenSession: (id: string) => void
}) {
  const [from, to] = monthRange(anchor)
  const [sel, setSel] = useState<string | null>(null)
  const d0 = parseYmd(from)
  const lead = (d0.getDay() + 6) % 7
  const cells: (string | null)[] = [...Array(lead).fill(null)]
  for (let d = from; d <= to; d = addDays(d, 1)) cells.push(d)
  const counts = { gym: 0, run: 0, missed: 0 }
  for (const c of cells) {
    if (!c) continue
    const st = dayStatus(c, today, sessions, runs, days, startDate)
    if (st === 'gym' || st === 'both') counts.gym++
    if (st === 'run' || st === 'both') counts.run++
    if (st === 'missed') counts.missed++
  }
  const selSessions = sel ? sessions.filter((s) => s.date === sel) : []
  const selRuns = sel ? runs.filter((r) => r.date === sel) : []
  return (
    <>
      <PeriodNav label={`${cap(monthName(d0.getMonth()))} ${d0.getFullYear()}`} onPrev={() => setAnchor(addDays(from, -1))} onNext={() => setAnchor(addDays(to, 1))} canNext={to < today} />
      <div className="grid grid-cols-7 gap-1 text-center text-xs text-neutral-500 mb-1">{['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((x) => <div key={x}>{x}</div>)}</div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((c, i) => c ? (
          <button key={c} type="button" onClick={() => setSel(c)} className={`aspect-square rounded-lg text-sm font-semibold ${STATUS_STYLE[dayStatus(c, today, sessions, runs, days, startDate)]} ${sel === c ? 'outline outline-2 outline-white' : ''}`}>
            {parseYmd(c).getDate()}
          </button>
        ) : <div key={`e${i}`} />)}
      </div>
      <div className="flex flex-wrap gap-3 text-xs text-neutral-400 mt-3">
        <span><span className="inline-block h-3 w-3 rounded bg-lime-500 align-middle" /> pesas ({counts.gym})</span>
        <span><span className="inline-block h-3 w-3 rounded bg-sky-500 align-middle" /> correr ({counts.run})</span>
        <span><span className="inline-block h-3 w-3 rounded bg-neutral-800 align-middle" /> descanso</span>
        <span><span className="inline-block h-3 w-3 rounded bg-red-950 border border-red-800 align-middle" /> faltó ({counts.missed})</span>
      </div>
      {sel && (
        <Card className="mt-3">
          <div className="font-semibold mb-2">{shortDate(sel)}</div>
          {selSessions.length === 0 && selRuns.length === 0 && <div className="text-sm text-neutral-500">Nada registrado.</div>}
          {selSessions.map((s) => (
            <button key={s.id} type="button" className="w-full text-left min-h-[44px] rounded-2xl bg-neutral-800 px-3 py-2 mb-2" onClick={() => onOpenSession(s.id)}>
              🏋️ {s.dayName} · {s.totalSets} series · {(s.volume ?? 0).toLocaleString('es-PE')} kg ›
            </button>
          ))}
          {selRuns.map((r) => <div key={r.id} className="rounded-2xl bg-neutral-800 px-3 py-2 mb-2">🏃 {r.distanceKm} km en {r.durationMin} min</div>)}
        </Card>
      )}
    </>
  )
}

function ExerciseList({ sessions, exMap, onOpen }: { sessions: Session[]; exMap: Map<string, Exercise>; onOpen: (id: string) => void }) {
  const prs = personalRecords(sessions)
  const ids = [...new Set(sessions.flatMap((s) => s.exercises.filter((e) => !e.skipped).map((e) => e.exerciseId)))]
  const rows = ids.map((id) => {
    const h = exerciseHistory(sessions, id)
    const first = h[0]
    const last = h[h.length - 1]
    const trend = first && last && h.length >= 2 ? Math.round((last.bestE1rm - first.bestE1rm) * 10) / 10 : 0
    return { id, ex: exMap.get(id), h, pr: prs.get(id), trend, stagnant: isStagnant(h), lastDate: last?.date ?? '' }
  }).filter((r) => r.ex && r.h.length > 0).sort((a, b) => (a.ex as Exercise).name.localeCompare((b.ex as Exercise).name))
  if (rows.length === 0) return <div className="mt-3"><Empty>Termina tu primera sesión y aquí verás cada ejercicio con su récord y su gráfico.</Empty></div>
  return (
    <div className="space-y-2 mt-3">
      {rows.map((r) => (
        <Card key={r.id} onClick={() => onOpen(r.id)}>
          <div className="flex justify-between gap-2">
            <div className="min-w-0">
              <div className="font-semibold truncate">{r.ex?.name}</div>
              <div className="text-xs text-neutral-400">{r.h.length} sesión(es) · última {r.lastDate ? shortDate(r.lastDate) : '–'}{r.stagnant ? ' · ⏸️ estancado' : ''}</div>
            </div>
            <div className="text-right shrink-0">
              <div className="text-sm text-lime-300">🏆 {r.pr?.weight ? fmtKg(r.pr.weight) : 'corporal'} × {r.pr?.reps}</div>
              {r.h.length >= 2 && r.ex?.kind !== 'time' && <div className={`text-xs ${r.trend > 0 ? 'text-emerald-400' : r.trend < 0 ? 'text-amber-400' : 'text-neutral-500'}`}>{r.trend > 0 ? '▲' : r.trend < 0 ? '▼' : '='} {Math.abs(r.trend)} kg 1RM est.</div>}
            </div>
          </div>
        </Card>
      ))}
      <p className="text-xs text-neutral-500 px-1">1RM est. = peso que podrías levantar 1 vez, calculado con la fórmula de Epley a partir de tu mejor serie. Sirve para comparar sesiones aunque cambien las repeticiones.</p>
    </div>
  )
}


