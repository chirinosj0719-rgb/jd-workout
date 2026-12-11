import { describe, expect, it } from 'vitest'
import type { Exercise, Run, Session, SessionExercise } from '../db/types'
import {
  platesPerSide, sessionEta, e1rm, exerciseHistory, formatPace, movingAverage, pace, portionTargets, proteinFromMeals, proteinTarget, setVolume,
} from './calc'
import {
  elbowRising, isStagnant, nextRunPlan, recompVerdict, progressionSuggestion, proteinLow, recoveryCheck, waistStalled, weightPace,
  weeklyWeightAverages,
} from './rules'
import { findPRs, periodSummary, weekStreak } from './stats'
import { addDays, weekStart } from './dates'

// ---------- ayudas ----------
const ex = (over: Partial<Exercise> = {}): Exercise => ({
  id: 'press-banca', name: 'Press banca', equipment: 'barra', muscle: 'pecho', kind: 'reps', tiktokQuery: 'x', ...over,
})
const sx = (exerciseId: string, sets: [number, number][], repMin = 8, repMax = 12): SessionExercise => ({
  key: exerciseId, exerciseId, repMin, repMax, tip: '',
  sets: sets.map(([weight, reps]) => ({ weight, reps, done: true })),
})
let t = 0
const session = (date: string, exercises: SessionExercise[], extra: Partial<Session> = {}): Session => ({
  id: `s-${date}-${t}`, dayId: 'lunes', dayName: 'Pecho', date, startedAt: ++t * 1000, status: 'done', exercises, ...extra,
})

// ---------- ritmo ----------
describe('ritmo', () => {
  it('calcula min/km', () => {
    expect(pace(30, 5)).toBe(6)
    expect(pace(32.5, 5)).toBeCloseTo(6.5)
  })
  it('devuelve null con datos vacíos', () => {
    expect(pace(0, 5)).toBeNull()
    expect(pace(30, 0)).toBeNull()
  })
  it('formatea min:seg', () => {
    expect(formatPace(6.5)).toBe('6:30')
    expect(formatPace(5)).toBe('5:00')
    expect(formatPace(5.999)).toBe('6:00')
    expect(formatPace(null)).toBe('–')
  })
})

// ---------- proteína ----------
describe('proteína', () => {
  it('meta con 74 kg = 120–150 g (como el PDF)', () => {
    expect(proteinTarget(74)).toEqual({ min: 120, max: 150 })
  })
  it('coincide con la tabla del PDF', () => {
    expect(proteinTarget(60)).toEqual({ min: 95, max: 120 })
    expect(proteinTarget(70)).toEqual({ min: 110, max: 140 })
    expect(proteinTarget(80)).toEqual({ min: 130, max: 160 })
    expect(proteinTarget(90)).toEqual({ min: 145, max: 180 })
  })
  it('cada palma ≈ 24 g, más extras', () => {
    expect(proteinFromMeals([{ palms: 2 }, { palms: 1.5 }])).toBe(84)
    expect(proteinFromMeals([{ palms: 1 }], 24)).toBe(48)
  })
  it('alerta si a las 6 p. m. vas por debajo del 60%', () => {
    const six = new Date(2026, 0, 5, 18, 5)
    const noon = new Date(2026, 0, 5, 12, 0)
    expect(proteinLow(six, 60, 120)).toBe(true) // 60 < 72
    expect(proteinLow(six, 72, 120)).toBe(false)
    expect(proteinLow(noon, 10, 120)).toBe(false)
  })
  it('las metas de carbohidrato bajan con los recortes', () => {
    expect(portionTargets(1).cups).toBe(7)
    expect(portionTargets(2).cups).toBe(6)
  })
})

// ---------- volumen y 1RM ----------
describe('volumen', () => {
  it('suma peso × reps solo de series hechas', () => {
    expect(setVolume([{ weight: 40, reps: 10, done: true }, { weight: 40, reps: 8, done: false }])).toBe(400)
  })
  it('1RM Epley', () => {
    expect(e1rm(100, 1)).toBe(100)
    expect(e1rm(60, 10)).toBe(80)
  })
  it('media móvil de 7 días', () => {
    const r = movingAverage([
      { date: '2026-01-01', value: 74 },
      { date: '2026-01-04', value: 73 },
      { date: '2026-01-10', value: 72 },
    ])
    expect(r[1].avg).toBe(73.5)
    expect(r[2].avg).toBe(72.5) // ventana 4–10: el 1 queda fuera, el 4 entra
  })
})

describe('discos y hora de fin', () => {
  it('calcula discos por lado', () => {
    expect(platesPerSide(60, 20)).toEqual([20])
    expect(platesPerSide(42.5, 20)).toEqual([10, 1.25])
    expect(platesPerSide(20, 20)).toEqual([])
    expect(platesPerSide(15, 20)).toBeNull()
  })
  it('estima la hora de fin', () => {
    // 10 series en 20 min → 2 min por serie; faltan 5 → +10 min
    expect(sessionEta(0, 20 * 60000, 10, 15, 90)).toBe(30 * 60000)
  })
})

// ---------- subir peso ----------
describe('subir peso', () => {
  it('barra: todas las series al tope → +2.5 kg', () => {
    const s = progressionSuggestion(sx('press-banca', [[40, 12], [40, 12], [40, 12]]), ex())
    expect(s?.kind).toBe('increase')
    expect(s?.nextWeight).toBe(42.5)
  })
  it('no sugiere si una serie no llegó al tope', () => {
    expect(progressionSuggestion(sx('press-banca', [[40, 12], [40, 11], [40, 12]]), ex())).toBeNull()
  })
  it('no sugiere si faltó una serie por hacer', () => {
    const e = sx('press-banca', [[40, 12], [40, 12]])
    e.sets.push({ weight: 40, reps: null, done: false })
    expect(progressionSuggestion(e, ex())).toBeNull()
  })
  it('mancuerna → +2 kg; máquina → escalón; corporal → más difícil; tiempo → +5 s', () => {
    expect(progressionSuggestion(sx('c', [[10, 15], [10, 15]], 10, 15), ex({ equipment: 'mancuerna' }))?.nextWeight).toBe(12)
    const m = progressionSuggestion(sx('c', [[30, 15]], 10, 15), ex({ equipment: 'maquina' }))
    expect(m?.text).toMatch(/escalón/)
    expect(m?.nextWeight).toBeUndefined()
    expect(progressionSuggestion(sx('f', [[0, 20], [0, 20]], 10, 20), ex({ equipment: 'corporal' }))?.kind).toBe('harder')
    expect(progressionSuggestion(sx('mc', [[0, 40]], 40, 40), ex({ kind: 'time', equipment: 'corporal' }))?.kind).toBe('time')
  })
})

// ---------- estancamiento ----------
describe('estancamiento', () => {
  const mk = (rows: [number, number][][]) =>
    exerciseHistory(rows.map((sets, i) => session(addDays('2026-01-05', i * 7), [sx('press-banca', sets)])), 'press-banca')

  it('avisa si 3 sesiones no mejoran ni peso ni reps', () => {
    const h = mk([
      [[40, 10], [40, 9]],
      [[40, 10], [40, 9]],
      [[40, 9], [40, 9]],
      [[40, 10], [40, 8]],
    ])
    expect(isStagnant(h)).toBe(true)
  })
  it('no avisa si subió el peso', () => {
    const h = mk([[[40, 10]], [[40, 10]], [[42.5, 8]], [[42.5, 8]]])
    expect(isStagnant(h)).toBe(false)
  })
  it('no avisa si subieron las reps', () => {
    const h = mk([[[40, 10]], [[40, 10]], [[40, 10]], [[40, 11]]])
    expect(isStagnant(h)).toBe(false)
  })
  it('necesita 4 sesiones', () => {
    expect(isStagnant(mk([[[40, 10]], [[40, 10]], [[40, 10]]]))).toBe(false)
  })
})

// ---------- recuperación ----------
describe('recuperación', () => {
  const prevS = session('2026-01-05', [
    sx('a', [[40, 10], [40, 10]]), sx('b', [[20, 12], [20, 12]]), sx('c', [[10, 15]]), sx('d', [[15, 12]]),
  ])
  const hist = (id: string) => exerciseHistory([prevS], id).at(-1) ?? null

  it('marca si bajan las reps en la mayoría de ejercicios', () => {
    const cur = session('2026-01-12', [
      sx('a', [[40, 8], [40, 7]]), sx('b', [[20, 10], [20, 9]]), sx('c', [[10, 12]]), sx('d', [[15, 12]]),
    ])
    const r = recoveryCheck(cur, hist)
    expect(r.compared).toBe(4)
    expect(r.dropped).toBe(3)
    expect(r.flag).toBe(true)
  })
  it('no cuenta como bajada si subiste el peso', () => {
    const cur = session('2026-01-12', [
      sx('a', [[42.5, 8], [42.5, 7]]), sx('b', [[22, 10], [22, 9]]), sx('c', [[10, 15]]), sx('d', [[15, 12]]),
    ])
    expect(recoveryCheck(cur, hist).flag).toBe(false)
  })
})

// ---------- peso corporal y cintura ----------
describe('ritmo de bajada', () => {
  const mon = weekStart('2026-01-05')
  it('promedia por semana', () => {
    const a = weeklyWeightAverages([{ date: mon, weight: 74 }, { date: addDays(mon, 2), weight: 73 }])
    expect(a[0].avg).toBe(73.5)
  })
  it('avisa si bajas más de 0.4 kg por semana', () => {
    const p = weightPace([{ date: mon, weight: 74 }, { date: addDays(mon, 7), weight: 73.4 }])
    expect(p?.changePerWeek).toBe(-0.6)
    expect(p?.tooFast).toBe(true)
  })
  it('0.3 kg por semana está bien', () => {
    const p = weightPace([{ date: mon, weight: 74 }, { date: addDays(mon, 7), weight: 73.7 }])
    expect(p?.tooFast).toBe(false)
  })
  it('divide entre las semanas transcurridas', () => {
    const p = weightPace([{ date: mon, weight: 74 }, { date: addDays(mon, 14), weight: 73.4 }])
    expect(p?.changePerWeek).toBe(-0.3)
    expect(p?.tooFast).toBe(false)
  })
  it('cintura sin bajar en 3 semanas', () => {
    expect(waistStalled([{ date: '2026-01-01', waist: 88 }, { date: '2026-01-22', waist: 88 }])).toBe(true)
    expect(waistStalled([{ date: '2026-01-01', waist: 88 }, { date: '2026-01-22', waist: 87 }])).toBe(false)
    expect(waistStalled([{ date: '2026-01-01', waist: 88 }, { date: '2026-01-15', waist: 88 }])).toBe(false)
  })
})

// ---------- codo ----------
describe('codo derecho', () => {
  it('avisa si la molestia sube 3 veces seguidas', () => {
    expect(elbowRising([
      { startedAt: 1, elbowPain: 1, status: 'done' }, { startedAt: 2, elbowPain: 2, status: 'done' }, { startedAt: 3, elbowPain: 3, status: 'done' },
    ])).toBe(true)
  })
  it('avisa si pasa de 5 y subió', () => {
    expect(elbowRising([{ startedAt: 1, elbowPain: 4, status: 'done' }, { startedAt: 2, elbowPain: 6, status: 'done' }])).toBe(true)
  })
  it('no avisa si baja', () => {
    expect(elbowRising([{ startedAt: 1, elbowPain: 4, status: 'done' }, { startedAt: 2, elbowPain: 2, status: 'done' }])).toBe(false)
  })
})

// ---------- correr ----------
describe('progresión de trote', () => {
  const run = (over: Partial<Run>): Run => ({ id: 'r', date: '2026-01-07', durationMin: 30, distanceKm: 4, alternated: true, createdAt: 1, ...over })
  it('empieza 3/1', () => expect(nextRunPlan([]).trotMin).toBe(3))
  it('sube 1 min si te fue bien', () => expect(nextRunPlan([run({ trotMin: 3, walkMin: 1, feeling: 4 })]).trotMin).toBe(4))
  it('repite si costó', () => expect(nextRunPlan([run({ trotMin: 4, walkMin: 1, feeling: 2 })]).trotMin).toBe(4))
})

// ---------- récords, resumen y racha ----------
describe('estadísticas', () => {
  it('encuentra récords de peso y de reps', () => {
    const s1 = session('2026-01-05', [sx('a', [[40, 10]])])
    const s2 = session('2026-01-12', [sx('a', [[40, 11]])])
    const s3 = session('2026-01-19', [sx('a', [[42.5, 8]])])
    const prs = findPRs([s1, s2, s3])
    expect(prs.map((p) => p.kind)).toEqual(['reps', 'peso'])
  })
  it('resumen semanal', () => {
    const s = session('2026-01-05', [sx('a', [[40, 10], [40, 10]])], { durationSec: 3600 })
    const sum = periodSummary(
      {
        sessions: [s],
        runs: [{ id: 'r', date: '2026-01-07', durationMin: 40, distanceKm: 5, alternated: true, createdAt: 1 }],
        meals: [{ id: 'm', date: '2026-01-05', slot: 'almuerzo', text: '', palms: 5, fists: 0, cups: 0, thumbs: 0 }],
        dayLogs: [{ date: '2026-01-05', water: 8, habits: {}, extraProtein: 24 }],
        body: [{ id: 'b1', date: '2025-12-29', weight: 74 }, { id: 'b2', date: '2026-01-06', weight: 73.7 }],
      },
      '2026-01-05', '2026-01-11',
    )
    expect(sum.sessions).toBe(1)
    expect(sum.totalSets).toBe(2)
    expect(sum.volume).toBe(800)
    expect(sum.km).toBe(5)
    expect(sum.avgProtein).toBe(144)
    expect(sum.weightChange).toBe(-0.3)
  })
  it('racha de semanas', () => {
    const mk = (d: string) => session(d, [sx('a', [[40, 10]])])
    const sessions = ['2026-01-05', '2026-01-06', '2026-01-08', '2026-01-09', '2026-01-12', '2026-01-13', '2026-01-15', '2026-01-16'].map(mk)
    const runs: Run[] = ['2026-01-07', '2026-01-14'].map((date, i) => ({ id: `r${i}`, date, durationMin: 30, distanceKm: 4, alternated: true, createdAt: i }))
    expect(weekStreak(sessions, runs, '2026-01-18', 4, 1)).toBe(2)
    expect(weekStreak(sessions, runs, '2026-01-20', 4, 1)).toBe(2) // semana actual en curso no rompe
  })
})

describe('lo que noté', () => {
  it('detecta mejoras y días de proteína', async () => {
    const { insights } = await import('./stats')
    const s1 = session('2026-01-05', [sx('press-banca', [[40, 10]])])
    const s2 = session('2026-01-12', [sx('press-banca', [[45, 10]])])
    const meals = ['2026-01-12', '2026-01-13', '2026-01-14'].map((date, i) => ({ id: date, date, slot: 'cena' as const, text: '', palms: i === 0 ? 3 : 6, fists: 0, cups: 0, thumbs: 0 }))
    const res = insights(
      { sessions: [s1, s2], runs: [], meals, dayLogs: [], body: [] },
      '2026-01-12', '2026-01-18',
      { exName: (id) => id, proteinMin: 120, plannedPerMuscle: {}, exMap: new Map(), weeks: 1 },
    )
    expect(res.some((r) => r.text.includes('press-banca (+13%)'))).toBe(true)
    expect(res.some((r) => r.text.includes('2 de 3 días'))).toBe(true)
  })
})

describe('recordatorios .ics', () => {
  it('crea eventos semanales por día y recordatorios fijos', async () => {
    const { buildIcs } = await import('./ics')
    const ics = buildIcs([
      { id: 'lunes', name: 'Pecho + tríceps', weekday: 1, type: 'gym', order: 1 },
      { id: 'miercoles', name: 'Correr', weekday: 3, type: 'run', order: 3 },
      { id: 'sabado', name: 'Descanso', weekday: 6, type: 'rest', order: 6 },
    ], { trainTime: '19:00', creatineTime: '09:00', today: '2026-12-10' })
    expect(ics).toContain('BEGIN:VCALENDAR')
    expect(ics).toContain('DTSTART:20261214T190000') // primer lunes desde el jueves 10
    expect(ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=MO')
    expect(ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=WE')
    expect(ics).not.toContain('Descanso')
    expect(ics).toContain('RRULE:FREQ=DAILY')
    expect(ics).toContain('\r\n')
  })
})

describe('¿vas bien? (cintura vs. fuerza)', () => {
  const ses = (date: string, w: number) => session(date, [sx('a', [[w, 10]]), sx('b', [[w / 2, 10]])])
  it('cintura baja y fuerza sube → vas bien', () => {
    const v = recompVerdict(
      [{ date: '2026-01-01', waist: 88 }, { date: '2026-01-29', waist: 87 }],
      [ses('2026-01-05', 40), ses('2026-01-27', 45)],
      '2026-01-30',
    )
    expect(v.status).toBe('bien')
  })
  it('fuerza sube pero cintura quieta', () => {
    const v = recompVerdict(
      [{ date: '2026-01-01', waist: 88 }, { date: '2026-01-29', waist: 88 }],
      [ses('2026-01-05', 40), ses('2026-01-27', 45)],
      '2026-01-30',
    )
    expect(v.status).toBe('cintura-quieta')
  })
  it('cintura sube y fuerza baja → revisar', () => {
    const v = recompVerdict(
      [{ date: '2026-01-01', waist: 88 }, { date: '2026-01-29', waist: 89 }],
      [ses('2026-01-05', 45), ses('2026-01-27', 40)],
      '2026-01-30',
    )
    expect(v.status).toBe('revisar')
  })
  it('sin datos suficientes', () => {
    expect(recompVerdict([], [], '2026-01-30').status).toBe('faltan-datos')
  })
})

describe('terminar sesión', () => {
  it('conserva series no hechas: 2 de 3 al tope no sugiere subir', () => {
    const e = sx('press-banca', [[40, 12], [40, 12]])
    e.sets.push({ weight: null, reps: null, done: false })
    expect(progressionSuggestion(e, ex())).toBeNull()
  })
})

describe('sesión con el profe', () => {
  it('rango de reps para repetir lo que hiciste', async () => {
    const { repRangeFrom } = await import('./sessions')
    expect(repRangeFrom(sx('remo-polea', [[25, 15], [25, 15], [25, 15]], 10, 15))).toEqual([12, 15])
    expect(repRangeFrom(sx('remo-polea', [[25, 15], [25, 12], [25, 10]], 10, 15))).toEqual([10, 15])
    expect(repRangeFrom({ ...sx('x', [], 10, 15) })).toEqual([10, 15])
  })
  it('guardar sesión como rutina: copia ejercicios hechos, salta los saltados', async () => {
    const { routineFromSession } = await import('./sessions')
    const s: Session = {
      id: 's', dayId: 'profe', dayName: 'Con el profe', date: '2026-12-10', startedAt: 1, status: 'done',
      exercises: [sx('remo-polea', [[25, 15], [25, 14], [25, 13]]), { ...sx('pec-deck', [[20, 12]]), skipped: true }],
    }
    const { day, items } = routineFromSession(s, 'profe-u-1', 'Profe 2', -1)
    expect(day.weekday).toBeNull()
    expect(items).toHaveLength(1)
    expect(items[0]).toMatchObject({ exerciseId: 'remo-polea', sets: 3, repMin: 12, repMax: 15 })
  })
  it('una sesión con el profe no mueve la rotación de la semana', async () => {
    const { nextInRotation } = await import('./sessions')
    const days = [
      { id: 'lunes', name: 'L', weekday: 1, type: 'gym' as const, order: 1 },
      { id: 'martes', name: 'M', weekday: 2, type: 'gym' as const, order: 2 },
      { id: 'profe-1', name: 'P', weekday: null, type: 'gym' as const, order: 0 },
    ]
    const ses = (dayId: string, t: number): Session => ({ id: dayId + t, dayId, dayName: '', date: '2026-12-01', startedAt: t, status: 'done', exercises: [] })
    expect(nextInRotation(days, [ses('lunes', 1), ses('profe', 2)])?.id).toBe('martes')
  })
})
