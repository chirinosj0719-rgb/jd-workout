// Pantalla de inicio: lo que toca hoy, alertas inteligentes y resumen del día.
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, getKV, saveSettings, setKV } from '../db/db'
import type { RoutineDay } from '../db/types'
import { Alert, Bar, Btn, Card, Chip, PageTitle, Section, Sheet } from '../components/ui'
import { Dumbbell, Flame, Footprints, GraduationCap, Play, Timer, X } from 'lucide-react'
import { InsightsView, SummaryView } from '../components/Summary'
import { useNav } from '../lib/nav'
import { useSettings, useToday } from '../lib/hooks'
import { exerciseHistory, sessionDoneSets, sessionPlannedSets } from '../lib/calc'
import {
  elbowRising, isStagnant, nextRunPlan, recoveryCheck,
} from '../lib/rules'
import { dayStatus, findPRs, insights, periodSummary, weekRange, weekStreak } from '../lib/stats'
import { addDays, cap, daysBetween, fmtDuration, parseYmd, prettyDate, weekStart } from '../lib/dates'
import { missedThisWeek, nextInRotation, startFreeSession, startSession, todaysDay } from '../lib/sessions'
import { setBadge } from '../lib/ics'

interface SmartAlert {
  id: string
  tone: 'info' | 'warn' | 'good' | 'bad'
  title: string
  body?: ReactNode
  actions?: ReactNode
}

export default function Today() {
  const nav = useNav()
  const today = useToday()
  const settings = useSettings()
  const days = useLiveQuery(() => db.days.orderBy('order').toArray(), [])
  const items = useLiveQuery(() => db.items.toArray(), [])
  const sessions = useLiveQuery(() => db.sessions.toArray(), [])
  const runs = useLiveQuery(() => db.runs.toArray(), [])
  const exercises = useLiveQuery(() => db.exercises.toArray(), [])
  const dismissed = useLiveQuery(() => getKV<Record<string, string>>('dismissed', {}), [])
  const [pickOpen, setPickOpen] = useState(false)
  const [allAlerts, setAllAlerts] = useState(false)

  const exMap = useMemo(() => new Map((exercises ?? []).map((e) => [e.id, e])), [exercises])

  // número en el ícono: cosas pendientes de hoy
  const pending = useMemo(() => {
    if (!settings || !days || !sessions || !runs) return null
    const td = todaysDay(days, parseYmd(today))
    let n = 0
    if (td?.type === 'gym' && !sessions.some((s) => s.status === 'done' && s.date === today)) n++
    if (td?.type === 'run' && !runs.some((r) => r.date === today)) n++
    return n
  }, [settings, days, sessions, runs, today])
  useEffect(() => {
    if (settings?.badge && pending != null) void setBadge(pending)
    else if (settings && !settings.badge) void setBadge(0)
  }, [pending, settings])

  if (!settings || !days || !items || !sessions || !runs || !exercises || dismissed === undefined) {
    return <div className="p-6 text-neutral-400">Cargando…</div>
  }

  const done = sessions.filter((s) => s.status === 'done')
  const active = sessions.filter((s) => s.status === 'active').sort((a, b) => b.startedAt - a.startedAt)[0]
  const todayDay = todaysDay(days, parseYmd(today))
  const doneToday = done.filter((s) => s.date === today)
  const runToday = runs.filter((r) => r.date === today)
  const next = nextInRotation(days, done)
  const missed = missedThisWeek(days, done, today, settings.startDate)
  const streak = weekStreak(done, runs, today, settings.gymTarget, settings.runTarget)
  const weekNum = Math.max(1, Math.floor(daysBetween(weekStart(settings.startDate), today) / 7) + 1)

  const start = async (dayId: string) => {
    const id = await startSession(dayId)
    setPickOpen(false)
    nav.push({ name: 'session', id })
  }
  const startFree = async () => {
    const id = await startFreeSession()
    setPickOpen(false)
    nav.push({ name: 'session', id })
  }

  // ---------- alertas inteligentes ----------
  const alerts: SmartAlert[] = []
  const lastDone = [...done].sort((a, b) => b.startedAt - a.startedAt)[0]
  const nextMonday = addDays(weekStart(today), 7)
  if (lastDone && daysBetween(lastDone.date, today) <= 6 && settings.deloadWeek !== nextMonday && settings.deloadWeek !== weekStart(today)) {
    const rc = recoveryCheck(lastDone, (exId) => {
      const h = exerciseHistory(done.filter((s) => s.startedAt < lastDone.startedAt), exId)
      return h.at(-1) ?? null
    }, (id) => exMap.get(id)?.name ?? id)
    if (rc.flag) {
      alerts.push({
        id: `recovery-${lastDone.id}`, tone: 'warn', title: 'Señal de cansancio acumulado',
        body: `En tu última sesión bajaron las repeticiones en ${rc.dropped} de ${rc.compared} ejercicios. Conviene quitar 1 serie por ejercicio la próxima semana.`,
        actions: <Btn small variant="primary" onClick={() => saveSettings({ deloadWeek: nextMonday })}>Semana ligera la próxima</Btn>,
      })
    }
  }
  if (settings.deloadWeek === weekStart(today)) {
    alerts.push({ id: 'deload-on', tone: 'info', title: 'Semana ligera activa', body: 'Las sesiones de esta semana traen 1 serie menos por ejercicio.', actions: <Btn small onClick={() => saveSettings({ deloadWeek: undefined })}>Desactivar</Btn> })
  }
  if (elbowRising(done)) {
    alerts.push({ id: 'elbow', tone: 'bad', title: 'La molestia del codo va en aumento', body: 'Como dice tu plan: lo primero que recortas es el viernes (brazos). Si sigue, baja el peso de los curls y extensiones, o consulta.' })
  }
  const stagnantCount = new Set(done.flatMap((s) => s.exercises.map((e) => e.exerciseId))).size > 0
    ? [...new Set(done.flatMap((s) => s.exercises.map((e) => e.exerciseId)))].filter((id) => isStagnant(exerciseHistory(done, id))).length
    : 0
  if (stagnantCount > 0) {
    alerts.push({ id: `stag-${stagnantCount}`, tone: 'info', title: `${stagnantCount} ejercicio(s) estancado(s)`, body: '3 sesiones sin mejorar peso ni repeticiones. Míralos en Progreso → Ejercicios.', actions: <Btn small onClick={() => nav.setTab('progreso')}>Ver</Btn> })
  }
  if (missed.length > 0 && !active && doneToday.length === 0) {
    alerts.push({
      id: `missed-${missed.map((m) => m.id).join('-')}`, tone: 'info',
      title: `Esta semana te faltó: ${missed.map((m) => cap(dayLabel(m))).join(', ')}`,
      body: 'Si hoy tienes tiempo, puedes retomarla.',
      actions: <>{missed.map((m) => <Btn small key={m.id} onClick={() => start(m.id)}>Hacer {dayLabel(m)}</Btn>)}</>,
    })
  }
  const dataDays = daysBetween(settings.startDate, today)
  if ((settings.lastExport ? daysBetween(new Date(settings.lastExport).toISOString().slice(0, 10), today) >= 14 : dataDays >= 3)) {
    alerts.push({ id: 'backup', tone: 'warn', title: 'Haz un respaldo', body: 'Pasaron 2 semanas (o nunca hiciste uno). Si se borra Safari, se pierden tus datos.', actions: <Btn small onClick={() => nav.push({ name: 'backup' })}>Respaldar</Btn> })
  }
  const PRIORITY = { bad: 0, warn: 1, good: 2, info: 3 }
  const visible = alerts.filter((a) => dismissed[a.id] !== today).sort((a, b) => PRIORITY[a.tone] - PRIORITY[b.tone])
  const shown = allAlerts ? visible : visible.slice(0, 4)
  const dismiss = async (id: string) => setKV('dismissed', { ...dismissed, [id]: today })

  // ---------- semana ----------
  const mon = weekStart(today)
  const week = Array.from({ length: 7 }, (_, i) => addDays(mon, i))
  const isSunday = parseYmd(today).getDay() === 0
  const [wFrom, wTo] = weekRange(today)
  const allPRs = findPRs(done)

  const profeDays = days.filter((d) => d.type === 'gym' && d.id.startsWith('profe'))
  const planToday = todayDay?.type === 'gym' && !todayDay.id.startsWith('profe') ? todayDay : null
  const todayItems = todayDay ? items.filter((i) => i.dayId === todayDay.id) : []
  const todaySets = todayItems.reduce((a, i) => a + i.sets, 0)


  return (
    <div className="px-3 pb-32">
      <PageTitle
        eyebrow={`Semana ${weekNum}`}
        title={cap(prettyDate(today))}
        right={
          <div className="flex flex-col items-end gap-1.5 pb-1">
            <Chip tone="lime"><Flame size={14} strokeWidth={2.4} /> {streak} sem.</Chip>
          </div>
        }
      />

      {/* tira de la semana */}
      <div className="grid grid-cols-7 gap-1.5 mt-4">
        {week.map((d) => {
          const st = dayStatus(d, today, done, runs, days, settings.startDate)
          const wd = parseYmd(d).getDay()
          const isToday = d === today
          const Icon = st === 'gym' ? Dumbbell : st === 'run' ? Footprints : st === 'both' ? Flame : st === 'missed' ? X : null
          const dot = st === 'gym' || st === 'both' ? 'liquid-lime' : st === 'run' ? 'liquid-sky' : st === 'missed' ? 'bg-rose-400/15 text-rose-300 border border-rose-300/30' : isToday ? 'border-2 border-lime-300/70' : st === 'rest' ? '' : 'border border-white/10'
          return (
            <div key={d} className={`relative rounded-[18px] py-2 flex flex-col items-center gap-1.5 ${isToday ? 'bg-white/[0.09] rim' : 'bg-white/[0.035]'}`}>
              <div className={`text-[11px] font-semibold ${isToday ? 'text-lime-300' : 'text-white/45'}`}>{['D', 'L', 'M', 'X', 'J', 'V', 'S'][wd]}</div>
              <div className={`h-8 w-8 rounded-full flex items-center justify-center ${dot}`}>
                {Icon ? <Icon size={16} strokeWidth={2.5} /> : st === 'rest' ? <span className="h-1 w-1 rounded-full bg-white/30" /> : null}
              </div>
            </div>
          )
        })}
      </div>

      {/* lo que toca: entrenas con el profe casi todos los días */}
      <div className="mt-4">
        {active ? (
          <Hero tone="lime" eyebrow="Sesión en curso">
            <div className="text-[26px] leading-tight font-bold tracking-tight mt-1">{active.dayName}</div>
            <div className="mt-3"><Bar value={sessionDoneSets(active)} max={Math.max(1, sessionPlannedSets(active))} /></div>
            <div className="text-white/60 text-sm mt-2 num">{sessionDoneSets(active)}/{sessionPlannedSets(active)} series · empezaste hace {fmtDuration((Date.now() - active.startedAt) / 1000)}</div>
            <Btn variant="primary" className="w-full mt-4" onClick={() => nav.push({ name: 'session', id: active.id })}><Play size={18} fill="currentColor" /> Continuar sesión</Btn>
          </Hero>
        ) : doneToday.length > 0 ? (
          <Hero tone="lime" eyebrow="Hoy ya entrenaste">
            <div className="text-[26px] leading-tight font-bold tracking-tight mt-1">{doneToday[0].dayName}</div>
            <div className="mt-3 rounded-[18px] bg-emerald-400/[0.12] border border-emerald-300/25 p-3 flex items-center gap-2.5">
              <span className="liquid-green h-8 w-8 rounded-full flex items-center justify-center shrink-0"><Check2 /></span>
              <span className="num text-[15px]">{doneToday[0].totalSets} series · {fmtDuration(doneToday[0].durationSec ?? 0)} · {(doneToday[0].volume ?? 0).toLocaleString('es-PE')} kg</span>
            </div>
            <div className="grid grid-cols-2 gap-2 mt-2">
              <Btn className="w-full" onClick={() => nav.push({ name: 'sessionDetail', id: doneToday[0].id })}>Ver resumen</Btn>
              <Btn className="w-full" onClick={() => setPickOpen(true)}>Otra sesión</Btn>
            </div>
          </Hero>
        ) : (
          <Hero tone="lime" eyebrow="Hoy · con el profe">
            <div className="text-[26px] leading-tight font-bold tracking-tight mt-1">¿Listo para entrenar?</div>
            <div className="text-sm text-white/65 mt-1.5">Empieza vacía y agrega cada máquina cuando te la mande. La app pone 3 × 12–15, el descanso y la animación de cada ejercicio.</div>
            <Btn variant="primary" className="w-full mt-4" onClick={startFree}><GraduationCap size={19} /> Empezar con el profe</Btn>
            {(profeDays.length > 0 || planToday) && (
              <div className="mt-3 space-y-1.5">
                <div className="text-[12px] font-semibold uppercase tracking-[0.08em] text-white/45 px-1">O repite</div>
                {profeDays.slice(0, 3).map((d) => {
                  const last = done.filter((x) => x.dayId === d.id).sort((p, q) => q.startedAt - p.startedAt)[0]
                  const n = items.filter((i) => i.dayId === d.id).length
                  return (
                    <button key={d.id} type="button" onClick={() => start(d.id)} className="no-press w-full min-h-[56px] rounded-[18px] bg-white/[0.06] border border-white/[0.07] px-3.5 py-2 flex items-center gap-3 text-left active:bg-white/[0.12]">
                      <GraduationCap size={18} className="text-lime-300 shrink-0" />
                      <span className="flex-1 min-w-0">
                        <span className="block font-semibold truncate">{d.name}</span>
                        <span className="block text-[13px] text-white/50">{n} ejercicios{last ? ` · última vez ${relDay(last.date, today)}` : ''}</span>
                      </span>
                      <Play size={16} fill="currentColor" className="text-white/60 shrink-0" />
                    </button>
                  )
                })}
                {planToday && (
                  <button type="button" onClick={() => start(planToday.id)} className="no-press w-full min-h-[56px] rounded-[18px] bg-white/[0.06] border border-white/[0.07] px-3.5 py-2 flex items-center gap-3 text-left active:bg-white/[0.12]">
                    <Dumbbell size={18} className="text-white/60 shrink-0" />
                    <span className="flex-1 min-w-0">
                      <span className="block font-semibold truncate">Plan de hoy: {planToday.name}</span>
                      <span className="block text-[13px] text-white/50">{todayItems.length} ejercicios · {todaySets} series · por si vas sin profe</span>
                    </span>
                    <Play size={16} fill="currentColor" className="text-white/60 shrink-0" />
                  </button>
                )}
              </div>
            )}
            <button type="button" onClick={() => setPickOpen(true)} className="no-press w-full mt-2 min-h-[40px] text-[14px] font-semibold text-white/55 active:text-white/80">Ver todas las rutinas</button>
          </Hero>
        )}

        {/* correr: si hoy toca según el plan */}
        {todayDay?.type === 'run' && (
          <Card className="mt-2.5 flex items-center gap-3">
            <span className="liquid-sky h-10 w-10 rounded-full flex items-center justify-center shrink-0"><Footprints size={19} /></span>
            <div className="flex-1 min-w-0">
              <div className="font-semibold">{runToday.length > 0 ? `Corriste ${runToday[0].distanceKm} km` : todayDay.name}</div>
              <div className="text-[13px] text-white/55 truncate">{runToday.length > 0 ? `${runToday[0].durationMin} min` : nextRunPlan(runs).text}</div>
            </div>
            {runToday.length === 0 && <Btn small onClick={() => nav.setTab('correr')}><Timer size={15} /> Ir</Btn>}
          </Card>
        )}
      </div>

      {/* bienvenida mientras no haya sesiones */}
      {done.length === 0 && !active && dismissed['welcome'] !== 'x' && (
        <div className="mt-4">
          <Alert tone="good" title="Bienvenido a tu app, JD" onDismiss={() => setKV('dismissed', { ...dismissed, welcome: 'x' })}>
            <ol className="list-decimal pl-4 space-y-1">
              <li>Toca <b>Empezar con el profe</b> y agrega cada máquina que te mande.</li>
              <li>Anota peso y reps; al marcar ✓ arranca el descanso solo.</li>
              <li>Toca la animación de cada ejercicio para ver cómo se hace.</li>
              <li>Al terminar, guárdala como rutina para repetirla otro día.</li>
            </ol>
          </Alert>
        </div>
      )}

      {/* alertas */}
      {visible.length > 0 && (
        <Section title="Para ti">
          <div className="space-y-2.5">
            {shown.map((a) => (
              <Alert key={a.id} tone={a.tone} title={a.title} actions={a.actions} onDismiss={() => dismiss(a.id)}>{a.body}</Alert>
            ))}
            {visible.length > shown.length && (
              <Btn small variant="ghost" className="w-full" onClick={() => setAllAlerts(true)}>Ver {visible.length - shown.length} aviso(s) más</Btn>
            )}
          </div>
        </Section>
      )}

      {isSunday && (
        <Section title="Resumen de la semana">
          <Card>
            <SummaryView sum={periodSummary({ sessions: done, runs, meals: [], dayLogs: [], body: [] }, wFrom, wTo, allPRs)} exMap={exMap} />
          </Card>
          <InsightsView items={insights({ sessions: done, runs, meals: [], dayLogs: [], body: [] }, wFrom, wTo, { exName: (id) => exMap.get(id)?.name ?? id, proteinMin: 0, plannedPerMuscle: {}, exMap, weeks: 1, onlyTraining: true })} />
        </Section>
      )}

      <Sheet open={pickOpen} onClose={() => setPickOpen(false)} title="Elegir sesión">
        {next && (
          <p className="text-sm text-neutral-400 mb-3">Siguiente en tu rotación: <b className="text-lime-300">{cap(dayLabel(next))} · {next.name}</b></p>
        )}
        <div className="space-y-2">
          <button type="button" onClick={startFree} className="w-full min-h-[56px] rounded-xl px-3 py-2 text-left bg-neutral-800 active:bg-neutral-700">
            <div className="font-semibold">🧑‍🏫 Con el profe · empieza vacía</div>
            <div className="text-sm text-neutral-400">Agregas cada ejercicio cuando te lo mande</div>
          </button>
          {days.filter((d) => d.type === 'gym').map((d) => (
            <button key={d.id} type="button" onClick={() => start(d.id)} className={`w-full min-h-[56px] rounded-xl px-3 py-2 text-left ${d.id === next?.id ? 'bg-lime-400/15 border border-lime-600' : 'bg-neutral-800'} active:bg-neutral-700`}>
              <div className="font-semibold">{cap(dayLabel(d))} · {d.name}</div>
              <div className="text-sm text-neutral-400">
                {items.filter((i) => i.dayId === d.id).length} ejercicios
                {missed.some((m) => m.id === d.id) ? ' · te faltó esta semana' : ''}
                {done.some((s) => s.dayId === d.id && s.date >= mon) ? ' · ✓ hecha esta semana' : ''}
              </div>
            </button>
          ))}
          <button type="button" onClick={() => { setPickOpen(false); nav.setTab('correr') }} className="w-full min-h-[56px] rounded-2xl px-3 text-left bg-neutral-800">🏃 Correr</button>
        </div>
      </Sheet>
    </div>
  )
}

/** "hoy", "ayer", "hace 3 días"… */
function relDay(date: string, today: string): string {
  const n = daysBetween(date, today)
  return n <= 0 ? 'hoy' : n === 1 ? 'ayer' : `hace ${n} días`
}

function dayLabel(d: RoutineDay): string {
  return d.weekday == null ? (d.id.startsWith('profe') ? 'con el profe' : 'extra') : ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'][d.weekday]
}

const HERO_TINT = { lime: '163 230 53', sky: '56 189 248', teal: '45 212 191' }

/** Tarjeta principal del día: vidrio con luz del color de lo que toca. */
function Hero({ tone, eyebrow, children }: { tone: keyof typeof HERO_TINT; eyebrow: string; children: ReactNode }) {
  const t = HERO_TINT[tone]
  return (
    <div
      className="relative overflow-hidden rounded-[30px] rim p-5 border animate-rise"
      style={{
        background: `radial-gradient(120% 95% at 0% 0%, rgb(${t} / 0.24), transparent 58%), linear-gradient(180deg, rgb(255 255 255 / 0.08), rgb(255 255 255 / 0.03))`,
        borderColor: `rgb(${t} / 0.2)`,
        boxShadow: `inset 0 1px 0 rgb(255 255 255 / 0.12), 0 26px 56px -30px rgb(${t} / 0.5)`,
      }}
    >
      <div className="text-[13px] font-semibold uppercase tracking-[0.09em]" style={{ color: `rgb(${t})` }}>{eyebrow}</div>
      {children}
    </div>
  )
}


function Check2() {
  return <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
}
