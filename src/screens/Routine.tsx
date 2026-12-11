// Pestaña Rutina: la semana completa, empezar cualquier día y entrar al editor.
import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import { Btn, Card, Section } from '../components/ui'
import { useNav } from '../lib/nav'
import { cap, dayName } from '../lib/dates'
import { startSession } from '../lib/sessions'
import { tiktokUrl } from '../lib/links'
import { personalRecords } from '../lib/stats'
import { fmtKg } from '../lib/calc'

export default function RoutineScreen() {
  const nav = useNav()
  const days = useLiveQuery(() => db.days.orderBy('order').toArray(), [])
  const items = useLiveQuery(() => db.items.toArray(), [])
  const exercises = useLiveQuery(() => db.exercises.toArray(), [])
  const sessions = useLiveQuery(() => db.sessions.where('status').equals('done').toArray(), [])
  const active = useLiveQuery(() => db.sessions.where('status').equals('active').first(), [])
  const [open, setOpen] = useState<string | null>(() => days?.find((d) => d.weekday === new Date().getDay())?.id ?? null)
  if (!days || !items || !exercises || !sessions) return null
  const exMap = new Map(exercises.map((e) => [e.id, e]))
  const prs = personalRecords(sessions)
  const todayId = days.find((d) => d.weekday === new Date().getDay())?.id
  const openId = open ?? todayId

  return (
    <div className="p-3 pb-28">
      <div className="pt-safe" />
      <div className="flex items-center justify-between mt-2 px-1">
        <h1 className="text-2xl font-bold">Rutina</h1>
        <Btn small onClick={() => nav.push({ name: 'editRoutine' })}>✏️ Editar</Btn>
      </div>
      <p className="text-sm text-neutral-400 px-1 mt-1">Todo al fallo · 8–12 reps en los grandes, 10–15 en los aislados · descanso 1–2 min.</p>

      <div className="space-y-2 mt-3">
        {days.map((d) => {
          const its = items.filter((i) => i.dayId === d.id).sort((a, b) => a.order - b.order)
          const isOpen = openId === d.id
          const sets = its.reduce((a, i) => a + i.sets, 0)
          return (
            <Card key={d.id} className={d.id === todayId ? 'border-lime-600' : ''}>
              <button type="button" className="w-full text-left" onClick={() => setOpen(isOpen ? '__none__' : d.id)}>
                <div className="flex justify-between items-center gap-2">
                  <div className="min-w-0">
                    <div className="text-xs uppercase tracking-wide text-neutral-500">{d.weekday != null ? cap(dayName(d.weekday)) : d.id.startsWith('profe') ? 'Con el profe' : 'Extra'}{d.id === todayId ? ' · hoy' : ''}</div>
                    <div className="text-lg font-bold">{d.type === 'run' ? '🏃 ' : d.type === 'rest' ? '😴 ' : ''}{d.name}</div>
                    {d.type === 'gym' && <div className="text-sm text-neutral-400">{its.length} ejercicios · {sets} series</div>}
                  </div>
                  {d.type === 'gym' && <span className="text-neutral-500">{isOpen ? '▲' : '▼'}</span>}
                </div>
              </button>
              {d.note && isOpen && <p className="text-sm text-neutral-300 mt-2">{d.note}</p>}
              {isOpen && d.type === 'gym' && (
                <div className="mt-3">
                  <ol className="space-y-2">
                    {its.map((it, i) => {
                      const ex = exMap.get(it.exerciseId)
                      if (!ex) return null
                      const pr = prs.get(ex.id)
                      return (
                        <li key={it.id} className="rounded-xl bg-neutral-800/60 p-3">
                          <div className="flex justify-between gap-2">
                            <button type="button" className="text-left font-semibold" onClick={() => nav.push({ name: 'exercise', id: ex.id })}>{i + 1}. {ex.name}</button>
                            <span className="text-sm text-neutral-400 shrink-0">{it.sets} × {it.repMin === it.repMax ? `${it.repMin}${ex.kind === 'time' ? ' s' : ''}` : `${it.repMin}–${it.repMax}`}</span>
                          </div>
                          <div className="text-sm text-neutral-400 mt-0.5">{it.tip}</div>
                          <div className="flex justify-between items-center mt-1">
                            <a href={tiktokUrl(ex.tiktokQuery)} target="_blank" rel="noreferrer" className="text-sm text-lime-400 min-h-[36px] flex items-center">▶ Ver en TikTok</a>
                            {pr && <span className="text-xs text-neutral-400">🏆 {pr.weight ? fmtKg(pr.weight) : 'corporal'} × {pr.reps}</span>}
                          </div>
                        </li>
                      )
                    })}
                  </ol>
                  {active && active.dayId !== d.id ? (
                    <Btn className="w-full mt-3" onClick={() => nav.push({ name: 'session', id: active.id })}>Tienes en curso: {active.dayName}. Termínala primero ›</Btn>
                  ) : (
                    <Btn variant="primary" className="w-full mt-3" onClick={async () => nav.push({ name: 'session', id: await startSession(d.id) })}>{active ? 'Continuar sesión' : 'Empezar esta sesión'}</Btn>
                  )}
                </div>
              )}
              {isOpen && d.type === 'run' && <Btn className="w-full mt-3" onClick={() => nav.push({ name: 'run' })}>Ir a correr</Btn>}
            </Card>
          )
        })}
      </div>

      <Section title="Atajos">
        <div className="grid grid-cols-2 gap-2">
          <Btn onClick={() => nav.push({ name: 'videos' })}>⭐ Videos guardados</Btn>
          <Btn onClick={() => nav.push({ name: 'history' })}>📅 Historial</Btn>
        </div>
      </Section>
    </div>
  )
}
