import { useEffect, useState } from 'react'
import { BookOpen, ChevronRight, DatabaseBackup, Footprints, History, PencilLine, Scale, Settings, Star, type LucideIcon } from 'lucide-react'
import { Card, PageTitle, Section } from '../components/ui'
import { useNav, type Route } from '../lib/nav'

// colores tipo Ajustes de iOS: un cuadrado de color sólido por fila
const ITEMS: { icon: LucideIcon; color: string; label: string; sub: string; route: Route }[][] = [
  [
    { icon: Footprints, color: 'from-sky-300 to-sky-500', label: 'Correr', sub: 'Cronómetro, registro e historial', route: { name: 'run' } },
    { icon: Scale, color: 'from-emerald-300 to-emerald-500', label: 'Cuerpo', sub: 'Peso, cintura y fotos', route: { name: 'body' } },
    { icon: History, color: 'from-orange-300 to-orange-500', label: 'Historial', sub: 'Todas las sesiones y carreras', route: { name: 'history' } },
    { icon: Star, color: 'from-amber-200 to-amber-400', label: 'Videos guardados', sub: 'Los que te sirvieron, por ejercicio', route: { name: 'videos' } },
  ],
  [
    { icon: PencilLine, color: 'from-lime-300 to-lime-500', label: 'Editar rutina', sub: 'Días, ejercicios, series y orden', route: { name: 'editRoutine' } },
    { icon: BookOpen, color: 'from-teal-300 to-teal-500', label: 'Guía', sub: 'Reglas, comida, horarios y suplementos', route: { name: 'guide' } },
  ],
  [
    { icon: DatabaseBackup, color: 'from-cyan-300 to-cyan-600', label: 'Respaldo', sub: 'Exportar e importar tus datos', route: { name: 'backup' } },
    { icon: Settings, color: 'from-zinc-300 to-zinc-500', label: 'Ajustes', sub: 'Descanso, metas, hábitos, proteína', route: { name: 'settings' } },
  ],
]

export default function MoreScreen() {
  const nav = useNav()
  const [persisted, setPersisted] = useState<boolean | null>(null)
  const standalone = typeof window !== 'undefined' && (window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true)
  useEffect(() => {
    navigator.storage?.persisted?.().then(setPersisted).catch(() => setPersisted(null))
  }, [])
  return (
    <div className="px-3 pb-32">
      <PageTitle title="Más" />
      <div className="space-y-4 mt-4">
        {ITEMS.map((group, gi) => (
          <div key={gi} className="glass rim rounded-[26px] overflow-hidden">
            {group.map((it, i) => {
              const Icon = it.icon
              return (
                <button key={it.label} type="button" onClick={() => nav.push(it.route)} className="w-full flex items-center gap-3 pl-3.5 text-left active:bg-white/[0.07] no-press">
                  <span className={`h-9 w-9 shrink-0 rounded-[11px] bg-gradient-to-b ${it.color} text-black/80 flex items-center justify-center shadow-[inset_0_1px_0_rgb(255_255_255/0.5),0_4px_10px_-4px_rgb(0_0_0/0.6)]`}>
                    <Icon size={19} strokeWidth={2.3} />
                  </span>
                  <span className={`flex-1 min-w-0 flex items-center gap-2 py-3 pr-3 ${i > 0 ? 'border-t border-white/[0.07]' : ''}`}>
                    <span className="flex-1 min-w-0">
                      <span className="block font-semibold text-[17px]">{it.label}</span>
                      <span className="block text-[13px] text-white/50 truncate">{it.sub}</span>
                    </span>
                    <ChevronRight size={18} className="text-white/30 shrink-0" />
                  </span>
                </button>
              )
            })}
          </div>
        ))}
      </div>
      {!standalone && (
        <Section title="Instálala en tu iPhone">
          <Card>
            <ol className="list-decimal pl-5 space-y-1 text-sm text-neutral-300">
              <li>Abre esta página en <b>Safari</b>.</li>
              <li>Toca el botón <b>Compartir</b> (cuadrado con flecha).</li>
              <li>Elige <b>Agregar a pantalla de inicio</b> → Agregar.</li>
              <li>Ábrela desde el ícono: funciona sin internet.</li>
            </ol>
          </Card>
        </Section>
      )}
      <p className="text-xs text-neutral-600 mt-6 text-center">
        JD Workout v1 · datos solo en este teléfono{persisted === true ? ' · almacenamiento protegido ✓' : persisted === false ? ' · haz respaldos seguido' : ''}
      </p>
    </div>
  )
}
