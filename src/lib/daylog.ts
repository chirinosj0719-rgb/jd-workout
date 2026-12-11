import { db } from '../db/db'
import type { DayLog, Meal, MealSlot } from '../db/types'

export function emptyLog(date: string): DayLog {
  return { date, water: 0, habits: {}, extraProtein: 0 }
}

export async function patchDayLog(date: string, fn: (d: DayLog) => DayLog) {
  await db.transaction('rw', db.dayLogs, async () => {
    const d = (await db.dayLogs.get(date)) ?? emptyLog(date)
    await db.dayLogs.put(fn(d))
  })
}

export function emptyMeal(date: string, slot: MealSlot): Meal {
  return { id: `${date}:${slot}`, date, slot, text: '', palms: 0, fists: 0, cups: 0, thumbs: 0 }
}

export async function patchMeal(date: string, slot: MealSlot, fn: (m: Meal) => Meal) {
  await db.transaction('rw', db.meals, async () => {
    const id = `${date}:${slot}`
    const m = (await db.meals.get(id)) ?? emptyMeal(date, slot)
    await db.meals.put(fn(m))
  })
}
