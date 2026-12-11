// Resumen de una sesión terminada: duración, series, volumen, récords y qué hacer la próxima vez.
import { useLiveQuery } from 'dexie-react-hooks'
import { db, saveSettings } from '../db/db'
import { Alert, Btn, Card, CountUp, Header, Section, Stat } from '../components/ui'
import { Trophy } from 'lucide-react'
import { useNav } from '../lib/nav'
import { exerciseHistory, fmtKg } from '../lib/calc'
import { progressionSuggestion, recoveryCheck } from '../lib/rules'
import { findPRs } from '../lib/stats'
import { addDays, cap, fmtDuration, prettyDate, weekStart, ymd } from '../lib/dates'
import { useSettings } from '../lib/hooks'
import { getActiveSession, saveSessionAsRoutine } from '../lib/sessions'
import { muscleLabel } from '../lib/labels'
import { summarize } from './Session'

export default function SessionDetail({ id }: { id: string }) {
  const nav = useNav()
  const settings = useSettings()
  const s = useLiveQuery(() => db.sessions.get(id), [id])
  const all = useLiveQuery(() => db.sessions.where('status').equals('done').toArray(), [])
  const exercises = useLiveQuery(() => db.exercises.toArray(), [])
  if (!s || !all || !exercises || !settings) return <div className="p-6 text-neutral-400">Cargando…</div>
  const exMap = new Map(exercises.map((e) => [e.id, e]))
  const prs = findPRs(all).filter((p) => p.sessionId === s.id)
  const before = all.filter((x) => x.startedAt < s.startedAt)
  const rc = recoveryCheck(s, (exId) => exerciseHistory(before, exId).at(-1) ?? null, (x) => exMap.get(x)?.name ?? x)
  const nextMonday = addDays(weekStart(s.date), 7)
  const isRecent = s.date >= addDays(ymd(), -6)
  const suggestions = s.exercises
    .filter((e) => !e.skipped)
    .map((e) => ({ e, ex: exMap.get(e.exerciseId) }))
    .map(({ e, ex }) => (ex ? { name: ex.name, sug: progressionSuggestion(e, ex) } : null))
    .filter((x): x is { name: string; sug: NonNullable<ReturnType<typeof progressionSuggestion>> } => !!x && !!x.sug)

  const share = async () => {
    const lines = [
      `🏋️ ${s.dayName} — ${cap(prettyDate(s.date))}`,
      `${s.totalSets ?? 0} series · ${fmtDuration(s.durationSec ?? 0)} · ${(s.volume ?? 0).toLocaleString('es-PE')} kg de volumen`,
      ...(prs.length ? [`🏆 ${prs.length} récord(s): ${prs.map((p) => `${exMap.get(p.exerciseId)?.name} ${p.weight ? fmtKg(p.weight) : ''} × ${p.reps}`).join(', ')}`] : []),
      'Con JD Workout 💪',
    ]
    const text = lines.join('\n')
    try {
      if (navigator.share) await navigator.share({ text })
      else { await navigator.clipboard.writeText(text); alert('Copiado. Pégalo donde quieras.') }
    } catch { /* cancelado */ }
  }
  const reopen = async () => {
    const act = await getActiveSession()
    if (act && act.id !== s.id) { alert('Primero termina la sesión que tienes en curso.'); return }
    await db.sessions.put({ ...s, status: 'active' })
    nav.replace({ name: 'session', id: s.id })
  }
  const saveAsRoutine = async () => {
    const days = await db.days.toArray()
    const n = days.filter((d) => d.id.startsWith('profe')).length + 1
    const muscles = [...new Set(s.exercises.filter((e) => !e.skipped).map((e) => muscleLabel(exMap.get(e.exerciseId)?.muscle ?? '')))].filter(Boolean)
    const name = prompt('Nombre de la rutina', `Profe ${n}: ${muscles.join(' + ')}`)
    if (!name) return
    await saveSessionAsRoutine(s, name)
    alert('Guardada. La encuentras en Rutina y en Hoy → Elegir otra sesión.')
  }
  const remove = async () => {
    if (!confirm('¿Borrar esta sesión del historial?')) return
    await db.sessions.delete(s.id)
    nav.pop()
  }

  return (
    <div className="pb-24">
      <Header title={s.dayName} sub={cap(prettyDate(s.date))} onBack={nav.pop} />
      <div className="p-3 stagger">
        {prs.length > 0 && <div className="liquid-lime animate-ring-pulse rounded-[24px] p-4 text-center text-lg font-bold mb-3 flex items-center justify-center gap-2"><Trophy size={22} /> ¡{prs.length} récord(s) nuevo(s)!</div>}
        <div className="grid grid-cols-3 gap-2">
          <Stat label="Duración" value={<CountUp value={s.durationSec ?? 0} format={(n) => fmtDuration(n)} />} />
          <Stat label="Series" value={<CountUp value={s.totalSets ?? 0} />} />
          <Stat label="Volumen" value={<CountUp value={s.volume ?? 0} format={(n) => (s.volume ?? 0) >= 1000 ? `${(n / 1000).toFixed(1)} t` : `${Math.round(n)} kg`} />} sub="peso × reps" />
        </div>
        {(s.energy || s.elbowPain != null) && (
          <p className="text-sm text-neutral-400 mt-2">
            {s.energy ? `Energía: ${['😫', '😕', '😐', '🙂', '💪'][s.energy - 1]}` : ''}{s.elbowPain != null ? ` · Codo: ${s.elbowPain}/10` : ''}
          </p>
        )}
        {s.notes && <p className="text-sm text-neutral-300 mt-1">📝 {s.notes}</p>}

        {rc.flag && isRecent && (
          <div className="mt-3">
            <Alert tone="warn" title="Bajaron las repeticiones en la mayoría de ejercicios" actions={
              settings.deloadWeek === nextMonday
                ? <span className="text-sm text-emerald-300">✓ Semana ligera programada</span>
                : <Btn small variant="primary" onClick={() => saveSettings({ deloadWeek: nextMonday })}>Quitar 1 serie la próxima semana</Btn>
            }>
              {rc.dropped} de {rc.compared}: {rc.droppedNames.join(', ')}. Puede ser cansancio acumulado: descansa bien antes de la próxima.
            </Alert>
          </div>
        )}

        {suggestions.length > 0 && (
          <Section title="La próxima vez">
            <div className="space-y-2">
              {suggestions.map((x) => (
                <div key={x.name} className="rounded-xl bg-lime-400/10 border border-lime-700 p-3 text-sm"><b>{x.name}:</b> {x.sug.text}</div>
              ))}
            </div>
          </Section>
        )}

        {prs.length > 0 && (
          <Section title="Récords">
            <Card>
              <ul className="space-y-1 text-sm">
                {prs.map((p, i) => (
                  <li key={i} className="flex justify-between"><span>{exMap.get(p.exerciseId)?.name}</span><span className="text-lime-300">{p.weight ? fmtKg(p.weight) : 'corporal'} × {p.reps}</span></li>
                ))}
              </ul>
            </Card>
          </Section>
        )}

        <Section title="Ejercicios">
          <div className="space-y-2">
            {s.exercises.map((e) => {
              const ex = exMap.get(e.exerciseId)
              return (
                <Card key={e.key} className={e.skipped ? 'opacity-45' : ''} onClick={() => nav.push({ name: 'exercise', id: e.exerciseId })}>
                  <div className="font-semibold">{ex?.name ?? e.exerciseId}{e.skipped ? ' (saltado)' : ''}</div>
                  {!e.skipped && <div className="text-sm text-neutral-400">{summarize(e.sets, ex)}</div>}
                  {e.note && <div className="text-xs text-neutral-500">📝 {e.note}</div>}
                </Card>
              )
            })}
          </div>
        </Section>
        <Btn variant="primary" className="w-full mt-4" onClick={() => { nav.setTab('hoy') }}>Listo</Btn>
        {s.exercises.some((e) => !e.skipped) && (
          <Btn className="w-full mt-2" onClick={saveAsRoutine}>💾 Guardar como rutina para repetirla</Btn>
        )}
        <Btn className="w-full mt-2" onClick={share}>📤 Compartir resumen</Btn>
        <Btn className="w-full mt-2" onClick={reopen}>✏️ Corregir series de esta sesión</Btn>
        <Btn variant="ghost" className="w-full mt-2" onClick={remove}>Borrar sesión</Btn>
      </div>
    </div>
  )
}
