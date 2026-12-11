// Todas las sesiones y carreras, de la más reciente a la más antigua.
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import { Card, Empty, Header } from '../components/ui'
import { useNav } from '../lib/nav'
import { formatPace, pace } from '../lib/calc'
import { cap, fmtDuration, prettyDate } from '../lib/dates'

export default function HistoryScreen() {
  const nav = useNav()
  const sessions = useLiveQuery(() => db.sessions.where('status').equals('done').toArray(), [])
  const runs = useLiveQuery(() => db.runs.toArray(), [])
  if (!sessions || !runs) return null
  const rows = [
    ...sessions.map((s) => ({ kind: 'gym' as const, date: s.date, t: s.startedAt, s })),
    ...runs.map((r) => ({ kind: 'run' as const, date: r.date, t: r.createdAt, r })),
  ].sort((a, b) => b.date.localeCompare(a.date) || b.t - a.t)
  return (
    <div className="pb-24">
      <Header title="Historial" onBack={nav.pop} />
      <div className="p-3 space-y-2">
        {rows.length === 0 && <Empty>Aún no hay sesiones terminadas.</Empty>}
        {rows.map((x) => x.kind === 'gym' ? (
          <Card key={x.s.id} onClick={() => nav.push({ name: 'sessionDetail', id: x.s.id })}>
            <div className="text-xs text-neutral-500">{cap(prettyDate(x.date))}</div>
            <div className="font-semibold">🏋️ {x.s.dayName}</div>
            <div className="text-sm text-neutral-400">{x.s.totalSets} series · {fmtDuration(x.s.durationSec ?? 0)} · {(x.s.volume ?? 0).toLocaleString('es-PE')} kg</div>
          </Card>
        ) : (
          <Card key={x.r.id} onClick={() => nav.push({ name: 'run' })}>
            <div className="text-xs text-neutral-500">{cap(prettyDate(x.date))}</div>
            <div className="font-semibold">🏃 {x.r.distanceKm} km</div>
            <div className="text-sm text-neutral-400">{x.r.durationMin} min · {formatPace(pace(x.r.durationMin, x.r.distanceKm))} min/km</div>
          </Card>
        ))}
      </div>
    </div>
  )
}
