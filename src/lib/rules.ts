// Reglas "inteligentes" (sin IA externa). Todas son funciones puras y tienen pruebas.
import type { BodyEntry, Exercise, Run, Session, SessionExercise } from '../db/types'
import { doneSets, perfOf, type ExercisePerf } from './calc'
import { addDays, daysBetween, weekStart } from './dates'

// ---------- 1. Subir peso ----------
export interface Progression {
  kind: 'increase' | 'harder' | 'time'
  text: string
  nextWeight?: number
}

/**
 * Si en la última sesión completaste todas las series en el tope del rango, toca subir:
 * +2.5 kg con barra, +1 a 2 kg con mancuerna, un escalón en máquina/polea.
 */
export function progressionSuggestion(last: SessionExercise, ex: Exercise): Progression | null {
  const ds = doneSets(last.sets)
  if (ds.length === 0 || ds.length < last.sets.length) return null
  const allTop = ds.every((s) => (s.reps ?? 0) >= last.repMax)
  if (!allTop) return null
  const maxW = Math.max(...ds.map((s) => s.weight ?? 0))
  if (ex.kind === 'time') {
    return { kind: 'time', text: `Completaste ${last.repMax} s en todas: sube a ${last.repMax + 5} s o hazlo más rápido.` }
  }
  switch (ex.equipment) {
    case 'barra':
      return { kind: 'increase', text: `Sube +2.5 kg: prueba ${fmt(maxW + 2.5)} kg.`, nextWeight: maxW + 2.5 }
    case 'mancuerna':
      return { kind: 'increase', text: `Sube +1 a 2 kg (la mancuerna siguiente): prueba ${fmt(maxW + 2)} kg.`, nextWeight: maxW + 2 }
    case 'maquina':
    case 'polea':
      return { kind: 'increase', text: `Sube un escalón en la ${ex.equipment === 'polea' ? 'polea' : 'máquina'} (la placa siguiente).` }
    case 'corporal':
      if (maxW > 0) return { kind: 'increase', text: `Agrega +2.5 kg de lastre: ${fmt(maxW + 2.5)} kg.`, nextWeight: maxW + 2.5 }
      return { kind: 'harder', text: 'Llegaste al tope: hazlo más difícil (baja en 3 s, pausa abajo, lastre o menos asistencia).' }
  }
}

function fmt(n: number) {
  return Number.isInteger(n) ? String(n) : n.toFixed(1)
}

// ---------- 2. Estancamiento ----------
/**
 * Estancado si en las últimas 3 sesiones no mejoraste ni en peso ni en repeticiones
 * respecto a la sesión anterior a esas 3. Necesita 4 sesiones.
 */
export function isStagnant(history: ExercisePerf[]): boolean {
  if (history.length < 4) return false
  const ref = history[history.length - 4]
  const win = history.slice(-3)
  const improved = win.some(
    (w) =>
      w.maxWeight > ref.maxWeight ||
      (w.maxWeight >= ref.maxWeight && (w.topSetReps > ref.topSetReps || w.totalReps > ref.totalReps)),
  )
  return !improved
}

export const STAGNATION_TIPS = [
  'Duerme 7 h o más estos días.',
  'Prueba una semana bajando 10% el peso y vuelve a subir.',
  'Revisa la técnica con la animación: baja en 2 s y aprieta arriba.',
  'Pídele al profe otra máquina para el mismo músculo un par de semanas.',
]

// ---------- 3. Recuperación ----------
export interface RecoveryCheck {
  compared: number
  dropped: number
  flag: boolean
  droppedNames: string[]
}

/**
 * Si en esta sesión bajan las repeticiones (por serie, sin haber subido peso) respecto a la vez
 * anterior en la mayoría de los ejercicios, conviene quitar 1 serie por ejercicio la semana siguiente.
 */
export function recoveryCheck(
  current: Session,
  previousOf: (exerciseId: string) => ExercisePerf | null,
  nameOf: (exerciseId: string) => string = (id) => id,
): RecoveryCheck {
  let compared = 0
  let dropped = 0
  const droppedNames: string[] = []
  for (const ex of current.exercises) {
    if (ex.skipped) continue
    const cur = perfOf(ex, current.id, current.date)
    const prev = previousOf(ex.exerciseId)
    if (!cur || !prev) continue
    compared++
    const curAvg = cur.totalReps / cur.setsDone
    const prevAvg = prev.totalReps / prev.setsDone
    if (curAvg < prevAvg && cur.maxWeight <= prev.maxWeight) {
      dropped++
      droppedNames.push(nameOf(ex.exerciseId))
    }
  }
  return { compared, dropped, droppedNames, flag: compared >= 3 && dropped > compared / 2 }
}

// ---------- 4. Ritmo de bajada de peso ----------
export function weeklyWeightAverages(entries: Pick<BodyEntry, 'date' | 'weight'>[]) {
  const byWeek = new Map<string, number[]>()
  for (const e of entries) {
    if (e.weight == null) continue
    const w = weekStart(e.date)
    byWeek.set(w, [...(byWeek.get(w) ?? []), e.weight])
  }
  return [...byWeek.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([week, ws]) => ({ week, avg: Math.round((ws.reduce((a, b) => a + b, 0) / ws.length) * 100) / 100 }))
}

export interface WeightPace {
  changePerWeek: number // negativo = bajando
  tooFast: boolean // baja más de 0.4 kg/semana
  gaining: boolean // sube más de 0.25 kg/semana
}

export function weightPace(entries: Pick<BodyEntry, 'date' | 'weight'>[], maxLoss = 0.4): WeightPace | null {
  const avgs = weeklyWeightAverages(entries)
  if (avgs.length < 2) return null
  const a = avgs[avgs.length - 2]
  const b = avgs[avgs.length - 1]
  const weeks = Math.max(1, Math.round(daysBetween(a.week, b.week) / 7))
  const changePerWeek = Math.round(((b.avg - a.avg) / weeks) * 100) / 100
  return { changePerWeek, tooFast: -changePerWeek > maxLoss, gaining: changePerWeek > 0.25 }
}

// ---------- 5. Cintura ----------
/** La cintura no bajó en 3 semanas: última medida ≥ medida de hace 21 días o más. */
export function waistStalled(entries: Pick<BodyEntry, 'date' | 'waist'>[]): boolean {
  const ws = entries.filter((e) => e.waist != null).sort((a, b) => a.date.localeCompare(b.date))
  if (ws.length < 2) return false
  const last = ws[ws.length - 1]
  const cutoff = addDays(last.date, -21)
  const older = ws.filter((e) => e.date <= cutoff)
  if (older.length === 0) return false
  const ref = older[older.length - 1]
  return (last.waist as number) >= (ref.waist as number)
}

// ---------- 6. Proteína ----------
/** A las 6 p. m. (o la hora configurada) vas por debajo del 60% de la meta. */
export function proteinLow(now: Date, proteinG: number, targetMin: number, alertHour = 18): boolean {
  return now.getHours() >= alertHour && proteinG < 0.6 * targetMin
}

// ---------- 7. Codo derecho ----------
/** La molestia del codo va en aumento en las últimas sesiones donde la anotaste. */
export function elbowRising(sessions: Pick<Session, 'startedAt' | 'elbowPain' | 'status'>[]): boolean {
  const vals = sessions
    .filter((s) => s.status === 'done' && s.elbowPain != null)
    .sort((a, b) => a.startedAt - b.startedAt)
    .map((s) => s.elbowPain as number)
  if (vals.length < 2) return false
  const n = vals.length
  if (n >= 3 && vals[n - 3] < vals[n - 2] && vals[n - 2] < vals[n - 1]) return true
  return vals[n - 1] >= 5 && vals[n - 1] > vals[n - 2]
}

// ---------- 8. Progresión de trote/caminata ----------
export interface RunPlan {
  trotMin: number
  walkMin: number
  text: string
}

/** Sugiere el siguiente intervalo de trote/caminata según cómo te fue la última vez. */
export function nextRunPlan(runs: Run[]): RunPlan {
  const alt = [...runs].sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt)
  const last = alt[alt.length - 1]
  if (!last) return { trotMin: 3, walkMin: 1, text: 'Empieza con 3 min trotando y 1 min caminando.' }
  if (!last.alternated) return { trotMin: 0, walkMin: 0, text: 'Ya corres continuo: mantén un ritmo en el que puedas hablar y suma minutos poco a poco.' }
  const trot = last.trotMin ?? 3
  const walk = last.walkMin ?? 1
  if ((last.feeling ?? 3) <= 2) return { trotMin: trot, walkMin: walk, text: `La última vez costó: repite ${trot} min trotando / ${walk} caminando.` }
  if (trot >= 10) return { trotMin: 0, walkMin: 0, text: 'Ya aguantas 10 min trotando: prueba correr continuo 20–30 min.' }
  return { trotMin: trot + 1, walkMin: walk, text: `Te fue bien: sube a ${trot + 1} min trotando / ${walk} caminando.` }
}

// ---------- 9. ¿Vas bien? (cintura vs. fuerza) ----------
export interface RecompVerdict {
  status: 'bien' | 'pierde-fuerza' | 'cintura-quieta' | 'revisar' | 'faltan-datos'
  waistChange: number | null // cm en ~4 semanas
  strengthPct: number | null // % de cambio del 1RM estimado promedio
  title: string
  text: string
}

/**
 * "Lo que manda es la cintura: si baja mientras los pesos que levantas suben, vas bien."
 * Cintura: última medida vs. la de hace 2–6 semanas. Fuerza: mejor 1RM est. de las últimas
 * 2 semanas vs. las 4 semanas anteriores, promedio entre ejercicios.
 */
export function recompVerdict(
  body: Pick<BodyEntry, 'date' | 'waist'>[],
  sessions: Session[],
  today: string,
): RecompVerdict {
  const ws = body.filter((b) => b.waist != null).sort((a, b) => a.date.localeCompare(b.date))
  let waistChange: number | null = null
  if (ws.length >= 2) {
    const last = ws[ws.length - 1]
    const ref = [...ws].reverse().find((w) => daysBetween(w.date, last.date) >= 14 && daysBetween(w.date, last.date) <= 45)
    if (ref) waistChange = Math.round(((last.waist as number) - (ref.waist as number)) * 10) / 10
  }

  const recentFrom = addDays(today, -13)
  const prevFrom = addDays(today, -41)
  const best = new Map<string, { recent: number; prev: number }>()
  for (const s of sessions) {
    if (s.status !== 'done' || s.date < prevFrom) continue
    for (const e of s.exercises) {
      const p = perfOf(e, s.id, s.date)
      if (!p || p.bestE1rm === 0) continue
      const cur = best.get(e.exerciseId) ?? { recent: 0, prev: 0 }
      if (s.date >= recentFrom) cur.recent = Math.max(cur.recent, p.bestE1rm)
      else cur.prev = Math.max(cur.prev, p.bestE1rm)
      best.set(e.exerciseId, cur)
    }
  }
  const pcts = [...best.values()].filter((b) => b.recent > 0 && b.prev > 0).map((b) => ((b.recent - b.prev) / b.prev) * 100)
  const strengthPct = pcts.length >= 2 ? Math.round((pcts.reduce((a, b) => a + b, 0) / pcts.length) * 10) / 10 : null

  if (waistChange == null || strengthPct == null) {
    return {
      status: 'faltan-datos', waistChange, strengthPct, title: 'Aún faltan datos',
      text: `Necesito ${waistChange == null ? '2 medidas de cintura separadas por 2 semanas o más' : ''}${waistChange == null && strengthPct == null ? ' y ' : ''}${strengthPct == null ? 'unas semanas de sesiones registradas' : ''}.`,
    }
  }
  const waistDown = waistChange <= -0.5
  const waistUp = waistChange >= 0.5
  const stronger = strengthPct >= 1
  const weaker = strengthPct <= -2
  if (waistDown && !weaker) {
    return { status: 'bien', waistChange, strengthPct, title: '✅ Vas bien', text: `La cintura baja (${waistChange} cm) y la fuerza ${stronger ? `sube (+${strengthPct}%)` : 'se mantiene'}. Sigue igual.` }
  }
  if (waistDown && weaker) {
    return { status: 'pierde-fuerza', waistChange, strengthPct, title: '⚠️ Bajas grasa pero pierdes fuerza', text: `Cintura ${waistChange} cm, fuerza ${strengthPct}%. Come un poco más (1 mano de carbohidrato en la comida post-entreno), llega a tu proteína y duerme 7 h.` }
  }
  if (!waistDown && stronger) {
    return {
      status: 'cintura-quieta', waistChange, strengthPct,
      title: waistUp ? '💪 Ganas fuerza, pero la cintura sube' : '💪 Ganas fuerza, la cintura no se mueve',
      text: `Fuerza +${strengthPct}%, cintura ${waistChange > 0 ? '+' : ''}${waistChange} cm. Para que baje, quita 1 mano de carbohidrato o 1 pulgar de grasa en una comida (no en la de después de entrenar) y evita gaseosas.`,
    }
  }
  return { status: 'revisar', waistChange, strengthPct, title: '🔎 Revisa comida y descanso', text: `Cintura ${waistChange > 0 ? '+' : ''}${waistChange} cm, fuerza ${strengthPct > 0 ? '+' : ''}${strengthPct}%. Revisa porciones (sobre todo carbohidrato y grasa), gaseosas, sueño y que estés llegando al fallo.` }
}
