// Detalle de un ejercicio: récord, gráficos de peso máximo, volumen y 1RM estimado, e historial.
import { useState } from 'react'
import { Play } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { db } from '../db/db'
import { Btn, Card, Empty, Header, Section, Segmented, Stat } from '../components/ui'
import { useNav } from '../lib/nav'
import { exerciseHistory, fmtKg } from '../lib/calc'
import { isStagnant, progressionSuggestion, STAGNATION_TIPS } from '../lib/rules'
import { personalRecords } from '../lib/stats'
import { shortDate } from '../lib/dates'
import { tiktokUrl, youtubeUrl } from '../lib/links'
import { VideoList, VideoSaveSheet } from './Videos'
import { muscleLabel } from '../lib/labels'
import { summarize } from './Session'
import { DemoCues, DemoStage } from '../components/ExerciseDemo'

export default function ExerciseDetail({ id }: { id: string }) {
  const nav = useNav()
  const ex = useLiveQuery(() => db.exercises.get(id), [id])
  const sessions = useLiveQuery(() => db.sessions.where('status').equals('done').toArray(), [])
  const videos = useLiveQuery(() => db.videos.where('exerciseId').equals(id).toArray(), [id])
  const [chart, setChart] = useState<'peso' | 'volumen'>('peso')
  const [addVideo, setAddVideo] = useState(false)
  if (!ex || !sessions || !videos) return <div className="p-6 text-neutral-400">Cargando…</div>
  const h = exerciseHistory(sessions, id)
  const pr = personalRecords(sessions).get(id)
  const rows = h.map((p) => ({ fecha: shortDate(p.date), maximo: p.maxWeight, volumen: Math.round(p.volume), e1rm: p.bestE1rm, reps: p.totalReps }))
  const stagnant = isStagnant(h)
  const recent = [...sessions].sort((a, b) => b.startedAt - a.startedAt)
  const lastEntry = recent.map((s) => ({ s, e: s.exercises.find((x) => x.exerciseId === id && !x.skipped) })).find((x) => x.e)
  const sugg = lastEntry?.e ? progressionSuggestion(lastEntry.e, ex) : null
  const tip = { contentStyle: { background: 'rgba(22,25,31,0.85)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 14, backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)', boxShadow: '0 12px 30px -10px rgba(0,0,0,0.7)' } }
  const isTime = ex.kind === 'time'
  const bodyweight = h.every((p) => p.maxWeight === 0)

  return (
    <div className="pb-24">
      <Header title={ex.name} sub={`${muscleLabel(ex.muscle)} · ${ex.equipment === 'maquina' ? 'máquina' : ex.equipment}`} onBack={nav.pop} />
      <div className="p-3">
        <DemoStage ex={ex} />
        <div className="mt-4 mb-5 px-0.5"><DemoCues ex={ex} /></div>
        <div className="grid grid-cols-3 gap-2">
          <Stat label="Récord" value={pr ? (pr.weight ? fmtKg(pr.weight) : 'corporal') : '–'} sub={pr ? `× ${pr.reps}${isTime ? ' s' : ''} · ${shortDate(pr.date)}` : undefined} />
          <Stat label="1RM est." value={h.length ? fmtKg(Math.max(...h.map((p) => p.bestE1rm))) : '–'} />
          <Stat label="Sesiones" value={h.length} />
        </div>
        {sugg && <div className="rounded-xl bg-lime-400/10 border border-lime-700 text-lime-300 text-sm p-3 mt-3">⬆️ Próxima vez: {sugg.text}</div>}
        {stagnant && (
          <div className="rounded-xl bg-amber-950/50 border border-amber-700 text-amber-200 text-sm p-3 mt-3">
            ⏸️ Estancado: 3 sesiones sin mejorar peso ni repeticiones.
            <ul className="list-disc pl-5 mt-1">{STAGNATION_TIPS.map((t) => <li key={t}>{t}</li>)}</ul>
          </div>
        )}

        <Section title="Gráfico">
          {rows.length < 2 ? <Empty>Necesitas al menos 2 sesiones de este ejercicio.</Empty> : (
            <>
              <Segmented value={chart} onChange={setChart} options={[{ value: 'peso', label: bodyweight ? 'Repeticiones' : 'Peso máximo y 1RM' }, { value: 'volumen', label: 'Volumen (kg × reps)' }]} />
              <Card className="h-60 p-2 mt-2">
                <ResponsiveContainer width="100%" height="100%">
                  {chart === 'peso' ? (
                    <LineChart data={rows}><CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} /><XAxis dataKey="fecha" stroke="rgba(255,255,255,0.4)" tickLine={false} axisLine={false} fontSize={12} /><YAxis stroke="rgba(255,255,255,0.4)" tickLine={false} axisLine={false} fontSize={12} width={36} domain={['auto', 'auto']} /><Tooltip {...tip} /><Legend />
                      {bodyweight ? <Line isAnimationActive={false} dataKey="reps" name="reps totales" stroke="#a3e635" strokeWidth={3} /> : <>
                        <Line isAnimationActive={false} dataKey="maximo" name="peso máx." stroke="#a3e635" strokeWidth={3} />
                        <Line isAnimationActive={false} dataKey="e1rm" name="1RM est." stroke="#38bdf8" strokeDasharray="4 3" />
                      </>}
                    </LineChart>
                  ) : (
                    <LineChart data={rows}><CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} /><XAxis dataKey="fecha" stroke="rgba(255,255,255,0.4)" tickLine={false} axisLine={false} fontSize={12} /><YAxis stroke="rgba(255,255,255,0.4)" tickLine={false} axisLine={false} fontSize={12} width={44} /><Tooltip {...tip} /><Line isAnimationActive={false} dataKey="volumen" stroke="#f59e0b" strokeWidth={3} /></LineChart>
                  )}
                </ResponsiveContainer>
              </Card>
            </>
          )}
        </Section>

        <Section title="Videos" right={<button type="button" className="text-sm text-lime-400 min-h-[40px] px-2" onClick={() => setAddVideo(true)}>+ Guardar video</button>}>
          {videos.length > 0 && <div className="mb-2"><VideoList videos={videos} /></div>}
          <div className="grid grid-cols-2 gap-2">
            <a href={tiktokUrl(ex.tiktokQuery)} target="_blank" rel="noreferrer" className="min-h-[48px] rounded-full bg-white/[0.08] border border-white/[0.08] flex items-center justify-center gap-1.5"><Play size={14} fill="currentColor" /> TikTok</a>
            <a href={youtubeUrl(ex.youtubeQuery || ex.tiktokQuery)} target="_blank" rel="noreferrer" className="min-h-[48px] rounded-full bg-white/[0.08] border border-white/[0.08] flex items-center justify-center gap-1.5"><Play size={14} fill="currentColor" /> YouTube</a>
          </div>
        </Section>

        <Section title="Historial">
          {h.length === 0 ? <Empty>Aún no lo haces.</Empty> : (
            <div className="space-y-2">
              {recent.map((s) => {
                const e = s.exercises.find((x) => x.exerciseId === id && !x.skipped)
                if (!e) return null
                return (
                  <Card key={s.id} onClick={() => nav.push({ name: 'sessionDetail', id: s.id })}>
                    <div className="flex justify-between text-sm"><span className="font-semibold">{shortDate(s.date)} · {s.dayName}</span></div>
                    <div className="text-sm text-neutral-400">{summarize(e.sets, ex)}</div>
                    {e.note && <div className="text-xs text-neutral-500">📝 {e.note}</div>}
                  </Card>
                )
              })}
            </div>
          )}
        </Section>
        <Btn className="w-full mt-4" onClick={nav.pop}>Volver</Btn>
      </div>
      <VideoSaveSheet exerciseId={addVideo ? id : null} onClose={() => setAddVideo(false)} />
    </div>
  )
}
