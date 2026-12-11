// Editar rutina: días y ejercicios. El historial se ata al id del ejercicio, así que no se pierde nada.
import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, restoreSeedRoutine, uid } from '../db/db'
import type { DayType, Equipment, Exercise, Muscle, RoutineDay, RoutineItem } from '../db/types'
import { Btn, Card, Field, Header, Sheet, inputCls } from '../components/ui'
import { useNav } from '../lib/nav'
import { cap, dayName } from '../lib/dates'
import { muscleLabel } from '../lib/labels'

const EQUIP: { v: Equipment; l: string }[] = [
  { v: 'barra', l: 'Barra' }, { v: 'mancuerna', l: 'Mancuerna' }, { v: 'maquina', l: 'Máquina' }, { v: 'polea', l: 'Polea' }, { v: 'corporal', l: 'Peso corporal' },
]
const MUSCLES: Muscle[] = ['pecho', 'espalda', 'hombros', 'biceps', 'triceps', 'antebrazo', 'trapecio', 'abdomen', 'piernas', 'gluteo', 'gemelos']
const WEEKDAYS = [1, 2, 3, 4, 5, 6, 0]

export function EditRoutine() {
  const nav = useNav()
  const days = useLiveQuery(() => db.days.orderBy('order').toArray(), [])
  const items = useLiveQuery(() => db.items.toArray(), [])
  const [editDay, setEditDay] = useState<RoutineDay | null>(null)
  if (!days || !items) return null

  const moveDay = async (i: number, dir: -1 | 1) => {
    const j = i + dir
    if (j < 0 || j >= days.length) return
    await db.transaction('rw', db.days, async () => {
      await db.days.update(days[i].id, { order: days[j].order })
      await db.days.update(days[j].id, { order: days[i].order })
    })
  }
  const addDay = async () => {
    const d: RoutineDay = { id: uid(), name: 'Nuevo día', weekday: null, type: 'gym', order: Math.max(0, ...days.map((x) => x.order)) + 1 }
    await db.days.put(d)
    setEditDay(d)
  }
  const restore = async () => {
    if (!confirm('¿Volver a la rutina original del PDF? Tu historial (sesiones, récords, carreras) se conserva.')) return
    await restoreSeedRoutine()
  }

  return (
    <div className="pb-24">
      <Header title="Editar rutina" onBack={nav.pop} />
      <div className="p-3 space-y-2">
        <p className="text-sm text-neutral-400 px-1">Toca un día para editar sus ejercicios. Tus sesiones pasadas no cambian.</p>
        {days.map((d, i) => (
          <Card key={d.id}>
            <div className="flex items-center gap-2">
              <button type="button" className="flex-1 text-left min-h-[44px]" onClick={() => (d.type === 'gym' ? nav.push({ name: 'editDay', dayId: d.id }) : setEditDay(d))}>
                <div className="text-xs uppercase text-neutral-500">{d.weekday != null ? cap(dayName(d.weekday)) : 'Sin día fijo'} · {d.type === 'gym' ? 'pesas' : d.type === 'run' ? 'correr' : 'descanso'}</div>
                <div className="font-bold">{d.name}</div>
                {d.type === 'gym' && <div className="text-sm text-neutral-400">{items.filter((x) => x.dayId === d.id).length} ejercicios ›</div>}
              </button>
              <div className="flex flex-col gap-1">
                <button type="button" className="h-9 w-10 rounded-lg bg-neutral-800" onClick={() => moveDay(i, -1)}>↑</button>
                <button type="button" className="h-9 w-10 rounded-lg bg-neutral-800" onClick={() => moveDay(i, 1)}>↓</button>
              </div>
              <button type="button" className="h-12 w-12 rounded-full bg-neutral-800" onClick={() => setEditDay(d)}>⚙️</button>
            </div>
          </Card>
        ))}
        <Btn className="w-full" onClick={addDay}>+ Agregar día</Btn>
        <Btn variant="ghost" className="w-full" onClick={restore}>Restaurar rutina original</Btn>
      </div>
      <DaySheet day={editDay} onClose={() => setEditDay(null)} />
    </div>
  )
}

function DaySheet({ day, onClose }: { day: RoutineDay | null; onClose: () => void }) {
  const [d, setD] = useState<RoutineDay | null>(null)
  const cur = d && day && d.id === day.id ? d : day
  if (!day || !cur) return null
  const set = (patch: Partial<RoutineDay>) => setD({ ...cur, ...patch })
  const save = async () => {
    await db.days.put(cur)
    setD(null)
    onClose()
  }
  const remove = async () => {
    if (!confirm(`¿Borrar el día "${cur.name}"? Sus sesiones pasadas se conservan.`)) return
    await db.transaction('rw', db.days, db.items, async () => {
      await db.items.where('dayId').equals(cur.id).delete()
      await db.days.delete(cur.id)
    })
    setD(null)
    onClose()
  }
  return (
    <Sheet open onClose={() => { setD(null); onClose() }} title="Día">
      <Field label="Nombre"><input className={inputCls} value={cur.name} onChange={(e) => set({ name: e.target.value })} /></Field>
      <Field label="Tipo">
        <select className={inputCls} value={cur.type} onChange={(e) => set({ type: e.target.value as DayType })}>
          <option value="gym">Pesas</option>
          <option value="run">Correr</option>
          <option value="rest">Descanso</option>
        </select>
      </Field>
      <Field label="Día de la semana" hint="La pantalla Hoy muestra sola la sesión de ese día.">
        <select className={inputCls} value={cur.weekday ?? ''} onChange={(e) => set({ weekday: e.target.value === '' ? null : Number(e.target.value) })}>
          <option value="">Sin día fijo</option>
          {WEEKDAYS.map((w) => <option key={w} value={w}>{cap(dayName(w))}</option>)}
        </select>
      </Field>
      <Field label="Nota (opcional)"><textarea className={`${inputCls} py-2 min-h-[64px]`} value={cur.note ?? ''} onChange={(e) => set({ note: e.target.value || undefined })} /></Field>
      <Btn variant="primary" className="w-full mb-2" onClick={save}>Guardar</Btn>
      <Btn variant="danger" className="w-full" onClick={remove}>Borrar día</Btn>
    </Sheet>
  )
}

export function EditDay({ dayId }: { dayId: string }) {
  const nav = useNav()
  const day = useLiveQuery(() => db.days.get(dayId), [dayId])
  const items = useLiveQuery(() => db.items.where('dayId').equals(dayId).sortBy('order'), [dayId])
  const exercises = useLiveQuery(() => db.exercises.toArray(), [])
  const [editing, setEditing] = useState<RoutineItem | null>(null)
  const [adding, setAdding] = useState(false)
  if (!day || !items || !exercises) return null
  const exMap = new Map(exercises.map((e) => [e.id, e]))

  const move = async (i: number, dir: -1 | 1) => {
    const j = i + dir
    if (j < 0 || j >= items.length) return
    await db.transaction('rw', db.items, async () => {
      await db.items.update(items[i].id, { order: items[j].order })
      await db.items.update(items[j].id, { order: items[i].order })
    })
  }
  const remove = async (it: RoutineItem) => {
    if (!confirm(`¿Quitar ${exMap.get(it.exerciseId)?.name} de este día? Su historial se conserva.`)) return
    await db.items.delete(it.id)
  }
  const add = async (exerciseId: string) => {
    const it: RoutineItem = { id: uid(), dayId, exerciseId, order: Math.max(0, ...items.map((x) => x.order)) + 1, sets: 3, repMin: exMap.get(exerciseId)?.kind === 'time' ? 30 : 12, repMax: exMap.get(exerciseId)?.kind === 'time' ? 45 : 15, tip: '' }
    await db.items.put(it)
    setAdding(false)
    setEditing(it)
  }
  const addNew = async () => {
    const ex: Exercise = { id: uid(), name: 'Nuevo ejercicio', equipment: 'mancuerna', muscle: 'biceps', kind: 'reps', tiktokQuery: '' }
    await db.exercises.put(ex)
    await add(ex.id)
  }

  return (
    <div className="pb-24">
      <Header title={day.name} sub="Editar ejercicios" onBack={nav.pop} />
      <div className="p-3 space-y-2">
        {items.map((it, i) => {
          const ex = exMap.get(it.exerciseId)
          return (
            <Card key={it.id}>
              <div className="flex items-center gap-2">
                <button type="button" className="flex-1 text-left min-h-[44px]" onClick={() => setEditing(it)}>
                  <div className="font-semibold">{i + 1}. {ex?.name ?? '¿?'}</div>
                  <div className="text-sm text-neutral-400">{it.sets} × {it.repMin}–{it.repMax} · {ex?.equipment}</div>
                </button>
                <div className="flex flex-col gap-1">
                  <button type="button" className="h-9 w-10 rounded-lg bg-neutral-800" onClick={() => move(i, -1)}>↑</button>
                  <button type="button" className="h-9 w-10 rounded-lg bg-neutral-800" onClick={() => move(i, 1)}>↓</button>
                </div>
                <button type="button" className="h-12 w-12 rounded-full bg-neutral-800" onClick={() => remove(it)}>🗑</button>
              </div>
            </Card>
          )
        })}
        <Btn className="w-full" variant="primary" onClick={() => setAdding(true)}>+ Agregar ejercicio</Btn>
      </div>

      <Sheet open={adding} onClose={() => setAdding(false)} title="Agregar ejercicio">
        <Btn className="w-full mb-3" variant="primary" onClick={addNew}>+ Crear ejercicio nuevo</Btn>
        <div className="space-y-2">
          {[...exercises].sort((a, b) => a.name.localeCompare(b.name)).map((x) => (
            <button key={x.id} type="button" onClick={() => add(x.id)} className="w-full min-h-[48px] rounded-2xl bg-neutral-800 px-3 text-left">{x.name} <span className="text-sm text-neutral-500">· {muscleLabel(x.muscle)}</span></button>
          ))}
        </div>
      </Sheet>
      {editing && <ItemSheet item={editing} ex={exMap.get(editing.exerciseId)} onClose={() => setEditing(null)} />}
    </div>
  )
}

function ItemSheet({ item, ex, onClose }: { item: RoutineItem; ex?: Exercise; onClose: () => void }) {
  const [it, setIt] = useState(item)
  const [e, setE] = useState<Exercise | undefined>(ex)
  if (!e) return null
  const num = (v: string, min = 1) => Math.max(min, Math.round(Number(v) || min))
  const save = async () => {
    await db.transaction('rw', db.items, db.exercises, async () => {
      await db.items.put({ ...it, repMax: Math.max(it.repMin, it.repMax) })
      await db.exercises.put({ ...e, name: e.name.trim() || 'Ejercicio', tiktokQuery: e.tiktokQuery.trim() || e.name })
    })
    onClose()
  }
  return (
    <Sheet open onClose={onClose} title="Editar ejercicio">
      <Field label="Nombre" hint="El nombre y la búsqueda cambian en todos los días que usan este ejercicio. El historial se conserva.">
        <input className={inputCls} value={e.name} onChange={(x) => setE({ ...e, name: x.target.value })} />
      </Field>
      <div className="grid grid-cols-3 gap-2">
        <Field label="Series"><input className={inputCls} inputMode="numeric" value={it.sets} onChange={(x) => setIt({ ...it, sets: num(x.target.value) })} /></Field>
        <Field label={e.kind === 'time' ? 'Seg. mín' : 'Reps mín'}><input className={inputCls} inputMode="numeric" value={it.repMin} onChange={(x) => setIt({ ...it, repMin: num(x.target.value) })} /></Field>
        <Field label={e.kind === 'time' ? 'Seg. máx' : 'Reps máx'}><input className={inputCls} inputMode="numeric" value={it.repMax} onChange={(x) => setIt({ ...it, repMax: num(x.target.value) })} /></Field>
      </div>
      <Field label="Indicación de técnica"><textarea className={`${inputCls} py-2 min-h-[64px]`} value={it.tip} onChange={(x) => setIt({ ...it, tip: x.target.value })} /></Field>
      <Field label="Ajuste de máquina (opcional)" hint="Asiento, altura de polea, agarre… Se muestra en la sesión.">
        <input className={inputCls} value={e.setup ?? ''} onChange={(x) => setE({ ...e, setup: x.target.value || undefined })} />
      </Field>
      <Field label="Búsqueda de TikTok"><input className={inputCls} value={e.tiktokQuery} onChange={(x) => setE({ ...e, tiktokQuery: x.target.value })} /></Field>
      <Field label="Búsqueda de YouTube (opcional)"><input className={inputCls} value={e.youtubeQuery ?? ''} placeholder={e.tiktokQuery} onChange={(x) => setE({ ...e, youtubeQuery: x.target.value || undefined })} /></Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Equipo" hint="Define cuánto sugiere subir.">
          <select className={inputCls} value={e.equipment} onChange={(x) => setE({ ...e, equipment: x.target.value as Equipment })}>
            {EQUIP.map((q) => <option key={q.v} value={q.v}>{q.l}</option>)}
          </select>
        </Field>
        <Field label="Músculo">
          <select className={inputCls} value={e.muscle} onChange={(x) => setE({ ...e, muscle: x.target.value as Muscle })}>
            {MUSCLES.map((m) => <option key={m} value={m}>{cap(muscleLabel(m))}</option>)}
          </select>
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Se mide en">
          <select className={inputCls} value={e.kind} onChange={(x) => setE({ ...e, kind: x.target.value as 'reps' | 'time' })}>
            <option value="reps">Repeticiones</option>
            <option value="time">Segundos</option>
          </select>
        </Field>
        <Field label="Por brazo">
          <select className={inputCls} value={e.perSide ? '1' : '0'} onChange={(x) => setE({ ...e, perSide: x.target.value === '1' })}>
            <option value="0">No</option>
            <option value="1">Sí</option>
          </select>
        </Field>
      </div>
      <Field label="Aviso de seguridad con barra">
        <select className={inputCls} value={e.barbellSafety ? '1' : '0'} onChange={(x) => setE({ ...e, barbellSafety: x.target.value === '1' })}>
          <option value="0">No</option>
          <option value="1">Sí: no ir al fallo sin asistencia</option>
        </select>
      </Field>
      <Btn variant="primary" className="w-full" onClick={save}>Guardar</Btn>
    </Sheet>
  )
}
