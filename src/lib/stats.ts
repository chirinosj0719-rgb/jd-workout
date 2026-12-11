// Estadísticas: récords, resumen semanal/mensual, racha, series por músculo, calendario.
import type { BodyEntry, DayLog, Exercise, Meal, Muscle, RoutineDay, Run, Session } from '../db/types'
import { perfOf, proteinFromMeals, sessionDoneSets, sessionVolume } from './calc'
import { addDays, monthKey, parseYmd, weekStart, ymd } from './dates'
import { muscleLabel } from './labels'

export interface PR {
  sessionId: string
  date: string
  exerciseId: string
  kind: 'peso' | 'reps'
  weight: number
  reps: number
}

/** Recorre las sesiones en orden y marca récords de peso (o de reps al mismo peso máximo). */
export function findPRs(sessions: Session[]): PR[] {
  const best = new Map<string, { w: number; r: number }>()
  const prs: PR[] = []
  const sorted = sessions.filter((s) => s.status === 'done').sort((a, b) => a.startedAt - b.startedAt)
  for (const s of sorted) {
    for (const ex of s.exercises) {
      if (ex.skipped) continue
      const p = perfOf(ex, s.id, s.date)
      if (!p) continue
      const b = best.get(ex.exerciseId)
      if (b) {
        if (p.maxWeight > b.w) prs.push({ sessionId: s.id, date: s.date, exerciseId: ex.exerciseId, kind: 'peso', weight: p.maxWeight, reps: p.topSetReps })
        else if (p.maxWeight === b.w && p.topSetReps > b.r) prs.push({ sessionId: s.id, date: s.date, exerciseId: ex.exerciseId, kind: 'reps', weight: p.maxWeight, reps: p.topSetReps })
      }
      if (!b || p.maxWeight > b.w || (p.maxWeight === b.w && p.topSetReps > b.r)) best.set(ex.exerciseId, { w: p.maxWeight, r: p.topSetReps })
    }
  }
  return prs
}

/** Récord personal de cada ejercicio (peso máximo y mejor serie a ese peso). */
export function personalRecords(sessions: Session[]): Map<string, { weight: number; reps: number; date: string }> {
  const out = new Map<string, { weight: number; reps: number; date: string }>()
  for (const s of sessions.filter((x) => x.status === 'done')) {
    for (const ex of s.exercises) {
      const p = perfOf(ex, s.id, s.date)
      if (!p) continue
      const b = out.get(ex.exerciseId)
      if (!b || p.maxWeight > b.weight || (p.maxWeight === b.weight && p.topSetReps > b.reps)) {
        out.set(ex.exerciseId, { weight: p.maxWeight, reps: p.topSetReps, date: s.date })
      }
    }
  }
  return out
}

export function setsPerMuscle(sessions: Session[], exMap: Map<string, Exercise>): Partial<Record<Muscle, number>> {
  const out: Partial<Record<Muscle, number>> = {}
  for (const s of sessions) {
    for (const ex of s.exercises) {
      const m = exMap.get(ex.exerciseId)?.muscle
      if (!m) continue
      const n = ex.sets.filter((x) => x.done).length
      out[m] = (out[m] ?? 0) + n
    }
  }
  return out
}

export interface PeriodData {
  sessions: Session[]
  runs: Run[]
  meals: Meal[]
  dayLogs: DayLog[]
  body: BodyEntry[]
}

export interface PeriodSummary {
  from: string
  to: string
  sessions: number
  totalSets: number
  volume: number
  prs: PR[]
  runs: number
  km: number
  runMin: number
  avgProtein: number | null
  foodDays: number
  weightStart: number | null
  weightEnd: number | null
  weightChange: number | null
  waistStart: number | null
  waistEnd: number | null
  waistChange: number | null
  avgWater: number | null
  trainingMin: number
}

function inRange(d: string, from: string, to: string) {
  return d >= from && d <= to
}

/** Resumen de un periodo [from, to]. Peso y cintura comparan con la última medida previa al periodo. */
export function periodSummary(data: PeriodData, from: string, to: string, allPRs?: PR[]): PeriodSummary {
  const ses = data.sessions.filter((s) => s.status === 'done' && inRange(s.date, from, to))
  const runs = data.runs.filter((r) => inRange(r.date, from, to))
  const prs = (allPRs ?? findPRs(data.sessions)).filter((p) => inRange(p.date, from, to))

  // proteína por día con registro
  const byDay = new Map<string, number>()
  for (const m of data.meals.filter((m) => inRange(m.date, from, to))) byDay.set(m.date, (byDay.get(m.date) ?? 0) + m.palms)
  const logs = data.dayLogs.filter((l) => inRange(l.date, from, to))
  for (const l of logs) if (l.extraProtein) byDay.set(l.date, byDay.get(l.date) ?? 0)
  const proteinDays = [...byDay.entries()].map(([date, palms]) => {
    const extra = logs.find((l) => l.date === date)?.extraProtein ?? 0
    return proteinFromMeals([{ palms }], extra)
  }).filter((g) => g > 0)

  const sortedBody = [...data.body].sort((a, b) => a.date.localeCompare(b.date))
  const lastBefore = (key: 'weight' | 'waist', d: string) => {
    const xs = sortedBody.filter((b) => b[key] != null && b.date < d)
    return xs.length ? (xs[xs.length - 1][key] as number) : null
  }
  const lastIn = (key: 'weight' | 'waist') => {
    const xs = sortedBody.filter((b) => b[key] != null && inRange(b.date, from, to))
    return xs.length ? (xs[xs.length - 1][key] as number) : null
  }
  const firstIn = (key: 'weight' | 'waist') => {
    const xs = sortedBody.filter((b) => b[key] != null && inRange(b.date, from, to))
    return xs.length ? (xs[0][key] as number) : null
  }
  const wStart = lastBefore('weight', from) ?? firstIn('weight')
  const wEnd = lastIn('weight')
  const cStart = lastBefore('waist', from) ?? firstIn('waist')
  const cEnd = lastIn('waist')
  const waterLogs = logs.filter((l) => l.water > 0)

  return {
    from,
    to,
    sessions: ses.length,
    totalSets: ses.reduce((a, s) => a + sessionDoneSets(s), 0),
    volume: Math.round(ses.reduce((a, s) => a + sessionVolume(s), 0)),
    prs,
    runs: runs.length,
    km: Math.round(runs.reduce((a, r) => a + (r.distanceKm || 0), 0) * 100) / 100,
    runMin: Math.round(runs.reduce((a, r) => a + (r.durationMin || 0), 0)),
    avgProtein: proteinDays.length ? Math.round(proteinDays.reduce((a, b) => a + b, 0) / proteinDays.length) : null,
    foodDays: proteinDays.length,
    weightStart: wStart,
    weightEnd: wEnd,
    weightChange: wStart != null && wEnd != null ? Math.round((wEnd - wStart) * 100) / 100 : null,
    waistStart: cStart,
    waistEnd: cEnd,
    waistChange: cStart != null && cEnd != null ? Math.round((cEnd - cStart) * 100) / 100 : null,
    avgWater: waterLogs.length ? Math.round((waterLogs.reduce((a, l) => a + l.water, 0) / waterLogs.length) * 10) / 10 : null,
    trainingMin: Math.round(ses.reduce((a, s) => a + (s.durationSec ?? 0), 0) / 60),
  }
}

export function weekRange(anyDate: string): [string, string] {
  const from = weekStart(anyDate)
  return [from, addDays(from, 6)]
}

export function monthRange(anyDate: string): [string, string] {
  const d = parseYmd(anyDate)
  const from = ymd(new Date(d.getFullYear(), d.getMonth(), 1))
  const to = ymd(new Date(d.getFullYear(), d.getMonth() + 1, 0))
  return [from, to]
}

/** Semana cumplida: llegaste a la meta de días de pesas y de carreras. */
export function weekCompleted(sessions: Session[], runs: Run[], weekMonday: string, gymTarget: number, runTarget: number): boolean {
  const to = addDays(weekMonday, 6)
  const gymDays = new Set(sessions.filter((s) => s.status === 'done' && inRange(s.date, weekMonday, to)).map((s) => s.date)).size
  const runCount = runs.filter((r) => inRange(r.date, weekMonday, to)).length
  return gymDays >= gymTarget && runCount >= runTarget
}

/** Racha de semanas cumplidas seguidas. La semana actual suma si ya está cumplida, pero no la rompe. */
export function weekStreak(sessions: Session[], runs: Run[], today: string, gymTarget: number, runTarget: number): number {
  let w = weekStart(today)
  let streak = 0
  if (weekCompleted(sessions, runs, w, gymTarget, runTarget)) streak++
  w = addDays(w, -7)
  // no contar semanas anteriores al primer registro
  const first = [...sessions.map((s) => s.date), ...runs.map((r) => r.date)].sort()[0]
  if (!first) return streak
  while (w >= weekStart(first)) {
    if (!weekCompleted(sessions, runs, w, gymTarget, runTarget)) break
    streak++
    w = addDays(w, -7)
  }
  return streak
}

export type DayStatus = 'gym' | 'run' | 'both' | 'rest' | 'missed' | 'future' | 'today' | 'none'

export function dayStatus(date: string, today: string, sessions: Session[], runs: Run[], days: RoutineDay[], startDate: string): DayStatus {
  const gym = sessions.some((s) => s.status === 'done' && s.date === date)
  const run = runs.some((r) => r.date === date)
  if (gym && run) return 'both'
  if (gym) return 'gym'
  if (run) return 'run'
  if (date > today) return 'future'
  if (date === today) return 'today'
  if (date < startDate) return 'none'
  const wd = parseYmd(date).getDay()
  const planned = days.find((d) => d.weekday === wd)
  if (!planned || planned.type === 'rest') return 'rest'
  return 'missed'
}

/** Racha de días seguidos cumpliendo la meta de proteína. */
export function proteinStreak(meals: Meal[], logs: DayLog[], today: string, targetMin: number): number {
  let d = today
  let streak = 0
  const gramsOn = (date: string) =>
    proteinFromMeals(meals.filter((m) => m.date === date), logs.find((l) => l.date === date)?.extraProtein ?? 0)
  if (gramsOn(d) < targetMin) d = addDays(d, -1) // hoy aún puede completarse
  for (let i = 0; i < 400; i++) {
    if (gramsOn(d) >= targetMin) { streak++; d = addDays(d, -1) } else break
  }
  return streak
}

export { monthKey }

// ---------- "Lo que noté": observaciones automáticas de un periodo ----------
export interface Insight {
  tone: 'good' | 'warn' | 'info'
  text: string
}

export function insights(
  data: PeriodData,
  from: string,
  to: string,
  opts: {
    exName: (id: string) => string
    proteinMin: number
    plannedPerMuscle: Partial<Record<Muscle, number>>
    exMap: Map<string, Exercise>
    weeks: number
    creatineId?: string
    /** sin comida, creatina ni sueño (la app por ahora es solo rutina) */
    onlyTraining?: boolean
  },
): Insight[] {
  const out: Insight[] = []
  const done = data.sessions.filter((s) => s.status === 'done')
  const inP = done.filter((s) => s.date >= from && s.date <= to)
  const before = done.filter((s) => s.date < from)

  // 1. mayores mejoras (1RM estimado) frente a lo mejor que tenías antes del periodo
  const ids = [...new Set(inP.flatMap((s) => s.exercises.map((e) => e.exerciseId)))]
  const gains: { id: string; pct: number }[] = []
  for (const id of ids) {
    const best = (ss: Session[]) => {
      let b = 0
      for (const s of ss) for (const e of s.exercises) if (e.exerciseId === id) { const p = perfOf(e, s.id, s.date); if (p && p.bestE1rm > b) b = p.bestE1rm }
      return b
    }
    const prev = best(before)
    const now = best(inP)
    if (prev > 0 && now > 0) gains.push({ id, pct: Math.round(((now - prev) / prev) * 100) })
  }
  const top = gains.filter((g) => g.pct > 0).sort((a, b) => b.pct - a.pct).slice(0, 3)
  if (top.length) out.push({ tone: 'good', text: `Más mejoraste en: ${top.map((g) => `${opts.exName(g.id)} (+${g.pct}%)`).join(', ')}.` })

  // 2. músculos con menos series de las planeadas
  const sets = setsPerMuscle(inP, opts.exMap)
  const short = (Object.entries(opts.plannedPerMuscle) as [Muscle, number][])
    .map(([m, plan]) => ({ m, plan: plan * opts.weeks, got: sets[m] ?? 0 }))
    .filter((x) => x.plan > 0 && x.got < x.plan * 0.75)
  if (inP.length > 0 && short.length) out.push({ tone: 'warn', text: `Te faltaron series de ${short.map((x) => `${muscleLabel(x.m)} (${x.got}/${x.plan})`).join(', ')}.` })

  // 3. proteína: días en la meta
  const days: string[] = []
  for (let d = from; d <= to; d = addDays(d, 1)) days.push(d)
  const logged = days.map((d) => ({
    d,
    g: proteinFromMeals(data.meals.filter((m) => m.date === d), data.dayLogs.find((l) => l.date === d)?.extraProtein ?? 0),
  })).filter((x) => x.g > 0)
  if (!opts.onlyTraining && logged.length >= 3) {
    const ok = logged.filter((x) => x.g >= opts.proteinMin).length
    const pct = Math.round((ok / logged.length) * 100)
    out.push({ tone: pct >= 70 ? 'good' : 'warn', text: `Llegaste a la meta de proteína ${ok} de ${logged.length} días registrados (${pct}%).` })
  }

  // 4. creatina y sueño
  const logs = data.dayLogs.filter((l) => l.date >= from && l.date <= to)
  if (!opts.onlyTraining && opts.creatineId && logs.length >= 3) {
    const c = logs.filter((l) => l.habits[opts.creatineId as string]).length
    if (c < logs.length * 0.8) out.push({ tone: 'warn', text: `Creatina: ${c} de ${logs.length} días. Funciona si la tomas todos los días, incluso los de descanso.` })
  }
  const sleeps = logs.filter((l) => l.sleepHours != null).map((l) => l.sleepHours as number)
  if (!opts.onlyTraining && sleeps.length >= 3) {
    const avg = Math.round((sleeps.reduce((a, b) => a + b, 0) / sleeps.length) * 10) / 10
    out.push({ tone: avg >= 7 ? 'good' : 'warn', text: `Dormiste ${avg} h en promedio${avg < 7 ? ': por debajo de 7 h cuesta recuperar y bajar grasa' : ''}.` })
  }

  // 5. km frente al periodo anterior de igual largo
  const len = days.length
  const pFrom = addDays(from, -len)
  const pTo = addDays(from, -1)
  const km = (a: string, b: string) => data.runs.filter((r) => r.date >= a && r.date <= b).reduce((s, r) => s + (r.distanceKm || 0), 0)
  const kNow = km(from, to)
  const kPrev = km(pFrom, pTo)
  if (kNow > 0 && kPrev > 0) {
    const diff = Math.round((kNow - kPrev) * 10) / 10
    out.push({ tone: diff >= 0 ? 'good' : 'info', text: `Corriste ${Math.round(kNow * 10) / 10} km (${diff >= 0 ? '+' : ''}${diff} km frente al periodo anterior).` })
  }

  // 6. tiempo por sesión
  const durs = inP.map((s) => s.durationSec ?? 0).filter((d) => d > 0)
  if (durs.length >= 2) {
    const avgMin = Math.round(durs.reduce((a, b) => a + b, 0) / durs.length / 60)
    if (avgMin > 100) out.push({ tone: 'info', text: `Tus sesiones duran ${avgMin} min en promedio: si te falta tiempo, recorta descanso a 60–90 s en los aislados.` })
  }
  return out
}
