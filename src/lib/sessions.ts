import { db, getSettings, uid } from '../db/db'
import type { RoutineDay, RoutineItem, Session, SessionExercise } from '../db/types'
import { doneSets, sessionDoneSets, sessionVolume } from './calc'
import { addDays, weekStart, ymd } from './dates'

export async function getActiveSession(): Promise<Session | undefined> {
  const act = await db.sessions.where('status').equals('active').toArray()
  return act.sort((a, b) => b.startedAt - a.startedAt)[0]
}

/** Crea una sesión a partir de un día de la rutina. Si hay una activa, devuelve esa. */
export async function startSession(dayId: string): Promise<string> {
  const active = await getActiveSession()
  if (active) return active.id
  const day = await db.days.get(dayId)
  if (!day) throw new Error('Día no encontrado')
  const items = (await db.items.where('dayId').equals(dayId).toArray()).sort((a, b) => a.order - b.order)
  const settings = await getSettings()
  const today = ymd()
  const deload = settings.deloadWeek === weekStart(today)
  const exercises: SessionExercise[] = items.map((it) => {
    const n = deload ? Math.max(1, it.sets - 1) : it.sets
    return {
      key: uid(),
      exerciseId: it.exerciseId,
      repMin: it.repMin,
      repMax: it.repMax,
      tip: it.tip,
      sets: Array.from({ length: n }, () => ({ weight: null, reps: null, done: false })),
    }
  })
  const s: Session = {
    id: uid(),
    dayId,
    dayName: day.name,
    date: today,
    startedAt: Date.now(),
    status: 'active',
    deload,
    exercises,
  }
  await db.sessions.put(s)
  return s.id
}

/** Sesión vacía con el profe: vas agregando cada ejercicio cuando te lo dice. */
export async function startFreeSession(): Promise<string> {
  const active = await getActiveSession()
  if (active) return active.id
  const s: Session = { id: uid(), dayId: 'profe', dayName: 'Con el profe', date: ymd(), startedAt: Date.now(), status: 'active', exercises: [] }
  await db.sessions.put(s)
  return s.id
}

/** Rango de reps para repetir un ejercicio: el que hiciste, con al menos 3 de margen (15,15,15 → 12–15). */
export function repRangeFrom(e: SessionExercise): [number, number] {
  const reps = doneSets(e.sets).map((x) => x.reps as number)
  if (reps.length === 0) return [e.repMin, e.repMax]
  const hi = Math.max(...reps)
  const lo = Math.min(Math.min(...reps), Math.max(1, hi - 3))
  return [lo, hi]
}

/** Arma el día de rutina y sus ejercicios a partir de una sesión (para repetir lo que hiciste con el profe). */
export function routineFromSession(s: Session, dayId: string, name: string, order: number): { day: RoutineDay; items: RoutineItem[] } {
  const day: RoutineDay = { id: dayId, name, weekday: null, type: 'gym', order, note: `Copiada de tu sesión del ${s.date}.` }
  const items = s.exercises
    .filter((e) => !e.skipped && e.sets.length > 0)
    .map((e, i) => {
      const [repMin, repMax] = repRangeFrom(e)
      const sets = Math.max(doneSets(e.sets).length, 1)
      return { id: `${dayId}-${i + 1}-${e.exerciseId}`, dayId, exerciseId: e.exerciseId, order: i + 1, sets, repMin, repMax, tip: e.tip }
    })
  return { day, items }
}

export async function saveSessionAsRoutine(s: Session, name: string): Promise<RoutineDay> {
  const days = await db.days.toArray()
  const order = Math.min(0, ...days.map((d) => d.order)) - 1 // arriba de todo en Rutina
  const { day, items } = routineFromSession(s, `profe-u-${uid()}`, name, order)
  await db.transaction('rw', db.days, db.items, async () => {
    await db.days.put(day)
    await db.items.bulkPut(items)
  })
  return day
}

/** Termina la sesión: guarda duración, series hechas y volumen total. */
export async function finishSession(id: string, extra: Pick<Session, 'energy' | 'elbowPain' | 'notes'>): Promise<Session | undefined> {
  const s = await db.sessions.get(id)
  if (!s) return
  const now = Date.now()
  const lastDone = Math.max(0, ...s.exercises.flatMap((e) => e.sets.map((x) => x.doneAt ?? 0)))
  // si te olvidaste de terminarla, cortamos la duración en la última serie + 2 min
  const endedAt = lastDone && now - lastDone > 30 * 60_000 ? lastDone + 2 * 60_000 : now
  const done: Session = {
    ...s,
    ...extra,
    status: 'done',
    endedAt,
    durationSec: Math.round((endedAt - s.startedAt) / 1000),
    totalSets: sessionDoneSets(s),
    volume: Math.round(sessionVolume(s)),
    // se guardan también las series no hechas: así "subir peso" sabe si completaste todas
    exercises: s.exercises,
  }
  // ejercicios sin ninguna serie hecha quedan como saltados
  done.exercises = done.exercises.map((e) => (doneSets(e.sets).length === 0 ? { ...e, skipped: true } : e))
  await db.sessions.put(done)
  return done
}

export async function discardSession(id: string) {
  await db.sessions.delete(id)
}

/** Día de pesas siguiente en la rotación, según la última sesión hecha (para retomar si faltaste). */
export function nextInRotation(days: RoutineDay[], sessions: Session[]): RoutineDay | undefined {
  // la rotación es la semana fija; los días extra (con el profe) se eligen a mano
  const fixed = days.filter((d) => d.type === 'gym' && d.weekday != null)
  const gym = (fixed.length ? fixed : days.filter((d) => d.type === 'gym')).sort((a, b) => a.order - b.order)
  if (gym.length === 0) return undefined
  const ids = new Set(gym.map((d) => d.id))
  const last = sessions.filter((s) => s.status === 'done' && ids.has(s.dayId)).sort((a, b) => b.startedAt - a.startedAt)[0]
  if (!last) return gym[0]
  const i = gym.findIndex((d) => d.id === last.dayId)
  return gym[(i + 1) % gym.length]
}

/** Días de pesas de esta semana que ya pasaron y no hiciste. */
export function missedThisWeek(days: RoutineDay[], sessions: Session[], today: string, startDate = '0000-00-00'): RoutineDay[] {
  const mon = weekStart(today)
  const todayDow = (new Date().getDay() + 6) % 7
  // días antes de empezar el plan no cuentan como faltas
  const startDow = startDate > mon ? Math.round((new Date(startDate + 'T00:00').getTime() - new Date(mon + 'T00:00').getTime()) / 86400000) : 0
  const week = sessions.filter((s) => s.status === 'done' && s.date >= mon)
  const doneIds = new Set(week.map((s) => s.dayId))
  // si ese día entrenaste otra cosa (por ejemplo con el profe), tampoco es falta
  const doneDates = new Set(week.map((s) => s.date))
  const dow = (d: RoutineDay) => ((d.weekday as number) + 6) % 7
  return days
    .filter((d) => d.type === 'gym' && d.weekday != null)
    .filter((d) => dow(d) < todayDow && dow(d) >= startDow)
    .filter((d) => !doneIds.has(d.id) && !doneDates.has(addDays(mon, dow(d))))
    .sort((a, b) => a.order - b.order)
}

export function todaysDay(days: RoutineDay[], date = new Date()): RoutineDay | undefined {
  return days.find((d) => d.weekday === date.getDay())
}
