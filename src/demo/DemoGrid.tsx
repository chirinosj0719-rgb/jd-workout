// Página de prueba (solo desarrollo): cada plantilla en pose A, pose B y animada.
import { DemoCanvas, DemoStage } from '../components/ExerciseDemo'
import { SEED_EXERCISES } from '../db/seed'
import { ALL_TEMPLATES, demoFromTemplate } from './patterns'
import type { Muscle } from './rig'

const EXTRA: Record<string, Muscle> = { 'sentadilla': 'piernas', 'peso-muerto': 'espalda' }

export default function DemoGrid() {
  const q = new URLSearchParams(location.search).get('demos')
  const keys = Object.keys(ALL_TEMPLATES).filter((k) => !q || k === q || q.split(',').includes(k))
  const one = keys.length === 1 ? SEED_EXERCISES.find((e) => e.id === keys[0]) : undefined
  return (
    <div className="p-3 grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(330px, 1fr))' }}>
      {one && <div className="max-w-sm"><DemoStage ex={one} /></div>}
      {keys.map((k) => {
        const ex = SEED_EXERCISES.find((e) => e.id === k)
        const demo = demoFromTemplate(k, (ex?.muscle as Muscle) ?? EXTRA[k] ?? 'pecho')
        return (
          <div key={k} className="rounded-xl border border-white/10 p-2">
            <div className="text-xs text-white/70 mb-1">{k}</div>
            <div className="grid grid-cols-3 gap-1">
              {[0, 1, undefined].map((f, i) => (
                <div key={i} className="aspect-[5/4] rounded-lg bg-white/[0.04]">
                  <DemoCanvas demo={demo} freeze={f} detail={f === undefined} framing={f === undefined ? 'stage' : 'thumb'} />
                </div>
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}
