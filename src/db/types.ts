// Modelo de datos de JD Workout. Todo vive en IndexedDB (Dexie), en el teléfono.

export type Equipment = 'barra' | 'mancuerna' | 'maquina' | 'polea' | 'corporal'
export type Muscle =
  | 'pecho' | 'triceps' | 'espalda' | 'trapecio' | 'biceps' | 'antebrazo' | 'hombros' | 'abdomen' | 'piernas' | 'gluteo' | 'gemelos'
export type DayType = 'gym' | 'run' | 'rest'
export type MealSlot = 'desayuno' | 'almuerzo' | 'preentreno' | 'cena' | 'extra'

/** Un movimiento. El historial se ata a su id, así renombrarlo no borra nada. */
export interface Exercise {
  id: string
  name: string
  equipment: Equipment
  muscle: Muscle
  kind: 'reps' | 'time' // time: mountain climbers (segundos)
  perSide?: boolean
  tiktokQuery: string
  youtubeQuery?: string
  barbellSafety?: boolean // aviso de no ir al fallo sin asistencia
  setup?: string // ajuste fijo de la máquina (asiento, altura de polea…)
}

/** Día de la rutina (Lunes: Pecho + tríceps, etc.). weekday usa getDay(): 0 domingo … 6 sábado. */
export interface RoutineDay {
  id: string
  name: string
  weekday: number | null
  type: DayType
  order: number
  note?: string
}

/** Un ejercicio dentro de un día, con sus series y rango. */
export interface RoutineItem {
  id: string
  dayId: string
  exerciseId: string
  order: number
  sets: number
  repMin: number
  repMax: number
  tip: string
}

export interface SetEntry {
  weight: number | null
  reps: number | null // repeticiones, o segundos si el ejercicio es de tiempo
  done: boolean
  doneAt?: number
}

/** Copia del ejercicio dentro de una sesión: se puede reordenar o saltar sin tocar la rutina. */
export interface SessionExercise {
  key: string
  exerciseId: string
  repMin: number
  repMax: number
  tip: string
  skipped?: boolean
  note?: string
  sets: SetEntry[]
}

export interface Session {
  id: string
  dayId: string
  dayName: string
  date: string // YYYY-MM-DD local
  startedAt: number
  endedAt?: number
  status: 'active' | 'done'
  durationSec?: number
  totalSets?: number
  volume?: number
  energy?: number // 1–5
  elbowPain?: number // 0–10 (codo derecho)
  notes?: string
  deload?: boolean
  exercises: SessionExercise[]
}

export interface Run {
  id: string
  date: string
  durationMin: number
  distanceKm: number
  alternated: boolean
  trotMin?: number
  walkMin?: number
  feeling?: number // 1–5
  laps?: number[] // ms de cada vuelta
  notes?: string
  createdAt: number
}

export interface Meal {
  id: string // `${date}:${slot}`
  date: string
  slot: MealSlot
  text: string
  palms: number // proteína (≈24 g c/u)
  fists: number // verduras
  cups: number // carbohidratos
  thumbs: number // grasas
}

export interface DayLog {
  date: string
  water: number // vasos
  habits: Record<string, boolean>
  extraProtein: number // g sueltos (scoop, huevos…)
  sleepHours?: number
  note?: string
}

export interface BodyEntry {
  id: string
  date: string
  weight?: number
  waist?: number
  note?: string
}

export interface Photo {
  id: string
  date: string
  pose: 'frente' | 'lado' | 'espalda'
  blob: Blob
  createdAt: number
}

export interface Video {
  id: string
  exerciseId: string
  url: string
  note: string
  createdAt: number
}

export interface Favorite {
  id: string
  name: string
  slot?: MealSlot
  text: string
  palms: number
  fists: number
  cups: number
  thumbs: number
  extraProtein?: number
}

export interface HabitDef {
  id: string
  name: string
}

export interface Settings {
  restSec: number
  smartRest?: boolean // +30 s en los ejercicios grandes (8–12 reps)
  barKg?: number // peso de la barra para la calculadora de discos
  trainTime?: string // hora a la que entrenas, para los recordatorios
  creatineTime?: string
  badge?: boolean // número en el ícono
  sound: boolean
  vibrate: boolean
  wakeLock: boolean
  autoProtein: boolean
  proteinMin: number
  proteinMax: number
  proteinAlertHour: number
  waterGlasses: number
  glassMl: number
  gymTarget: number
  runTarget: number
  habits: HabitDef[]
  carbCuts: number // en cuántas comidas quitas 1 mano de carbohidrato
  deloadWeek?: string // lunes (YYYY-MM-DD) de la semana con 1 serie menos
  startDate: string
  lastExport?: number
  heightCm?: number
}

export interface KV {
  key: string
  value: unknown
}
