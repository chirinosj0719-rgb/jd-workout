// Comida: porciones con la mano por comida, proteína del día, favoritas, agua y hábitos.
import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, uid } from '../db/db'
import type { Favorite, Meal, MealSlot } from '../db/types'
import { Bar, Btn, Card, Check, Field, PageTitle, Section, Sheet, Stepper, inputCls } from '../components/ui'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useProteinTarget, useSettings, useToday } from '../lib/hooks'
import { PROTEIN_PER_EGG, PROTEIN_PER_PALM, portionTargets, portionTotals, proteinFromMeals } from '../lib/calc'
import { addDays, cap, prettyDate } from '../lib/dates'
import { emptyLog, emptyMeal, patchDayLog, patchMeal } from '../lib/daylog'

const SLOTS: { slot: MealSlot; label: string; time: string }[] = [
  { slot: 'desayuno', label: 'Desayuno', time: '7–9 a. m.' },
  { slot: 'almuerzo', label: 'Almuerzo', time: '1–2 p. m.' },
  { slot: 'preentreno', label: 'Pre-entreno', time: '1–2 h antes de entrenar' },
  { slot: 'cena', label: 'Cena', time: 'hasta 2 h después de entrenar' },
  { slot: 'extra', label: 'Extra / snack', time: 'cuando haga falta' },
]

const TIPS: Record<MealSlot, string> = {
  desayuno: '2–3 huevos + pan integral o avena + 1 fruta.',
  almuerzo: 'Plato con la regla de la mano: proteína, carbohidrato y verduras.',
  preentreno: 'Algo ligero: plátano + yogur griego, o pan integral con pollo o atún.',
  cena: 'Proteína + verduras + carbohidrato (arroz, papa o camote). Si va a tardar, batido al salir.',
  extra: 'Fruta, yogur griego, un puñado de maní o un scoop de proteína.',
}

function currentSlot(h: number): MealSlot {
  if (h < 11) return 'desayuno'
  if (h < 16) return 'almuerzo'
  if (h < 19) return 'preentreno'
  return 'cena'
}

export default function FoodScreen() {
  const today = useToday()
  const [date, setDate] = useState(today)
  const settings = useSettings()
  const target = useProteinTarget()
  const meals = useLiveQuery(() => db.meals.where('date').equals(date).toArray(), [date])
  const log = useLiveQuery(() => db.dayLogs.get(date), [date])
  const favorites = useLiveQuery(() => db.favorites.toArray(), [])
  const [favFor, setFavFor] = useState<MealSlot | null>(null)
  const [saveFav, setSaveFav] = useState<Meal | null>(null)
  const [open, setOpen] = useState<MealSlot | null>(currentSlot(new Date().getHours()))
  if (!meals || !favorites || !settings || !target) return null

  const l = log ?? emptyLog(date)
  const protein = proteinFromMeals(meals, l.extraProtein)
  const totals = portionTotals(meals)
  const tg = portionTargets(settings.carbCuts)
  const mealOf = (slot: MealSlot) => meals.find((m) => m.slot === slot) ?? emptyMeal(date, slot)

  const applyFav = async (f: Favorite, slot: MealSlot) => {
    await patchMeal(date, slot, (m) => ({
      ...m,
      text: m.text ? `${m.text}; ${f.text}` : f.text,
      palms: m.palms + f.palms, fists: m.fists + f.fists, cups: m.cups + f.cups, thumbs: m.thumbs + f.thumbs,
    }))
    if (f.extraProtein) await patchDayLog(date, (d) => ({ ...d, extraProtein: d.extraProtein + (f.extraProtein ?? 0) }))
    setFavFor(null)
  }

  return (
    <div className="px-3 pb-32">
      <PageTitle
        eyebrow={date === today ? 'Hoy' : 'Otro día'}
        title={date === today ? 'Comida' : cap(prettyDate(date))}
        right={
          <div className="flex items-center gap-1.5 pb-1">
            <button type="button" className="h-11 w-11 rounded-full bg-white/[0.08] border border-white/[0.08] flex items-center justify-center active:bg-white/[0.16]" aria-label="Día anterior" onClick={() => setDate(addDays(date, -1))}><ChevronLeft size={22} /></button>
            <button type="button" className="h-11 w-11 rounded-full bg-white/[0.08] border border-white/[0.08] flex items-center justify-center active:bg-white/[0.16] disabled:opacity-30" aria-label="Día siguiente" disabled={date >= today} onClick={() => setDate(addDays(date, 1))}><ChevronRight size={22} /></button>
          </div>
        }
      />
      {date !== today && <button type="button" className="text-sm text-lime-300 px-1.5 min-h-[32px]" onClick={() => setDate(today)}>Volver a hoy</button>}

      <Card className="mt-3">
        <div className="flex justify-between items-baseline mb-1">
          <span className="font-semibold">🥩 Proteína estimada</span>
          <span className="tabular-nums text-lg"><b>{protein}</b> / {target.min}–{target.max} g</span>
        </div>
        <Bar value={protein} max={target.max} marker={target.min} color={protein >= target.min ? 'bg-emerald-500' : 'bg-lime-400'} />
        <div className="text-xs text-neutral-500 mt-1">Cada palma ≈ {PROTEIN_PER_PALM} g. Reparte 20–40 g por comida cada 3–4 h.</div>
        <div className="grid grid-cols-4 gap-2 mt-3 text-center text-sm">
          <Portion label="Palmas" v={totals.palms} t={`${tg.palmsMin}–${tg.palmsMax}`} ok={totals.palms >= tg.palmsMin} />
          <Portion label="Puños" v={totals.fists} t={String(tg.fists)} ok={totals.fists >= tg.fists} />
          <Portion label="Manos" v={totals.cups} t={String(tg.cups)} ok={totals.cups <= tg.cups} over={totals.cups > tg.cups} />
          <Portion label="Pulgares" v={totals.thumbs} t={String(tg.thumbs)} ok={totals.thumbs <= tg.thumbs} over={totals.thumbs > tg.thumbs} />
        </div>
        <div className="text-xs text-neutral-500 mt-2">
          Para bajar grasa recortas 1 mano de carbohidrato en {settings.carbCuts} comida(s). Deja completa la de después de entrenar.
        </div>
        <div className="flex gap-2 mt-3">
          <Btn small className="flex-1" onClick={() => patchDayLog(date, (d) => ({ ...d, extraProtein: d.extraProtein + PROTEIN_PER_EGG }))}>+1 huevo (6 g)</Btn>
          <Btn small className="flex-1" onClick={() => patchDayLog(date, (d) => ({ ...d, extraProtein: d.extraProtein + 24 }))}>+1 scoop (24 g)</Btn>
        </div>
        {l.extraProtein > 0 && (
          <div className="flex items-center justify-between text-sm text-neutral-400 mt-2">
            <span>Extras sueltos: {l.extraProtein} g</span>
            <button type="button" className="text-neutral-500 min-h-[36px] px-2" onClick={() => patchDayLog(date, (d) => ({ ...d, extraProtein: 0 }))}>Borrar extras</button>
          </div>
        )}
      </Card>

      {meals.length === 0 && <RepeatYesterday date={date} />}

      <Section title="Comidas">
        <div className="space-y-2">
          {SLOTS.map(({ slot, label, time }) => {
            const m = mealOf(slot)
            const isOpen = open === slot
            const g = Math.round(m.palms * PROTEIN_PER_PALM)
            const empty = !m.text && m.palms + m.fists + m.cups + m.thumbs === 0
            return (
              <Card key={slot}>
                <button type="button" className="w-full text-left" onClick={() => setOpen(isOpen ? null : slot)}>
                  <div className="flex justify-between items-center">
                    <div>
                      <div className="font-bold flex items-center gap-2"><span className={`h-5 w-5 rounded-full flex items-center justify-center text-[11px] ${empty ? 'border-2 border-white/25' : 'liquid-green'}`}>{empty ? '' : '✓'}</span>{label}</div>
                      <div className="text-xs text-neutral-500">{time}</div>
                    </div>
                    <div className="text-right text-sm text-neutral-400">
                      {!empty && <div>{g} g prot.</div>}
                      <div className="text-xs">{m.palms}P · {m.fists}V · {m.cups}C · {m.thumbs}G</div>
                    </div>
                  </div>
                  {!isOpen && m.text && <div className="text-sm text-neutral-400 truncate mt-1">{m.text}</div>}
                </button>
                {isOpen && (
                  <div className="mt-3">
                    <input className={inputCls} placeholder="¿Qué comiste?" value={m.text} onChange={(e) => patchMeal(date, slot, (x) => ({ ...x, text: e.target.value }))} />
                    <div className="mt-2 divide-y divide-neutral-800">
                      <Stepper label="✋ Palmas de proteína" hint="≈24 g c/u · pollo, pescado, huevos, atún" value={m.palms} step={0.5} onStep={(d) => patchMeal(date, slot, (x) => ({ ...x, palms: Math.max(0, Math.round((x.palms + d) * 10) / 10) }))} />
                      <Stepper label="✊ Puños de verduras" hint="≈1 taza c/u" value={m.fists} step={0.5} onStep={(d) => patchMeal(date, slot, (x) => ({ ...x, fists: Math.max(0, Math.round((x.fists + d) * 10) / 10) }))} />
                      <Stepper label="🤲 Manos de carbohidrato" hint="½ taza arroz/menestra, 1 fruta, 1 papa" value={m.cups} step={0.5} onStep={(d) => patchMeal(date, slot, (x) => ({ ...x, cups: Math.max(0, Math.round((x.cups + d) * 10) / 10) }))} />
                      <Stepper label="👍 Pulgares de grasa" hint="≈1 cda · palta, aceite, maní" value={m.thumbs} step={0.5} onStep={(d) => patchMeal(date, slot, (x) => ({ ...x, thumbs: Math.max(0, Math.round((x.thumbs + d) * 10) / 10) }))} />
                    </div>
                    <p className="text-xs text-neutral-500 mt-2">💡 {TIPS[slot]}</p>
                    <div className="grid grid-cols-2 gap-2 mt-3">
                      <Btn small onClick={() => setFavFor(slot)}>⭐ Usar favorita</Btn>
                      <Btn small disabled={empty} onClick={() => setSaveFav(m)}>☆ Guardar como favorita</Btn>
                    </div>
                    {!empty && (
                      <button type="button" className="w-full text-sm text-neutral-500 mt-2 min-h-[40px]" onClick={() => { if (confirm('¿Vaciar esta comida?')) void db.meals.delete(m.id) }}>Vaciar comida</button>
                    )}
                  </div>
                )}
              </Card>
            )
          })}
        </div>
      </Section>

      <Section title="Checklist del día">
        <Card>
          <div className="flex justify-between items-center">
            <span className="font-semibold">💧 Agua</span>
            <span className="text-sm text-neutral-400">{l.water}/{settings.waterGlasses} vasos · {((l.water * settings.glassMl) / 1000).toFixed(2)} L</span>
          </div>
          <div className="flex gap-2 mt-2">
            <Btn small className="w-16" onClick={() => patchDayLog(date, (d) => ({ ...d, water: Math.max(0, d.water - 1) }))}>−</Btn>
            <div className="flex-1"><Bar value={l.water} max={settings.waterGlasses} color="bg-sky-400" /></div>
            <Btn small className="w-20" variant="primary" onClick={() => patchDayLog(date, (d) => ({ ...d, water: d.water + 1 }))}>+1</Btn>
          </div>
          <div className="mt-3 space-y-2">
            {settings.habits.map((h) => (
              <Check key={h.id} label={h.name} checked={!!l.habits[h.id]} onChange={(v) => patchDayLog(date, (d) => ({ ...d, habits: { ...d.habits, [h.id]: v } }))} />
            ))}
          </div>
          <Field label="Horas que dormiste (opcional)">
            <input className={inputCls} inputMode="decimal" placeholder="7.5" value={l.sleepHours ?? ''} onChange={(e) => {
              const v = e.target.value === '' ? undefined : Number(e.target.value.replace(',', '.'))
              void patchDayLog(date, (d) => ({ ...d, sleepHours: v, habits: v != null && !isNaN(v) ? { ...d.habits, sueno: v >= 7 } : d.habits }))
            }} />
          </Field>
        </Card>
      </Section>

      <Sheet open={!!favFor} onClose={() => setFavFor(null)} title="Comidas favoritas">
        <div className="space-y-2">
          {[...favorites].sort((a, b) => Number(b.slot === favFor) - Number(a.slot === favFor)).map((f) => (
            <div key={f.id} className="flex gap-2">
              <button type="button" onClick={() => favFor && applyFav(f, favFor)} className="flex-1 min-h-[56px] rounded-2xl bg-neutral-800 px-3 py-2 text-left active:bg-neutral-700">
                <div className="font-semibold">{f.name}</div>
                <div className="text-xs text-neutral-400">{f.palms}P · {f.fists}V · {f.cups}C · {f.thumbs}G{f.extraProtein ? ` · +${f.extraProtein} g` : ''}</div>
              </button>
              <button type="button" className="w-12 rounded-full bg-neutral-800 text-neutral-400" onClick={() => { if (confirm(`¿Borrar "${f.name}"?`)) void db.favorites.delete(f.id) }}>🗑</button>
            </div>
          ))}
        </div>
      </Sheet>
      <SaveFavSheet meal={saveFav} onClose={() => setSaveFav(null)} />
    </div>
  )
}

function RepeatYesterday({ date }: { date: string }) {
  const y = addDays(date, -1)
  const prev = useLiveQuery(() => db.meals.where('date').equals(y).toArray(), [y])
  const prevLog = useLiveQuery(() => db.dayLogs.get(y), [y])
  if (!prev || prev.length === 0) return null
  const copy = async () => {
    await db.meals.bulkPut(prev.map((m) => ({ ...m, id: `${date}:${m.slot}`, date })))
    if (prevLog?.extraProtein) await patchDayLog(date, (d) => ({ ...d, extraProtein: d.extraProtein + prevLog.extraProtein }))
  }
  const g = proteinFromMeals(prev, prevLog?.extraProtein ?? 0)
  return (
    <Btn className="w-full mt-3" onClick={copy}>↺ Repetir comidas de ayer ({g} g de proteína)</Btn>
  )
}

function Portion({ label, v, t, ok, over }: { label: string; v: number; t: string; ok: boolean; over?: boolean }) {
  return (
    <div className={`rounded-xl p-2 ${over ? 'bg-amber-950/50' : ok ? 'bg-emerald-950/40' : 'bg-neutral-800/60'}`}>
      <div className="text-lg font-bold tabular-nums">{Number.isInteger(v) ? v : v.toFixed(1)}</div>
      <div className="text-[11px] text-neutral-400">{label} / {t}</div>
    </div>
  )
}

function SaveFavSheet({ meal, onClose }: { meal: Meal | null; onClose: () => void }) {
  const [name, setName] = useState('')
  if (!meal) return null
  const save = async () => {
    await db.favorites.put({ id: uid(), name: name.trim() || meal.text || 'Mi comida', slot: meal.slot, text: meal.text, palms: meal.palms, fists: meal.fists, cups: meal.cups, thumbs: meal.thumbs })
    setName('')
    onClose()
  }
  return (
    <Sheet open onClose={onClose} title="Guardar favorita">
      <Field label="Nombre"><input className={inputCls} placeholder={meal.text || 'Ej. Pollo con arroz'} value={name} onChange={(e) => setName(e.target.value)} /></Field>
      <p className="text-sm text-neutral-400 mb-3">{meal.palms}P · {meal.fists}V · {meal.cups}C · {meal.thumbs}G</p>
      <Btn variant="primary" className="w-full" onClick={save}>Guardar</Btn>
    </Sheet>
  )
}
