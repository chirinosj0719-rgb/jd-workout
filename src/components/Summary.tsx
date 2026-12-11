import type { Exercise } from '../db/types'
import type { Insight, PeriodSummary } from '../lib/stats'
import { fmtKg, fmtNum } from '../lib/calc'
import { shortDate } from '../lib/dates'
import { Stat } from './ui'

function delta(n: number | null, unit: string, goodWhenDown = true) {
  if (n == null) return <span className="text-neutral-500">–</span>
  const sign = n > 0 ? '+' : ''
  const good = goodWhenDown ? n < 0 : n > 0
  const color = n === 0 ? 'text-neutral-300' : good ? 'text-emerald-400' : 'text-amber-400'
  return <span className={color}>{sign}{fmtNum(n, 2)} {unit}</span>
}

export function SummaryView({ sum, exMap, proteinMin, title }: { sum: PeriodSummary; exMap: Map<string, Exercise>; proteinMin: number; title?: string }) {
  return (
    <div>
      {title && <div className="text-sm text-neutral-400 mb-2">{title} · {shortDate(sum.from)} – {shortDate(sum.to)}</div>}
      <div className="grid grid-cols-2 gap-2">
        <Stat label="Sesiones de pesas" value={sum.sessions} sub={sum.trainingMin ? `${sum.trainingMin} min en total` : undefined} />
        <Stat label="Series hechas" value={sum.totalSets} sub={sum.volume ? `${sum.volume.toLocaleString('es-PE')} kg de volumen` : undefined} />
        <Stat label="Km corridos" value={fmtNum(sum.km, 2)} sub={sum.runs ? `${sum.runs} salida(s), ${sum.runMin} min` : 'sin carreras'} />
        <Stat
          label="Proteína promedio"
          value={sum.avgProtein != null ? `${sum.avgProtein} g` : '–'}
          sub={sum.avgProtein != null ? (sum.avgProtein >= proteinMin ? '✓ en la meta' : `meta ${proteinMin} g`) + ` · ${sum.foodDays} día(s)` : 'sin registro'}
        />
        <Stat label="Peso" value={sum.weightEnd != null ? fmtKg(sum.weightEnd) : '–'} sub={delta(sum.weightChange, 'kg')} />
        <Stat label="Cintura" value={sum.waistEnd != null ? `${fmtNum(sum.waistEnd)} cm` : '–'} sub={delta(sum.waistChange, 'cm')} />
      </div>
      <div className="mt-3">
        <div className="text-sm font-semibold mb-1">🏆 Récords ({sum.prs.length})</div>
        {sum.prs.length === 0 ? (
          <div className="text-sm text-neutral-500">Sin récords en este periodo.</div>
        ) : (
          <ul className="text-sm space-y-1">
            {sum.prs.slice(0, 12).map((p, i) => (
              <li key={i} className="flex justify-between gap-2">
                <span className="truncate">{exMap.get(p.exerciseId)?.name ?? p.exerciseId}</span>
                <span className="text-lime-300 shrink-0 tabular-nums">{p.weight ? fmtKg(p.weight) : 'corporal'} × {p.reps}{p.kind === 'reps' ? ' (reps)' : ''}</span>
              </li>
            ))}
            {sum.prs.length > 12 && <li className="text-neutral-500">y {sum.prs.length - 12} más…</li>}
          </ul>
        )}
      </div>
    </div>
  )
}

export function InsightsView({ items }: { items: Insight[] }) {
  if (items.length === 0) return null
  const icon = { good: '✅', warn: '⚠️', info: '💡' }
  return (
    <div className="mt-3 rounded-2xl bg-neutral-900 border border-neutral-800 p-4">
      <div className="text-sm font-semibold mb-2">🧠 Lo que noté</div>
      <ul className="space-y-2 text-sm">
        {items.map((x, i) => <li key={i} className="flex gap-2"><span>{icon[x.tone]}</span><span className="text-neutral-300">{x.text}</span></li>)}
      </ul>
    </div>
  )
}
