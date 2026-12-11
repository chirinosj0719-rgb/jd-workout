import { useState } from 'react'
import { db, saveSettings, uid } from '../db/db'
import type { Settings } from '../db/types'
import { Btn, Card, Check, Field, Header, Section, Stepper, inputCls } from '../components/ui'
import { useNav } from '../lib/nav'
import { useLatestWeight, useSettings } from '../lib/hooks'
import { proteinTarget } from '../lib/calc'
import { beep, unlockAudio } from '../lib/sound'
import { addDays, weekStart, ymd } from '../lib/dates'
import { buildIcs, shareIcs } from '../lib/ics'

export default function SettingsScreen() {
  const nav = useNav()
  const s = useSettings()
  const weight = useLatestWeight()
  const [newHabit, setNewHabit] = useState('')
  const [icsMsg, setIcsMsg] = useState('')
  if (!s) return null
  const set = (p: Partial<Settings>) => void saveSettings(p)
  const auto = weight ? proteinTarget(weight) : null
  const thisMonday = weekStart(ymd())
  const nextMonday = addDays(thisMonday, 7)

  return (
    <div className="pb-24">
      <Header title="Ajustes" onBack={nav.pop} />
      <div className="p-3">
        <Section title="Entrenamiento">
          <Card>
            <div className="flex justify-between items-baseline"><span>Descanso entre series</span><b className="text-xl tabular-nums">{s.restSec} s</b></div>
            <input type="range" min={60} max={120} step={5} value={s.restSec} onChange={(e) => set({ restSec: Number(e.target.value) })} className="w-full h-10 accent-lime-400" />
            <div className="flex justify-between text-xs text-neutral-500"><span>60 s</span><span>90 s</span><span>120 s</span></div>
            <div className="space-y-2 mt-3">
              <Check label="Sonido al terminar el descanso" checked={s.sound} onChange={(v) => set({ sound: v })} />
              <Check label="Vibrar al terminar" sub="En iPhone la web no puede vibrar; suena el pitido." checked={s.vibrate} onChange={(v) => set({ vibrate: v })} />
              <Check label="Pantalla encendida durante la sesión" checked={s.wakeLock} onChange={(v) => set({ wakeLock: v })} />
              <Check label="+30 s de descanso en los ejercicios grandes" sub="Press, remos, dominadas, jalón (los de 8–12 reps)" checked={!!s.smartRest} onChange={(v) => set({ smartRest: v })} />
            </div>
            <Stepper label="Peso de la barra (calculadora de discos)" value={s.barKg ?? 20} step={2.5} min={0} onChange={(v) => set({ barKg: v })} />
            <Btn small className="mt-3" onClick={() => { unlockAudio(); beep(3) }}>🔊 Probar sonido</Btn>
          </Card>
        </Section>

        <Section title="Recordatorios (calendario del iPhone)">
          <Card>
            <p className="text-sm text-neutral-400 mb-3">Una app web no puede mandarte notificaciones sin internet, pero tu calendario sí. Esto agrega tus días de entrenamiento (aviso 1 h antes para el pre-entreno), creatina diaria, pesaje semanal, cintura cada 2 semanas, fotos cada 4, resumen del domingo y respaldo.</p>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Hora de entrenar"><input type="time" className={inputCls} value={s.trainTime ?? '19:00'} onChange={(e) => set({ trainTime: e.target.value || '19:00' })} /></Field>
              <Field label="Hora de la creatina"><input type="time" className={inputCls} value={s.creatineTime ?? '09:00'} onChange={(e) => set({ creatineTime: e.target.value || '09:00' })} /></Field>
            </div>
            <Btn variant="primary" className="w-full" onClick={async () => {
              const days = await db.days.toArray()
              await shareIcs(buildIcs(days, { trainTime: s.trainTime ?? '19:00', creatineTime: s.creatineTime ?? '09:00' }))
              setIcsMsg('Elige "Calendario" o abre el archivo y toca "Agregar todo". Si cambias la rutina u horarios, bórralos del calendario y vuelve a agregarlos.')
            }}>📅 Agregar recordatorios a mi calendario</Btn>
            {icsMsg && <p className="text-sm text-emerald-300 mt-2">{icsMsg}</p>}
            <div className="mt-3">
              <Check label="Número en el ícono de la app" sub="Muestra cuántas cosas te faltan hoy (iPhone con iOS 16.4+, app instalada). Pide permiso de notificaciones." checked={!!s.badge} onChange={async (v) => {
                if (v && 'Notification' in window && Notification.permission !== 'granted') {
                  try { await Notification.requestPermission() } catch { /* sin soporte */ }
                }
                set({ badge: v })
              }} />
            </div>
          </Card>
        </Section>

        <Section title="Metas de la semana">
          <Card>
            <Stepper label="Días de pesas" value={s.gymTarget} min={1} onChange={(v) => set({ gymTarget: Math.min(7, v) })} />
            <Stepper label="Carreras" value={s.runTarget} min={0} onChange={(v) => set({ runTarget: Math.min(7, v) })} />
            <p className="text-xs text-neutral-500 mt-1">Una semana cumplida suma a tu racha.</p>
          </Card>
        </Section>

        <Section title="Semana ligera (1 serie menos)">
          <Card>
            <p className="text-sm text-neutral-400 mb-2">{s.deloadWeek ? (s.deloadWeek === thisMonday ? 'Activa esta semana.' : `Programada para la semana del ${s.deloadWeek}.`) : 'No programada.'}</p>
            <div className="grid grid-cols-3 gap-2">
              <Btn small onClick={() => set({ deloadWeek: thisMonday })}>Esta semana</Btn>
              <Btn small onClick={() => set({ deloadWeek: nextMonday })}>La próxima</Btn>
              <Btn small variant="ghost" onClick={() => set({ deloadWeek: undefined })}>Quitar</Btn>
            </div>
          </Card>
        </Section>

        <Section title="Comida">
          <Card>
            <Check label="Meta de proteína automática según mi peso" sub={auto ? `Con ${weight} kg: ${auto.min}–${auto.max} g (1.6–2 g/kg)` : 'Registra tu peso en Cuerpo'} checked={s.autoProtein} onChange={(v) => set({ autoProtein: v })} />
            {!s.autoProtein && (
              <div className="grid grid-cols-2 gap-2 mt-3">
                <Field label="Proteína mín. (g)"><input className={inputCls} inputMode="numeric" value={s.proteinMin} onChange={(e) => set({ proteinMin: Number(e.target.value) || 0 })} /></Field>
                <Field label="Proteína máx. (g)"><input className={inputCls} inputMode="numeric" value={s.proteinMax} onChange={(e) => set({ proteinMax: Number(e.target.value) || 0 })} /></Field>
              </div>
            )}
            <Stepper label="Aviso de proteína baja a las" hint="Si vas por debajo del 60% de la meta" value={s.proteinAlertHour} min={12} onChange={(v) => set({ proteinAlertHour: Math.min(23, v) })} />
            <Stepper label="Comidas con 1 mano menos de carbohidrato" hint="Ajuste para bajar grasa" value={s.carbCuts} min={0} onChange={(v) => set({ carbCuts: Math.min(4, v) })} />
            <Stepper label="Vasos de agua al día" value={s.waterGlasses} min={1} onChange={(v) => set({ waterGlasses: v })} />
            <Stepper label="Ml por vaso" value={s.glassMl} step={50} min={100} onChange={(v) => set({ glassMl: v })} />
          </Card>
        </Section>

        <Section title="Hábitos diarios">
          <Card>
            <div className="space-y-2">
              {s.habits.map((h, i) => (
                <div key={h.id} className="flex gap-2">
                  <input className={inputCls} value={h.name} onChange={(e) => set({ habits: s.habits.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })} />
                  <button type="button" className="w-12 rounded-full bg-neutral-800" onClick={() => set({ habits: s.habits.filter((_, j) => j !== i) })}>🗑</button>
                </div>
              ))}
              <div className="flex gap-2">
                <input className={inputCls} placeholder="Nuevo hábito (ej. estirar 10 min)" value={newHabit} onChange={(e) => setNewHabit(e.target.value)} />
                <Btn small variant="primary" disabled={!newHabit.trim()} onClick={() => { set({ habits: [...s.habits, { id: uid(), name: newHabit.trim() }] }); setNewHabit('') }}>+</Btn>
              </div>
            </div>
          </Card>
        </Section>

        <Section title="Plan">
          <Card>
            <Field label="Fecha de inicio del plan" hint="Cuenta las semanas y el calendario desde aquí.">
              <input type="date" className={inputCls} value={s.startDate} max={ymd()} onChange={(e) => e.target.value && set({ startDate: e.target.value })} />
            </Field>
          </Card>
        </Section>

        <Section title="Zona de peligro">
          <Btn variant="danger" className="w-full" onClick={async () => {
            if (!confirm('¿Borrar TODOS los datos de la app? Haz un respaldo antes.')) return
            if (!confirm('Seguro, ¿borrar todo?')) return
            await db.delete()
            localStorage.clear()
            location.reload()
          }}>Borrar todos los datos</Btn>
        </Section>
      </div>
    </div>
  )
}
