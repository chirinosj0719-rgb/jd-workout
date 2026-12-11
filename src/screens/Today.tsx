// Pantalla de inicio: lo que toca hoy, alertas inteligentes y resumen del día.
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, getKV, saveSettings, setKV } from '../db/db'
import type { RoutineDay } from '../db/types'
import { Alert, Bar, Btn, Card, Check, Chip, PageTitle, Ring, Section, Sheet } from '../components/ui'
import { Beef, Droplet, Dumbbell, Flame, Footprints, GraduationCap, Moon, Play, Timer, X } from 'lucide-react'
import { InsightsView, SummaryView } from '../components/Summary'
import { useNav } from '../lib/nav'
import { useProteinTarget, useSettings, useToday } from '../lib/hooks'
import { exerciseHistory, proteinFromMeals, sessionDoneSets, sessionPlannedSets } from '../lib/calc'
import {
  elbowRising, isStagnant, nextRunPlan, proteinLow, recompVerdict, recoveryCheck, waistStalled, weightPace,
} from '../lib/rules'
import { dayStatus, findPRs, insights, periodSummary, proteinStreak, weekRange, weekStreak } from '../lib/stats'
import { addDays, cap, daysBetween, fmtDuration, parseYmd, prettyDate, weekStart } from '../lib/dates'
import { missedThisWeek, nextInRotation, startFreeSession, startSession, todaysDay } from '../lib/sessions'
import { emptyLog, patchDayLog } from '../lib/daylog'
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
  const target = useProteinTarget()
  const days = useLiveQuery(() => db.days.orderBy('order').toArray(), [])
  const items = useLiveQuery(() => db.items.toArray(), [])
  const sessions = useLiveQuery(() => db.sessions.toArray(), [])
  const runs = useLiveQuery(() => db.runs.toArray(), [])
  const meals = useLiveQuery(() => db.meals.toArray(), [])
  const logs = useLiveQuery(() => db.dayLogs.toArray(), [])
  const body = useLiveQuery(() => db.body.toArray(), [])
  const photos = useLiveQuery(() => db.photos.count(), [])
  const exercises = useLiveQuery(() => db.exercises.toArray(), [])
  const dismissed = useLiveQuery(() => getKV<Record<string, string>>('dismissed', {}), [])
  const carbCutAt = useLiveQuery(() => getKV<string | null>('carbCutAt', null), [])
  const [pickOpen, setPickOpen] = useState(false)
  const [allAlerts, setAllAlerts] = useState(false)

  const exMap = useMemo(() => new Map((exercises ?? []).map((e) => [e.id, e])), [exercises])

  // número en el ícono: cosas pendientes de hoy
  const pending = useMemo(() => {
    if (!settings || !days || !sessions || !runs || !meals || !logs || !target) return null
    const td = todaysDay(days, parseYmd(today))
    const lg = logs.find((l) => l.date === today) ?? emptyLog(today)
    let n = 0
    if (td?.type === 'gym' && !sessions.some((s) => s.status === 'done' && s.date === today)) n++
    if (td?.type === 'run' && !runs.some((r) => r.date === today)) n++
    if (proteinFromMeals(meals.filter((m) => m.date === today), lg.extraProtein) < target.min) n++
    if (lg.water < settings.waterGlasses) n++
    n += settings.habits.filter((h) => !lg.habits[h.id]).length
    return n
  }, [settings, days, sessions, runs, meals, logs, target, today])
  useEffect(() => {
    if (settings?.badge && pending != null) void setBadge(pending)
    else if (settings && !settings.badge) void setBadge(0)
  }, [pending, settings])

  if (!settings || !days || !items || !sessions || !runs || !meals || !logs || !body || !target || !exercises || dismissed === undefined || photos === undefined) {
    return <div className="p-6 text-neutral-400">Cargando…</div>
  }

  const done = sessions.filter((s) => s.status === 'done')
  const active = sessions.filter((s) => s.status === 'active').sort((a, b) => b.startedAt - a.startedAt)[0]
  const todayDay = todaysDay(days, parseYmd(today))
  const doneToday = done.filter((s) => s.date === today)
  const runToday = runs.filter((r) => r.date === today)
  const log = logs.find((l) => l.date === today) ?? emptyLog(today)
  const todayMeals = meals.filter((m) => m.date === today)
  const protein = proteinFromMeals(todayMeals, log.extraProtein)
  const next = nextInRotation(days, done)
  const missed = missedThisWeek(days, done, today, settings.startDate)
  const streak = weekStreak(done, runs, today, settings.gymTarget, settings.runTarget)
  const pStreak = proteinStreak(meals, logs, today, target.min)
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
  const nowD = new Date()
  if (proteinLow(nowD, protein, target.min, settings.proteinAlertHour)) {
    alerts.push({
      id: 'protein', tone: 'warn', title: `Proteína baja: ${protein} g de ${target.min} g`,
      body: `Son más de las ${settings.proteinAlertHour}:00 y vas por debajo del 60%. Cena con 2 palmas de proteína o tómate un scoop.`,
      actions: <Btn small onClick={() => nav.setTab('comida')}>Ir a comida</Btn>,
    })
  }
  // según la hora: pre-entreno, cena post-entreno, agua atrasada, sueño
  const hour = nowD.getHours()
  const mealOf = (slot: string) => todayMeals.find((m) => m.slot === slot)
  const isGymToday = todayDay?.type === 'gym' && doneToday.length === 0 && !active
  if (isGymToday && hour >= 15 && hour < 21 && !mealOf('preentreno')?.palms && !mealOf('preentreno')?.cups) {
    alerts.push({ id: 'pre', tone: 'info', title: 'Pre-entreno: come algo ligero 1–2 h antes', body: 'Plátano + yogur griego, o pan integral con pollo o atún.', actions: <Btn small onClick={() => nav.setTab('comida')}>Anotar</Btn> })
  }
  const lastToday = doneToday.sort((a, b) => (b.endedAt ?? 0) - (a.endedAt ?? 0))[0]
  if (lastToday?.endedAt && Date.now() - lastToday.endedAt < 2 * 3600_000 && !mealOf('cena')?.palms) {
    alerts.push({ id: 'post', tone: 'good', title: 'Ventana post-entreno: proteína en las próximas 2 h', body: 'Cena con proteína + verduras + carbohidrato. Si va a tardar, un batido al salir.' })
  }
  const expectedWater = Math.floor(settings.waterGlasses * Math.min(1, Math.max(0, (hour - 7) / 14)))
  if (hour >= 12 && log.water + 2 <= expectedWater) {
    alerts.push({ id: 'agua', tone: 'info', title: `Agua atrasada: ${log.water} de ~${expectedWater} vasos a esta hora`, actions: <Btn small onClick={() => patchDayLog(today, (d) => ({ ...d, water: d.water + 1 }))}>+1 vaso</Btn> })
  }
  if (log.sleepHours != null && log.sleepHours < 6 && (todayDay?.type === 'gym')) {
    alerts.push({ id: 'sueno', tone: 'warn', title: `Dormiste ${log.sleepHours} h`, body: 'Hoy no busques récords: mantén los pesos de la vez pasada y prioriza la técnica.' })
  }
  const pace = weightPace(body)
  if (pace?.tooFast) {
    alerts.push({ id: 'pace-fast', tone: 'warn', title: `Bajas ${Math.abs(pace.changePerWeek)} kg por semana: muy rápido`, body: 'Más de 0.4 kg/semana pone en riesgo el músculo. Agrega 1 mano de carbohidrato en una comida (sobre todo la de después de entrenar).' })
  } else if (pace?.gaining) {
    alerts.push({ id: 'pace-gain', tone: 'info', title: `Tu peso sube ${pace.changePerWeek} kg por semana`, body: 'Si la cintura también sube, quita 1 mano de carbohidrato o 1 pulgar de grasa en una comida.' })
  }
  const cutRecently = carbCutAt && daysBetween(carbCutAt, today) < 21
  if (waistStalled(body) && !cutRecently) {
    alerts.push({
      id: 'waist', tone: 'warn', title: 'La cintura no baja hace 3 semanas',
      body: `Quita 1 mano de carbohidrato en una comida más (ahora recortas en ${settings.carbCuts}). Deja completa la comida de después de entrenar.`,
      actions: <Btn small variant="primary" onClick={async () => { await saveSettings({ carbCuts: settings.carbCuts + 1 }); await setKV('carbCutAt', today) }}>Aplicar ajuste</Btn>,
    })
  }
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
  const lastWeight = [...body].filter((b) => b.weight != null).sort((a, b) => b.date.localeCompare(a.date))[0]
  if (!lastWeight || daysBetween(lastWeight.date, today) >= 7) {
    alerts.push({ id: 'weigh', tone: 'info', title: 'Toca pesarte', body: 'Una vez por semana, en ayunas, el mismo día.', actions: <Btn small onClick={() => nav.push({ name: 'body' })}>Anotar peso</Btn> })
  }
  const lastWaist = [...body].filter((b) => b.waist != null).sort((a, b) => b.date.localeCompare(a.date))[0]
  if (!lastWaist || daysBetween(lastWaist.date, today) >= 14) {
    alerts.push({ id: 'waist-measure', tone: 'info', title: 'Toca medir la cintura', body: 'A la altura del ombligo, en ayunas, cada 2 semanas. Es lo que manda.', actions: <Btn small onClick={() => nav.push({ name: 'body' })}>Anotar cintura</Btn> })
  }
  if (photos === 0 && daysBetween(settings.startDate, today) >= 0) {
    alerts.push({ id: 'photos-first', tone: 'info', title: 'Tómate las fotos del inicio', body: 'Frente, lado y espalda, con la misma luz. Se guardan solo en tu teléfono.', actions: <Btn small onClick={() => nav.push({ name: 'body' })}>Fotos</Btn> })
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

  const todayItems = todayDay ? items.filter((i) => i.dayId === todayDay.id) : []
  const todaySets = todayItems.reduce((a, i) => a + i.sets, 0)

  const habitsDone = settings.habits.filter((h) => log.habits[h.id]).length
  const liters = (log.water * settings.glassMl) / 1000
  const litersGoal = (settings.waterGlasses * settings.glassMl) / 1000

  return (
    <div className="px-3 pb-32">
      <PageTitle
        eyebrow={`Semana ${weekNum}`}
        title={cap(prettyDate(today))}
        right={
          <div className="flex flex-col items-end gap-1.5 pb-1">
            <Chip tone="lime"><Flame size={14} strokeWidth={2.4} /> {streak} sem.</Chip>
            {pStreak > 0 && <Chip><Beef size={14} strokeWidth={2.2} /> {pStreak} d</Chip>}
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

      {/* lo que toca */}
      <div className="mt-4">
        {active ? (
          <Hero tone="lime" eyebrow="Sesión en curso">
            <div className="text-[26px] leading-tight font-bold tracking-tight mt-1">{active.dayName}</div>
            <div className="mt-3"><Bar value={sessionDoneSets(active)} max={Math.max(1, sessionPlannedSets(active))} /></div>
            <div className="text-white/60 text-sm mt-2 num">{sessionDoneSets(active)}/{sessionPlannedSets(active)} series · empezaste hace {fmtDuration((Date.now() - active.startedAt) / 1000)}</div>
            <Btn variant="primary" className="w-full mt-4" onClick={() => nav.push({ name: 'session', id: active.id })}><Play size={18} fill="currentColor" /> Continuar sesión</Btn>
          </Hero>
        ) : todayDay?.type === 'gym' ? (
          <Hero tone="lime" eyebrow="Hoy toca">
            <div className="text-[26px] leading-tight font-bold tracking-tight mt-1">{todayDay.name}</div>
            <div className="flex flex-wrap gap-1.5 mt-3">
              <Chip>{todayItems.length} ejercicios</Chip>
              <Chip>{todaySets} series</Chip>
              <Chip><Timer size={13} strokeWidth={2.4} /> {avgMinFor(done, todayDay.id) ?? '75–90'} min</Chip>
            </div>
            {doneToday.length > 0 ? (
              <>
                <div className="mt-4 rounded-[18px] bg-emerald-400/[0.12] border border-emerald-300/25 p-3 flex items-center gap-2.5">
                  <span className="liquid-green h-8 w-8 rounded-full flex items-center justify-center shrink-0"><Check2 /></span>
                  <span className="num text-[15px]">Hecha · {doneToday[0].totalSets} series · {fmtDuration(doneToday[0].durationSec ?? 0)} · {(doneToday[0].volume ?? 0).toLocaleString('es-PE')} kg</span>
                </div>
                <Btn className="w-full mt-2" onClick={() => nav.push({ name: 'sessionDetail', id: doneToday[0].id })}>Ver resumen</Btn>
              </>
            ) : (
              <Btn variant="primary" className="w-full mt-4" onClick={() => start(todayDay.id)}><Play size={18} fill="currentColor" /> Empezar sesión</Btn>
            )}
          </Hero>
        ) : todayDay?.type === 'run' ? (
          <Hero tone="sky" eyebrow="Hoy toca">
            <div className="text-[26px] leading-tight font-bold tracking-tight mt-1 flex items-center gap-2"><Footprints size={24} className="text-sky-300" /> {todayDay.name}</div>
            <div className="text-sm text-white/70 mt-2">{nextRunPlan(runs).text}</div>
            {runToday.length > 0 ? (
              <div className="mt-4 rounded-[18px] bg-emerald-400/[0.12] border border-emerald-300/25 p-3 flex items-center gap-2.5">
                <span className="liquid-green h-8 w-8 rounded-full flex items-center justify-center shrink-0"><Check2 /></span>
                <span className="num text-[15px]">Corriste {runToday[0].distanceKm} km en {runToday[0].durationMin} min</span>
              </div>
            ) : (
              <button type="button" className="liquid-sky w-full mt-4 min-h-[54px] rounded-full font-semibold text-[17px] inline-flex items-center justify-center gap-2" onClick={() => nav.push({ name: 'run' })}><Timer size={19} /> Abrir cronómetro</button>
            )}
          </Hero>
        ) : (
          <Hero tone="teal" eyebrow="Descanso">
            <div className="text-[26px] leading-tight font-bold tracking-tight mt-1 flex items-center gap-2"><Moon size={24} className="text-teal-200" /> Hoy recuperas</div>
            <div className="text-sm text-white/65 mt-2">El músculo crece descansando. Camina 30 min (cuenta como actividad), come tu proteína y duerme 7 h o más.</div>
            {(() => {
              const tm = todaysDay(days, parseYmd(addDays(today, 1)))
              return tm && tm.type !== 'rest' ? <div className="mt-3"><Chip>Mañana · {tm.name}</Chip></div> : null
            })()}
          </Hero>
        )}
        {!active && (
          <div className="grid grid-cols-2 gap-2 mt-2.5">
            <Btn className="w-full !px-3" onClick={startFree}><GraduationCap size={18} className="text-lime-300 shrink-0" /> Con el profe</Btn>
            <Btn className="w-full !px-3" onClick={() => setPickOpen(true)}><Dumbbell size={18} className="text-white/70 shrink-0" /> Otra sesión</Btn>
          </div>
        )}
      </div>

      {/* bienvenida mientras no haya sesiones */}
      {done.length === 0 && !active && dismissed['welcome'] !== 'x' && (
        <div className="mt-4">
          <Alert tone="good" title="Bienvenido a tu app, JD" onDismiss={() => setKV('dismissed', { ...dismissed, welcome: 'x' })}>
            <ol className="list-decimal pl-4 space-y-1">
              <li>Toca <b>Empezar sesión</b> el día que toque. Anota peso y reps; al marcar ✓ arranca el descanso.</li>
              <li>Con el profe, usa <b>Con el profe</b>: vas agregando cada máquina cuando te la mande.</li>
              <li>En <b>Más → Ajustes</b> agrega los recordatorios a tu calendario.</li>
              <li>Anota tu comida con la mano y marca agua y creatina aquí abajo.</li>
            </ol>
          </Alert>
        </div>
      )}

      {/* sueño en un toque, por la mañana */}
      {log.sleepHours == null && nowD.getHours() >= 5 && nowD.getHours() < 13 && (
        <Card className="mt-4">
          <div className="font-semibold mb-2.5 flex items-center gap-2"><Moon size={18} className="text-teal-200" /> ¿Cuántas horas dormiste?</div>
          <div className="grid grid-cols-6 gap-1.5">
            {[5, 6, 6.5, 7, 7.5, 8].map((h) => (
              <button key={h} type="button" className="h-11 rounded-full bg-white/[0.08] border border-white/[0.07] num font-semibold active:bg-white/[0.16]" onClick={() => patchDayLog(today, (d) => ({ ...d, sleepHours: h, habits: { ...d.habits, sueno: h >= 7 } }))}>{h}</button>
            ))}
          </div>
        </Card>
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

      {/* resumen del día: anillos */}
      <Section title="Hoy">
        <Card>
          <button type="button" className="w-full text-left flex items-center gap-4 no-press" onClick={() => nav.setTab('comida')}>
            <div className="relative h-[116px] w-[116px] shrink-0">
              <div className="absolute inset-0"><Ring value={protein} max={target.min} size={116} stroke={12} color="#a3e635" /></div>
              <div className="absolute inset-[15px]"><Ring value={log.water} max={settings.waterGlasses} size={86} stroke={12} color="#38bdf8" /></div>
              <div className="absolute inset-[30px]"><Ring value={habitsDone} max={Math.max(1, settings.habits.length)} size={56} stroke={12} color="#fbbf24" /></div>
            </div>
            <div className="flex-1 min-w-0 space-y-2.5">
              <RingRow dot="bg-lime-400" label="Proteína" value={String(protein)} unit={`/ ${target.min} g`} />
              <RingRow dot="bg-sky-400" label="Agua" value={liters.toFixed(1)} unit={`/ ${litersGoal.toFixed(1)} L`} />
              <RingRow dot="bg-amber-400" label="Hábitos" value={String(habitsDone)} unit={`/ ${settings.habits.length}`} />
            </div>
          </button>
          <div className="text-xs text-white/50 mt-3 px-0.5">{protein >= target.min ? '✓ Meta de proteína cumplida' : proteinHint(target.min - protein, nowD.getHours())}</div>

          <div className="mt-4 flex items-center gap-2">
            <button type="button" className="h-12 w-12 shrink-0 rounded-full bg-white/[0.08] border border-white/[0.08] text-2xl active:bg-white/[0.16]" aria-label="Quitar un vaso" onClick={() => patchDayLog(today, (d) => ({ ...d, water: Math.max(0, d.water - 1) }))}>−</button>
            <div className="flex-1 flex flex-wrap gap-1">
              {Array.from({ length: Math.max(settings.waterGlasses, log.water) }, (_, i) => (
                <span key={i} className={`h-7 w-[14px] rounded-full transition-[background-color,box-shadow] duration-300 ${i < log.water ? 'liquid-sky' : 'bg-white/[0.07] shadow-[inset_0_1px_2px_rgb(0_0_0/0.35)]'}`} />
              ))}
            </div>
            <button type="button" className="liquid-sky h-12 px-4 shrink-0 rounded-full text-[17px] font-bold inline-flex items-center gap-1" onClick={() => patchDayLog(today, (d) => ({ ...d, water: d.water + 1 }))}><Droplet size={17} strokeWidth={2.6} /> +1</button>
          </div>
          {todayDay?.type === 'run' && <div className="text-xs text-white/45 mt-1.5">Hoy corres: toma más de lo normal.</div>}

          <div className="mt-4 space-y-2">
            {settings.habits.map((h) => (
              <Check key={h.id} label={h.name} checked={!!log.habits[h.id]} onChange={(v) => patchDayLog(today, (d) => ({ ...d, habits: { ...d.habits, [h.id]: v } }))} />
            ))}
          </div>
        </Card>
      </Section>

      {isSunday && (
        <Section title="Resumen de la semana">
          <Card>
            <SummaryView sum={periodSummary({ sessions: done, runs, meals, dayLogs: logs, body }, wFrom, wTo, allPRs)} exMap={exMap} proteinMin={target.min} />
          </Card>
          {(() => { const v = recompVerdict(body, done, today); return <Card className="mt-3"><div className="text-xs uppercase text-neutral-400">¿Vas bien?</div><div className="font-bold">{v.title}</div><div className="text-sm text-neutral-300">{v.text}</div></Card> })()}
          <InsightsView items={insights({ sessions: done, runs, meals, dayLogs: logs, body }, wFrom, wTo, { exName: (id) => exMap.get(id)?.name ?? id, proteinMin: target.min, plannedPerMuscle: {}, exMap, weeks: 1, creatineId: 'creatina' })} />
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
          <button type="button" onClick={() => { setPickOpen(false); nav.push({ name: 'run' }) }} className="w-full min-h-[56px] rounded-xl px-3 text-left bg-neutral-800">🏃 Correr</button>
        </div>
      </Sheet>
    </div>
  )
}

/** Duración promedio (min) de las últimas sesiones de ese día. */
function avgMinFor(done: { dayId: string; durationSec?: number; startedAt: number }[], dayId: string): number | null {
  const ds = done.filter((s) => s.dayId === dayId && (s.durationSec ?? 0) > 20 * 60).sort((a, b) => b.startedAt - a.startedAt).slice(0, 4)
  if (ds.length === 0) return null
  return Math.round(ds.reduce((a, s) => a + (s.durationSec ?? 0), 0) / ds.length / 60)
}

/** Cuánta proteína poner en las comidas que quedan hoy. */
function proteinHint(missing: number, hour: number): string {
  const left = [11, 16, 19, 23].filter((h) => hour < h).length
  const palms = Math.ceil(missing / 24)
  if (left <= 1) return `Faltan ${missing} g ≈ ${palms} palma(s) en tu próxima comida o un scoop.`
  return `Faltan ${missing} g ≈ ${palms} palma(s): unas ${Math.ceil((palms / left) * 2) / 2} por comida en las ${left} que quedan.`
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

function RingRow({ dot, label, value, unit }: { dot: string; label: string; value: string; unit: string }) {
  return (
    <div>
      <div className="flex items-center gap-1.5 text-[13px] text-white/55"><span className={`h-2 w-2 rounded-full ${dot}`} />{label}</div>
      <div className="leading-tight"><span className="text-[22px] font-semibold num">{value}</span> <span className="text-sm text-white/45 num">{unit}</span></div>
    </div>
  )
}

function Check2() {
  return <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
}
