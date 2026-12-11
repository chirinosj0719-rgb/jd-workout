import Dexie, { type Table } from 'dexie'
import type {
  BodyEntry, DayLog, Exercise, Favorite, KV, Meal, Photo, RoutineDay, RoutineItem, Run, Session, Settings, Video,
} from './types'
import { SEED_DAYS, SEED_EXERCISES, SEED_FAVORITES, defaultSettings, seedItems, INITIAL_WEIGHT } from './seed'
import { ymd } from '../lib/dates'

export class JDB extends Dexie {
  exercises!: Table<Exercise, string>
  days!: Table<RoutineDay, string>
  items!: Table<RoutineItem, string>
  sessions!: Table<Session, string>
  runs!: Table<Run, string>
  meals!: Table<Meal, string>
  dayLogs!: Table<DayLog, string>
  body!: Table<BodyEntry, string>
  photos!: Table<Photo, string>
  videos!: Table<Video, string>
  favorites!: Table<Favorite, string>
  kv!: Table<KV, string>

  constructor() {
    super('jd-workout')
    this.version(1).stores({
      exercises: 'id',
      days: 'id, order',
      items: 'id, dayId, exerciseId',
      sessions: 'id, date, status, dayId',
      runs: 'id, date',
      meals: 'id, date',
      dayLogs: 'date',
      body: 'id, date',
      photos: 'id, date',
      videos: 'id, exerciseId',
      favorites: 'id',
      kv: 'key',
    })
  }
}

export const db = new JDB()

/** id único (crypto.randomUUID no existe en http de la red local). */
export function uid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    try { return crypto.randomUUID() } catch { /* contexto no seguro */ }
  }
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10)
}

export const SETTINGS_KEY = 'settings'

export async function getSettings(): Promise<Settings> {
  const row = await db.kv.get(SETTINGS_KEY)
  const base = defaultSettings(ymd())
  return { ...base, ...((row?.value as Partial<Settings>) ?? {}) }
}

export async function saveSettings(patch: Partial<Settings>): Promise<void> {
  // en transacción: dos toques seguidos no se pisan
  await db.transaction('rw', db.kv, async () => {
    const cur = await getSettings()
    await db.kv.put({ key: SETTINGS_KEY, value: { ...cur, ...patch } })
  })
}

export async function getKV<T>(key: string, fallback: T): Promise<T> {
  const row = await db.kv.get(key)
  return (row?.value as T) ?? fallback
}

export async function setKV(key: string, value: unknown): Promise<void> {
  await db.kv.put({ key, value })
}

/**
 * Cada vez que se agrega una rutina nueva (por ejemplo, otra sesión con el profe) se sube SEED_VERSION
 * y se anotan aquí los días nuevos: así le llegan también a quien ya tenía la app instalada.
 */
const SEED_VERSION = 3
// v3: solo ejercicios nuevos del catálogo (máquinas de piernas, poleas…)
const NEW_DAYS: Record<number, string[]> = { 2: ['profe-1'] }

async function migrateSeed(): Promise<void> {
  const v = await getKV<number>('seedVersion', 1)
  if (v >= SEED_VERSION) return
  await db.transaction('rw', [db.exercises, db.days, db.items, db.kv], async () => {
    // ejercicios nuevos del catálogo, sin tocar los que ya editaste
    for (const e of SEED_EXERCISES) if (!(await db.exercises.get(e.id))) await db.exercises.put(e)
    const all = seedItems()
    for (let n = v + 1; n <= SEED_VERSION; n++) {
      for (const id of NEW_DAYS[n] ?? []) {
        if (await db.days.get(id)) continue
        const day = SEED_DAYS.find((d) => d.id === id)
        if (!day) continue
        await db.days.put(day)
        await db.items.bulkPut(all.filter((i) => i.dayId === id))
      }
    }
    await db.kv.put({ key: 'seedVersion', value: SEED_VERSION })
  })
}

export async function ensureSeed(): Promise<void> {
  const seeded = await db.kv.get('seeded')
  if (seeded) return migrateSeed()
  await db.transaction('rw', [db.exercises, db.days, db.items, db.favorites, db.kv, db.body], async () => {
    await db.exercises.bulkPut(SEED_EXERCISES)
    await db.days.bulkPut(SEED_DAYS)
    await db.items.bulkPut(seedItems())
    await db.favorites.bulkPut(SEED_FAVORITES)
    const today = ymd()
    await db.kv.put({ key: SETTINGS_KEY, value: defaultSettings(today) })
    await db.body.put({ id: uid(), date: today, weight: INITIAL_WEIGHT, note: 'Peso inicial del plan' })
    await db.kv.put({ key: 'seeded', value: true })
    await db.kv.put({ key: 'seedVersion', value: SEED_VERSION })
  })
}

/** Vuelve a cargar la rutina original sin tocar el historial (sesiones, comida, cuerpo…). */
export async function restoreSeedRoutine(): Promise<void> {
  await db.transaction('rw', [db.exercises, db.days, db.items], async () => {
    await db.items.clear()
    await db.days.clear()
    // los ejercicios existentes se conservan (el historial apunta a ellos); se reponen los originales
    // sin perder el ajuste de máquina que anotaste
    const current = new Map((await db.exercises.toArray()).map((e) => [e.id, e]))
    await db.exercises.bulkPut(SEED_EXERCISES.map((e) => ({ ...e, setup: current.get(e.id)?.setup })))
    await db.days.bulkPut(SEED_DAYS)
    await db.items.bulkPut(seedItems())
  })
}

/** Permite pedir almacenamiento persistente para que Safari no borre los datos. */
export async function requestPersist(): Promise<boolean> {
  try {
    if (navigator.storage?.persist) return await navigator.storage.persist()
  } catch { /* ignorar */ }
  return false
}
