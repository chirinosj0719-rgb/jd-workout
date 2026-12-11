import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { db, ensureSeed, uid } from '../db/db'
import { buildBackup, restoreBackup, validateBackup } from './backup'

describe('respaldo', () => {
  it('exporta e importa todo (ida y vuelta)', async () => {
    await ensureSeed()
    await db.sessions.put({
      id: 's1', dayId: 'lunes', dayName: 'Pecho + tríceps', date: '2026-01-05', startedAt: 1, status: 'done',
      exercises: [{ key: 'k', exerciseId: 'press-banca', repMin: 8, repMax: 12, tip: '', sets: [{ weight: 40, reps: 10, done: true }] }],
    })
    await db.runs.put({ id: uid(), date: '2026-01-07', durationMin: 30, distanceKm: 4, alternated: true, createdAt: 1 })
    const b = await buildBackup(false)
    expect(validateBackup(b)).toBe(true)
    const json = JSON.parse(JSON.stringify(b))

    // se borra todo y se restaura desde el JSON
    await Promise.all(db.tables.map((t) => t.clear()))
    expect(await db.sessions.count()).toBe(0)
    const counts = await restoreBackup(json)
    expect(counts.sessions).toBe(1)
    expect(await db.exercises.count()).toBeGreaterThan(20)
    expect((await db.sessions.get('s1'))?.exercises[0].sets[0].weight).toBe(40)
    expect(await db.runs.count()).toBe(1)
    expect(await db.kv.get('seeded')).toBeTruthy()
  })

  it('rechaza archivos que no son respaldo', async () => {
    expect(validateBackup({ hola: 1 })).toBe(false)
    await expect(restoreBackup({ app: 'otra', version: 1, exportedAt: '', data: { sessions: [] } })).rejects.toThrow()
  })
})

describe('actualización de rutina', () => {
  it('a quien ya tenía la app le llega el día con el profe sin pisar sus cambios', async () => {
    await ensureSeed()
    // simula una instalación anterior: sin versión, sin el día nuevo, con un ejercicio editado
    await db.kv.delete('seedVersion')
    await db.days.delete('profe-1')
    await db.items.where('dayId').equals('profe-1').delete()
    await db.exercises.delete('pec-deck')
    await db.exercises.update('jalon-pecho', { setup: 'asiento en 4' })
    await ensureSeed()
    expect(await db.days.get('profe-1')).toBeTruthy()
    expect(await db.items.where('dayId').equals('profe-1').count()).toBe(7)
    expect(await db.exercises.get('pec-deck')).toBeTruthy()
    expect((await db.exercises.get('jalon-pecho'))?.setup).toBe('asiento en 4')
    // no se vuelve a agregar si lo borras después
    await db.days.delete('profe-1')
    await ensureSeed()
    expect(await db.days.get('profe-1')).toBeUndefined()
  })
})
