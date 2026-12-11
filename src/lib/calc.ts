// Cálculos puros: ritmo, proteína, volumen, 1RM estimado, medias móviles.
import type { Meal, Session, SessionExercise, SetEntry } from '../db/types'
import { addDays } from './dates'

export const PROTEIN_PER_PALM = 24 // g por palma (Precision Nutrition)
export const PROTEIN_PER_EGG = 6

/** Ritmo en min/km. null si faltan datos. */
export function pace(durationMin: number, distanceKm: number): number | null {
  if (!durationMin || !distanceKm || durationMin <= 0 || distanceKm <= 0) return null
  return durationMin / distanceKm
}

/** 6.5 → "6:30" */
export function formatPace(p: number | null): string {
  if (p == null || !isFinite(p)) return '–'
  let min = Math.floor(p)
  let sec = Math.round((p - min) * 60)
  if (sec === 60) { min += 1; sec = 0 }
  return `${min}:${String(sec).padStart(2, '0')}`
}

export function speedKmh(durationMin: number, distanceKm: number): number | null {
  if (!durationMin || !distanceKm) return null
  return distanceKm / (durationMin / 60)
}

export function roundTo(x: number, step: number): number {
  return Math.round(x / step) * step
}

/** Meta de proteína: 1.6–2 g por kg, redondeado a 5 g (74 kg → 120–150 g, como el PDF). */
export function proteinTarget(weightKg: number): { min: number; max: number } {
  return { min: roundTo(weightKg * 1.6, 5), max: roundTo(weightKg * 2, 5) }
}

export function proteinFromMeals(meals: Pick<Meal, 'palms'>[], extraGrams = 0): number {
  const palms = meals.reduce((a, m) => a + (m.palms || 0), 0)
  return Math.round(palms * PROTEIN_PER_PALM + (extraGrams || 0))
}

export function portionTotals(meals: Pick<Meal, 'palms' | 'fists' | 'cups' | 'thumbs'>[]) {
  return meals.reduce(
    (a, m) => ({ palms: a.palms + m.palms, fists: a.fists + m.fists, cups: a.cups + m.cups, thumbs: a.thumbs + m.thumbs }),
    { palms: 0, fists: 0, cups: 0, thumbs: 0 },
  )
}

/** Metas diarias por porciones (4 comidas): proteína 1–2 palmas, 2 puños, 2 manos, 2 pulgares por comida. */
export function portionTargets(carbCuts: number) {
  return { palmsMin: 4, palmsMax: 8, fists: 8, cups: Math.max(0, 8 - carbCuts), thumbs: 8 }
}

export function doneSets(sets: SetEntry[]): SetEntry[] {
  return sets.filter((s) => s.done && (s.reps ?? 0) > 0)
}

/** Volumen = Σ peso × repeticiones de las series hechas. */
export function setVolume(sets: SetEntry[]): number {
  return doneSets(sets).reduce((a, s) => a + (s.weight ?? 0) * (s.reps ?? 0), 0)
}

export function sessionVolume(s: Session): number {
  return s.exercises.reduce((a, e) => a + setVolume(e.sets), 0)
}

export function sessionDoneSets(s: Session): number {
  return s.exercises.reduce((a, e) => a + doneSets(e.sets).length, 0)
}

export function sessionPlannedSets(s: Session): number {
  return s.exercises.filter((e) => !e.skipped).reduce((a, e) => a + e.sets.length, 0)
}

/** 1RM estimado (Epley). */
export function e1rm(weight: number, reps: number): number {
  if (!weight || !reps) return 0
  if (reps === 1) return weight
  return Math.round(weight * (1 + reps / 30) * 10) / 10
}

/** Rendimiento de un ejercicio en una sesión. */
export interface ExercisePerf {
  sessionId: string
  date: string
  maxWeight: number
  topSetReps: number // mejor serie al peso máximo
  totalReps: number
  setsDone: number
  volume: number
  bestE1rm: number
}

export function perfOf(ex: SessionExercise, sessionId: string, date: string): ExercisePerf | null {
  const ds = doneSets(ex.sets)
  if (ds.length === 0) return null
  const maxWeight = Math.max(...ds.map((s) => s.weight ?? 0))
  const topSetReps = Math.max(...ds.filter((s) => (s.weight ?? 0) === maxWeight).map((s) => s.reps ?? 0))
  return {
    sessionId,
    date,
    maxWeight,
    topSetReps,
    totalReps: ds.reduce((a, s) => a + (s.reps ?? 0), 0),
    setsDone: ds.length,
    volume: setVolume(ds),
    bestE1rm: Math.max(...ds.map((s) => e1rm(s.weight ?? 0, s.reps ?? 0))),
  }
}

/** Historial de un ejercicio en sesiones terminadas, de la más antigua a la más reciente. */
export function exerciseHistory(sessions: Session[], exerciseId: string): ExercisePerf[] {
  const out: ExercisePerf[] = []
  const sorted = [...sessions].filter((s) => s.status === 'done').sort((a, b) => a.startedAt - b.startedAt)
  for (const s of sorted) {
    const exs = s.exercises.filter((e) => e.exerciseId === exerciseId && !e.skipped)
    if (exs.length === 0) continue
    const merged: SessionExercise = { ...exs[0], sets: exs.flatMap((e) => e.sets) }
    const p = perfOf(merged, s.id, s.date)
    if (p) out.push(p)
  }
  return out
}

/** Última vez que hiciste ese ejercicio (sesión terminada), para mostrar "la vez anterior". */
export function lastExerciseEntry(sessions: Session[], exerciseId: string, excludeSessionId?: string): { session: Session; ex: SessionExercise } | null {
  const sorted = [...sessions]
    .filter((s) => s.status === 'done' && s.id !== excludeSessionId)
    .sort((a, b) => b.startedAt - a.startedAt)
  for (const s of sorted) {
    const ex = s.exercises.find((e) => e.exerciseId === exerciseId && !e.skipped && doneSets(e.sets).length > 0)
    if (ex) return { session: s, ex }
  }
  return null
}

/** Media móvil de N días (por defecto 7) sobre puntos con fecha. */
export function movingAverage(points: { date: string; value: number }[], windowDays = 7) {
  const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date))
  return sorted.map((p) => {
    const from = addDays(p.date, -(windowDays - 1))
    const win = sorted.filter((q) => q.date >= from && q.date <= p.date)
    const avg = win.reduce((a, q) => a + q.value, 0) / win.length
    return { date: p.date, value: p.value, avg: Math.round(avg * 100) / 100 }
  })
}

const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25]

/** Discos por lado para llegar a un peso total con barra. null si no se puede. */
export function platesPerSide(total: number, barKg = 20): number[] | null {
  let side = (total - barKg) / 2
  if (side < 0) return null
  const out: number[] = []
  for (const p of PLATES) {
    while (side >= p - 1e-9) { out.push(p); side = Math.round((side - p) * 100) / 100 }
  }
  return side > 0.01 ? null : out
}

/** Hora estimada de fin de la sesión según tu ritmo real (o descanso + 45 s por serie al inicio). */
export function sessionEta(startedAt: number, now: number, done: number, planned: number, restSec: number): number {
  const remaining = Math.max(0, planned - done)
  const perSet = done >= 3 ? (now - startedAt) / done : (restSec + 45) * 1000
  return now + remaining * perSet
}

export function fmtKg(n: number | null | undefined): string {
  if (n == null) return '–'
  return `${Number.isInteger(n) ? n : n.toFixed(1)} kg`
}

export function fmtNum(n: number, dec = 1): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(dec)
}
