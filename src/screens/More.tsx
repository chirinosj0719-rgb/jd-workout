import { useEffect, useState } from 'react'
import { Card, Section } from '../components/ui'
import { useNav, type Route } from '../lib/nav'

const ITEMS: { icon: string; label: string; sub: string; route: Route }[] = [
  { icon: '🏃', label: 'Correr', sub: 'Cronómetro, registro e historial', route: { name: 'run' } },
  { icon: '⚖️', label: 'Cuerpo', sub: 'Peso, cintura y fotos', route: { name: 'body' } },
  { icon: '⭐', label: 'Videos guardados', sub: 'Los que te sirvieron, por ejercicio', route: { name: 'videos' } },
  { icon: '📋', label: 'Historial', sub: 'Todas las sesiones y carreras', route: { name: 'history' } },
  { icon: '✏️', label: 'Editar rutina', sub: 'Días, ejercicios, series y orden', route: { name: 'editRoutine' } },
  { icon: '📖', label: 'Guía', sub: 'Reglas, comida, horarios y suplementos', route: { name: 'guide' } },
  { icon: '💾', label: 'Respaldo', sub: 'Exportar e importar tus datos', route: { name: 'backup' } },
  { icon: '⚙️', label: 'Ajustes', sub: 'Descanso, metas, hábitos, proteína', route: { name: 'settings' } },
]

export default function MoreScreen() {
  const nav = useNav()
  const [persisted, setPersisted] = useState<boolean | null>(null)
  const standalone = typeof window !== 'undefined' && (window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true)
  useEffect(() => {
    navigator.storage?.persisted?.().then(setPersisted).catch(() => setPersisted(null))
  }, [])
  return (
    <div className="p-3 pb-28">
      <div className="pt-safe" />
      <h1 className="text-2xl font-bold mt-2 px-1">Más</h1>
      <div className="space-y-2 mt-3">
        {ITEMS.map((it) => (
          <Card key={it.label} onClick={() => nav.push(it.route)}>
            <div className="flex items-center gap-3">
              <span className="text-2xl">{it.icon}</span>
              <div className="flex-1">
                <div className="font-semibold">{it.label}</div>
                <div className="text-sm text-neutral-400">{it.sub}</div>
              </div>
              <span className="text-neutral-600">›</span>
            </div>
          </Card>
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
