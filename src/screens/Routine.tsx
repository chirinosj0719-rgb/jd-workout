// Pestaña Rutina: la semana completa, empezar cualquier día y entrar al editor.
import { useState } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import type { Exercise } from '../db/types'
import { DemoSheet, DemoThumb } from '../components/ExerciseDemo'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import { Btn, Card, PageTitle, Section } from '../components/ui'
import { useNav } from '../lib/nav'
import { cap, dayName } from '../lib/dates'
import { startSession } from '../lib/sessions'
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
  const [demo, setDemo] = useState<{ ex: Exercise; tip: string; open: boolean } | null>(null)
  if (!days || !items || !exercises || !sessions) return null
  const exMap = new Map(exercises.map((e) => [e.id, e]))
  const prs = personalRecords(sessions)
  const todayId = days.find((d) => d.weekday === new Date().getDay())?.id
  const openId = open ?? todayId

  return (
    <div className="px-3 pb-32">
      <PageTitle title="Rutina" right={<Btn small onClick={() => nav.push({ name: 'editRoutine' })}>Editar</Btn>} />
      <p className="text-sm text-white/50 px-1.5 mt-1">Como el profe: 3 series de 12–15, técnica primero · descanso 1–2 min. Toca la animación para ver cómo se hace.</p>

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
                  {d.type === 'gym' && <ChevronDown size={20} className={`text-white/40 transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`} />}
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
                        <li key={it.id} className="rounded-[20px] bg-white/[0.05] border border-white/[0.06] p-2.5 flex gap-3">
                          <DemoThumb ex={ex} onOpen={() => setDemo({ ex, tip: it.tip, open: true })} className="w-[92px] h-[74px]" />
                          <div className="flex-1 min-w-0">
                            <button type="button" className="no-press text-left font-semibold leading-tight flex items-start gap-1 active:opacity-60" onClick={() => nav.push({ name: 'exercise', id: ex.id })}>
                              <span>{i + 1}. {ex.name}</span><ChevronRight size={16} className="mt-0.5 shrink-0 text-white/35" />
                            </button>
                            <div className="text-sm text-white/55 mt-0.5 num">
                              {it.sets} × {it.repMin === it.repMax ? `${it.repMin}${ex.kind === 'time' ? ' s' : ''}` : `${it.repMin}–${it.repMax}`}
                              {pr && <span className="text-white/40"> · 🏆 {pr.weight ? fmtKg(pr.weight) : 'corporal'} × {pr.reps}</span>}
                            </div>
                            {it.tip && <div className="text-[13px] text-white/45 mt-0.5 leading-snug line-clamp-2">{it.tip}</div>}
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

      <DemoSheet ex={demo?.ex ?? null} open={!!demo?.open} tip={demo?.tip} onClose={() => setDemo((d) => d && { ...d, open: false })} />

      <Section title="Atajos">
        <div className="grid grid-cols-2 gap-2">
          <Btn onClick={() => nav.push({ name: 'videos' })}>⭐ Videos guardados</Btn>
          <Btn onClick={() => nav.push({ name: 'history' })}>📅 Historial</Btn>
        </div>
      </Section>
    </div>
  )
}
