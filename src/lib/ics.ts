// Recordatorios como archivo de calendario (.ics). El calendario del iPhone sí avisa, aun sin internet.
import type { RoutineDay } from '../db/types'
import { addDays, parseYmd, ymd } from './dates'

const BYDAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']

function firstOnOrAfter(today: string, weekday: number): string {
  let d = today
  for (let i = 0; i < 7; i++) {
    if (parseYmd(d).getDay() === weekday) return d
    d = addDays(d, 1)
  }
  return today
}

function dt(date: string, time: string): string {
  return `${date.replace(/-/g, '')}T${time.replace(':', '')}00`
}

function esc(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\n/g, '\\n')
}

interface Ev {
  uid: string
  start: string // YYYYMMDDTHHMMSS local
  minutes: number
  rrule: string
  summary: string
  description: string
  alarmMin: number // minutos antes (0 = a la hora)
  alarmText: string
}

function vevent(e: Ev, stamp: string): string[] {
  return [
    'BEGIN:VEVENT',
    `UID:${e.uid}@jd-workout`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${e.start}`,
    `DURATION:PT${e.minutes}M`,
    `RRULE:${e.rrule}`,
    `SUMMARY:${esc(e.summary)}`,
    `DESCRIPTION:${esc(e.description)}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `TRIGGER:${e.alarmMin > 0 ? `-PT${e.alarmMin}M` : 'PT0M'}`,
    `DESCRIPTION:${esc(e.alarmText)}`,
    'END:VALARM',
    'END:VEVENT',
  ]
}

export interface IcsOptions {
  trainTime: string // "19:00"
  creatineTime?: string // (sin uso mientras la app es solo rutina)
  today?: string
}

export function buildIcs(days: RoutineDay[], o: IcsOptions): string {
  const today = o.today ?? ymd()
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')
  const evs: Ev[] = []
  for (const d of days) {
    if (d.weekday == null || d.type === 'rest') continue
    const date = firstOnOrAfter(today, d.weekday)
    evs.push({
      uid: `dia-${d.id}`,
      start: dt(date, o.trainTime),
      minutes: 90,
      rrule: `FREQ=WEEKLY;BYDAY=${BYDAY[d.weekday]}`,
      summary: d.type === 'run' ? `🏃 ${d.name}` : `🏋️ ${d.name}`,
      description: 'Abre JD Workout y empieza la sesión: 3 series de 12–15, 1–2 min entre series.',
      alarmMin: 60,
      alarmText: d.type === 'run' ? 'En 1 h sales a correr. Toma agua.' : 'En 1 h entrenas. Lleva agua y la toalla.',
    })
  }
  const sun = firstOnOrAfter(today, 0)
  evs.push(
    { uid: 'resumen', start: dt(sun, '20:00'), minutes: 10, rrule: 'FREQ=WEEKLY;BYDAY=SU', summary: '📊 Resumen semanal', description: 'Mira tu resumen de la semana en JD Workout.', alarmMin: 0, alarmText: 'Mira tu resumen semanal' },
    { uid: 'respaldo', start: dt(sun, '20:10'), minutes: 5, rrule: 'FREQ=WEEKLY;INTERVAL=2;BYDAY=SU', summary: '💾 Respaldo de JD Workout', description: 'Más → Respaldo → Exportar.', alarmMin: 0, alarmText: 'Haz el respaldo de JD Workout' },
  )
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//JD Workout//ES', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:JD Workout']
  for (const e of evs) lines.push(...vevent(e, stamp))
  lines.push('END:VCALENDAR')
  return lines.join('\r\n') + '\r\n'
}

export async function shareIcs(text: string): Promise<void> {
  const file = new File([text], 'jd-workout-recordatorios.ics', { type: 'text/calendar' })
  const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean }
  if (nav.canShare?.({ files: [file] }) && nav.share) {
    try { await nav.share({ files: [file], title: 'Recordatorios JD Workout' }); return } catch (e) { if ((e as Error).name === 'AbortError') return }
  }
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = file.name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}

/** Número en el ícono de la app (iPhone 16.4+ instalada, con permiso de notificaciones). */
export async function setBadge(n: number) {
  try {
    const nav = navigator as Navigator & { setAppBadge?: (n?: number) => Promise<void>; clearAppBadge?: () => Promise<void> }
    if (!nav.setAppBadge) return
    if (n > 0) await nav.setAppBadge(n)
    else await nav.clearAppBadge?.()
  } catch { /* sin permiso o no soportado */ }
}
