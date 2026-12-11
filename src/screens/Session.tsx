// Pantalla de sesión: tarjetas de ejercicio, series, temporizador, videos y terminar.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, uid } from '../db/db'
import type { Equipment, Exercise, Muscle, Session, SessionExercise, SetEntry, Video } from '../db/types'
import { Btn, Check, Header, NumInput, Sheet, inputCls } from '../components/ui'
import { useNav } from '../lib/nav'
import { useNow, useSettings } from '../lib/hooks'
import { useRestTimer } from '../lib/timer'
import { exerciseHistory, fmtKg, lastExerciseEntry, platesPerSide, sessionDoneSets, sessionEta, sessionPlannedSets } from '../lib/calc'
import { isStagnant, progressionSuggestion, STAGNATION_TIPS, type Progression } from '../lib/rules'
import { personalRecords } from '../lib/stats'
import { fmtDuration } from '../lib/dates'
import { tiktokUrl, youtubeUrl } from '../lib/links'
import { keepAwake, resetWakeLock } from '../lib/sound'
import { discardSession, finishSession } from '../lib/sessions'
import { VideoSaveSheet, VideoList } from './Videos'
import { MUSCLE_LABEL, muscleLabel } from '../lib/labels'
import { ChevronDown, Flame, Play, Plus } from 'lucide-react'

const EQUIP_LABEL: Record<Equipment, string> = { maquina: 'máquina', polea: 'polea', barra: 'barra', mancuerna: 'mancuerna', corporal: 'peso corporal' }
const norm = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

export default function SessionScreen({ id }: { id: string }) {
  const nav = useNav()
  const settings = useSettings()
  const timer = useRestTimer()
  const dbSession = useLiveQuery(() => db.sessions.get(id), [id])
  const exercises = useLiveQuery(() => db.exercises.toArray(), [])
  const doneSessions = useLiveQuery(() => db.sessions.where('status').equals('done').toArray(), [])
  const videos = useLiveQuery(() => db.videos.toArray(), [])
  const [s, setS] = useState<Session | null>(null)
  const sRef = useRef<Session | null>(null)
  const [openKey, setOpenKey] = useState<string | null>(null)
  const [finishOpen, setFinishOpen] = useState(false)
  const [addOpen, setAddOpen] = useState(false)
  const [q, setQ] = useState('')
  const [newMuscle, setNewMuscle] = useState<Muscle>('espalda')
  const [newEquip, setNewEquip] = useState<Equipment>('maquina')
  const [videoFor, setVideoFor] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const prs = useMemo(() => personalRecords(doneSessions ?? []), [doneSessions])
  const now = useNow(1000)
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({})

  // copia local para escribir sin saltos; se guarda en la base en cada cambio
  useEffect(() => {
    if (dbSession && !s) { sRef.current = dbSession; setS(dbSession) }
  }, [dbSession, s])

  // pantalla siempre encendida durante la sesión
  useEffect(() => {
    if (!settings?.wakeLock) return
    void keepAwake(true)
    const onVis = () => {
      if (document.visibilityState === 'visible') { resetWakeLock(); void keepAwake(true) }
    }
    document.addEventListener('visibilitychange', onVis)
    return () => { document.removeEventListener('visibilitychange', onVis); void keepAwake(false) }
  }, [settings?.wakeLock])

  const exMap = useMemo(() => new Map((exercises ?? []).map((e) => [e.id, e])), [exercises])

  if (dbSession === undefined || !s || !exercises || !doneSessions || !settings) {
    return <div className="p-6 text-neutral-400">Cargando…</div>
  }
  if (dbSession === null) {
    return <div className="p-6">Sesión no encontrada. <Btn onClick={nav.pop}>Volver</Btn></div>
  }

  // siempre sobre la versión más reciente (evita pisar cambios hechos en el mismo toque)
  const save = (next: Session) => {
    sRef.current = next
    setS(next)
    void db.sessions.put(next)
  }
  const updateEx = (key: string, fn: (e: SessionExercise) => SessionExercise) => {
    const cur = sRef.current ?? s
    save({ ...cur, exercises: cur.exercises.map((e) => (e.key === key ? fn(e) : e)) })
  }

  const current = s.exercises.find((e) => !e.skipped && e.sets.some((x) => !x.done))
  const expandedKey = openKey ?? current?.key ?? null
  const done = sessionDoneSets(s)
  const planned = sessionPlannedSets(s)
  const elapsed = Math.floor((now - s.startedAt) / 1000)
  const eta = new Date(sessionEta(s.startedAt, now, done, planned, settings.restSec))
  const etaTxt = planned === 0 ? '' : done < planned ? ` · fin ~${eta.getHours()}:${String(eta.getMinutes()).padStart(2, '0')}` : ' · ¡todo hecho!'

  const onSetDone = (e: SessionExercise, setIdx: number) => {
    const set = e.sets[setIdx]
    const nowMs = Date.now()
    let isLastOfExercise = false
    updateEx(e.key, (x) => {
      const sets = x.sets.map((y, i) => (i === setIdx ? { ...y, done: !y.done, doneAt: !y.done ? nowMs : undefined } : y))
      isLastOfExercise = sets.every((y) => y.done)
      return { ...x, sets }
    })
    if (!set.done) {
      const ex = exMap.get(e.exerciseId)
      const cur = (sRef.current ?? s).exercises.find((y) => y.key === e.key)?.sets[setIdx]
      const pr = prs.get(e.exerciseId)
      if (cur && pr && cur.reps != null && ((cur.weight ?? 0) > pr.weight || ((cur.weight ?? 0) === pr.weight && cur.reps > pr.reps))) {
        setToast(`🏆 ¡Récord en ${ex?.name}! ${cur.weight ?? 0} kg × ${cur.reps}`)
        setTimeout(() => setToast(null), 3500)
      }
      const big = settings.smartRest && e.repMin <= 8 && ex?.kind !== 'time'
      timer.start(settings.restSec + (big ? 30 : 0), ex?.name)
      if (isLastOfExercise) {
        setOpenKey(null)
        // lleva la vista al siguiente ejercicio
        const idx = s.exercises.findIndex((y) => y.key === e.key)
        const next = s.exercises.slice(idx + 1).find((y) => !y.skipped && y.sets.some((z) => !z.done))
        if (next) setTimeout(() => cardRefs.current[next.key]?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150)
      }
    }
  }

  const move = (key: string, dir: -1 | 1) => {
    const cur = sRef.current ?? s
    const i = cur.exercises.findIndex((e) => e.key === key)
    const j = i + dir
    if (j < 0 || j >= cur.exercises.length) return
    const arr = [...cur.exercises]
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
    save({ ...cur, exercises: arr })
  }

  const addExercise = (exerciseId: string) => {
    const last = lastExerciseEntry(doneSessions, exerciseId)
    const se: SessionExercise = {
      key: uid(),
      exerciseId,
      repMin: last?.ex.repMin ?? 10,
      repMax: last?.ex.repMax ?? 15,
      tip: last?.ex.tip ?? '',
      sets: Array.from({ length: 3 }, () => ({ weight: null, reps: null, done: false })),
    }
    const cur = sRef.current ?? s
    save({ ...cur, exercises: [...cur.exercises, se] })
    setAddOpen(false)
    setQ('')
    setOpenKey(se.key)
  }

  // ejercicio que no está en la lista (una máquina nueva del profe)
  const createExercise = async () => {
    const name = q.trim()
    if (!name) return
    const ex: Exercise = { id: uid(), name: name[0].toUpperCase() + name.slice(1), equipment: newEquip, muscle: newMuscle, kind: 'reps', tiktokQuery: `${name} técnica correcta` }
    await db.exercises.put(ex)
    addExercise(ex.id)
  }

  return (
    <div className="pb-40" style={{ paddingBottom: 'calc(10rem + env(safe-area-inset-bottom))' }}>
      <Header
        title={s.dayName}
        sub={`${fmtDuration(elapsed)} · ${done}/${planned} series${etaTxt}`}
        onBack={nav.pop}
        right={<Btn small variant="primary" onClick={() => setFinishOpen(true)}>Terminar</Btn>}
      />
      <div className="h-1 bg-white/[0.05]"><div className="h-full rounded-r-full bg-gradient-to-r from-lime-300 to-lime-500 shadow-[0_0_14px_rgb(163_230_53/0.7)] transition-[width] duration-500 ease-out" style={{ width: `${planned ? (done / planned) * 100 : 0}%` }} /></div>

      <div className="p-3 space-y-3">
        {s.deload && (
          <div className="rounded-xl bg-sky-950/60 border border-sky-800 p-3 text-sm">Semana ligera: 1 serie menos por ejercicio para recuperar.</div>
        )}
        <WarmUp
          sessionId={s.id}
          firstName={exMap.get(s.exercises[0]?.exerciseId)?.name}
          warmKg={(() => {
            const first = s.exercises[0]
            if (!first) return null
            const w = lastExerciseEntry(doneSessions, first.exerciseId, s.id)?.ex.sets.find((x) => x.done)?.weight
            return w ? Math.round((w * 0.5) / 2.5) * 2.5 : null
          })()}
        />
        {done > 0 && done >= planned && (
          <button type="button" onClick={() => setFinishOpen(true)} className="liquid-lime animate-ring-pulse w-full rounded-[24px] p-4 text-lg font-bold">
            ¡Hiciste todas las series! Toca para guardar la sesión
          </button>
        )}

        {s.exercises.length === 0 && (
          <div className="relative rim rounded-[28px] border border-lime-300/20 p-5 animate-rise" style={{ background: 'radial-gradient(120% 95% at 0% 0%, rgb(163 230 53 / 0.22), transparent 58%), linear-gradient(180deg, rgb(255 255 255 / 0.08), rgb(255 255 255 / 0.03))' }}>
            <div className="text-[21px] font-bold tracking-tight">Sesión con el profe</div>
            <p className="text-sm text-neutral-300 mt-1">Cada vez que el profe te mande a una máquina, tócala abajo. Si no está en la lista, escribe cómo se llama y créala. Al terminar puedes guardar la sesión como rutina para repetirla.</p>
            <Btn variant="primary" className="w-full mt-3" onClick={() => setAddOpen(true)}>+ Primer ejercicio</Btn>
          </div>
        )}
        {s.exercises.map((e, i) => {
          const ex = exMap.get(e.exerciseId)
          if (!ex) return null
          const prev = lastExerciseEntry(doneSessions, e.exerciseId, s.id)
          const sugg = prev ? progressionSuggestion(prev.ex, ex) : null
          const stagnant = isStagnant(exerciseHistory(doneSessions, e.exerciseId))
          return (
            <div key={e.key} ref={(el) => { cardRefs.current[e.key] = el }} className="scroll-mt-20">
              <ExerciseCard
                n={i + 1}
                se={e}
                ex={ex}
                prev={prev?.ex ?? null}
                prevDate={prev?.session.date}
                barKg={settings.barKg ?? 20}
                sugg={sugg}
                stagnant={stagnant}
                videos={(videos ?? []).filter((v) => v.exerciseId === e.exerciseId)}
                expanded={expandedKey === e.key}
                isCurrent={current?.key === e.key}
                onToggle={() => setOpenKey(expandedKey === e.key ? '__none__' : e.key)}
                onChange={(fn) => updateEx(e.key, fn)}
                onSetDone={(idx) => onSetDone(e, idx)}
                onMove={(d) => move(e.key, d)}
                onAddVideo={() => setVideoFor(e.exerciseId)}
                onRemove={() => { const cur = sRef.current ?? s; save({ ...cur, exercises: cur.exercises.filter((y) => y.key !== e.key) }) }}
              />
            </div>
          )
        })}

        <Btn className="w-full" onClick={() => setAddOpen(true)}>+ Agregar ejercicio a esta sesión</Btn>
        {s.exercises.some((e) => !e.skipped && e.sets.length > 2 && e.sets.some((x) => !x.done)) && (
          <Btn className="w-full" variant="ghost" onClick={() => {
            if (!confirm('Modo exprés: deja 2 series en los ejercicios que faltan (las ya hechas se quedan). ¿Seguir?')) return
            const cur = sRef.current ?? s
            save({
              ...cur,
              exercises: cur.exercises.map((e) => {
                if (e.skipped) return e
                const doneN = e.sets.filter((x) => x.done).length
                const keep = Math.max(doneN, Math.min(2, e.sets.length))
                const doneSets = e.sets.filter((x) => x.done)
                const pending = e.sets.filter((x) => !x.done).slice(0, keep - doneSets.length)
                return { ...e, sets: [...doneSets, ...pending] }
              }),
            })
          }}>⚡ Poco tiempo: modo exprés (2 series por ejercicio)</Btn>
        )}
        <Btn className="w-full" variant="primary" onClick={() => setFinishOpen(true)}>Terminar sesión</Btn>
      </div>

      {toast && (
        <div className="fixed inset-x-3 z-50 mx-auto max-w-md liquid-lime animate-toast-in rounded-full px-5 py-4 text-center text-[17px] font-bold" style={{ top: 'calc(env(safe-area-inset-top) + 70px)' }} onClick={() => setToast(null)}>{toast}</div>
      )}

      <Sheet open={addOpen} onClose={() => setAddOpen(false)} title="Agregar ejercicio">
        <div className="space-y-2">
          <input className={inputCls} placeholder="Buscar o escribir uno nuevo…" value={q} onChange={(e) => setQ(e.target.value)} />
          {q.trim().length >= 3 && (
            <div className="rounded-xl border border-neutral-700 p-3 space-y-2">
              <div className="text-sm">¿No está? Créalo: <b>{q.trim()}</b></div>
              <div className="grid grid-cols-2 gap-2">
                <select className={inputCls} value={newMuscle} onChange={(e) => setNewMuscle(e.target.value as Muscle)}>
                  {(Object.keys(MUSCLE_LABEL) as Muscle[]).map((m) => <option key={m} value={m}>{MUSCLE_LABEL[m]}</option>)}
                </select>
                <select className={inputCls} value={newEquip} onChange={(e) => setNewEquip(e.target.value as Equipment)}>
                  {(Object.keys(EQUIP_LABEL) as Equipment[]).map((m) => <option key={m} value={m}>{EQUIP_LABEL[m]}</option>)}
                </select>
              </div>
              <Btn variant="primary" className="w-full" onClick={createExercise}>+ Crear y agregar</Btn>
            </div>
          )}
          <p className="text-sm text-neutral-400 mb-1">¿Máquina ocupada? Arriba están los del mismo músculo que el ejercicio en curso.</p>
          {[...exercises].filter((x) => !q.trim() || norm(x.name).includes(norm(q.trim())) || norm(muscleLabel(x.muscle)).includes(norm(q.trim()))).sort((a, b) => {
            const m = exMap.get(current?.exerciseId ?? '')?.muscle
            return Number(b.muscle === m) - Number(a.muscle === m) || a.muscle.localeCompare(b.muscle) || a.name.localeCompare(b.name)
          }).map((x) => (
            <button key={x.id} type="button" onClick={() => addExercise(x.id)} className="w-full min-h-[48px] rounded-2xl bg-neutral-800 px-3 text-left active:bg-neutral-700">
              {x.name} <span className="text-sm text-neutral-500">· {muscleLabel(x.muscle)}</span>
            </button>
          ))}
        </div>
      </Sheet>

      <VideoSaveSheet exerciseId={videoFor} onClose={() => setVideoFor(null)} />

      <FinishSheet
        open={finishOpen}
        onClose={() => setFinishOpen(false)}
        session={s}
        showElbow={s.exercises.some((e) => ['biceps', 'triceps', 'antebrazo'].includes(exMap.get(e.exerciseId)?.muscle ?? ''))}
        onFinish={async (extra) => {
          await finishSession(s.id, extra)
          timer.stop()
          nav.replace({ name: 'sessionDetail', id: s.id })
        }}
        onDiscard={async () => {
          await discardSession(s.id)
          timer.stop()
          nav.pop()
        }}
      />
    </div>
  )
}

function WarmUp({ sessionId, firstName, warmKg }: { sessionId: string; firstName?: string; warmKg: number | null }) {
  const key = `jd-warmup-${sessionId}`
  const [st, setSt] = useState<boolean[]>(() => {
    try { return JSON.parse(localStorage.getItem(key) ?? '[]') } catch { return [] }
  })
  const items = ['Caminadora o elíptica suave 5–8 min', 'Círculos de hombros', `1–2 series ligeras de ${firstName ?? 'el primer ejercicio'}${warmKg ? ` (~${warmKg} kg × 10)` : ''}`]
  const allDone = items.every((_, i) => st[i])
  const [open, setOpen] = useState(!allDone)
  const toggle = (i: number) => {
    const n = [...st]
    n[i] = !n[i]
    setSt(n)
    localStorage.setItem(key, JSON.stringify(n))
    if (items.every((_, j) => n[j])) setOpen(false)
  }
  return (
    <div className="glass rim rounded-[26px]">
      <button type="button" className="w-full min-h-[52px] px-4 flex items-center justify-between no-press" onClick={() => setOpen(!open)}>
        <span className="font-semibold flex items-center gap-2">
          <Flame size={18} className={allDone ? 'text-emerald-300' : 'text-orange-300'} />
          {allDone ? 'Calentamiento hecho' : 'Calentamiento · 5–8 min'}
        </span>
        <ChevronDown size={20} className={`text-white/40 transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="px-3 pb-3 space-y-2 animate-rise">
          {items.map((t, i) => <Check key={i} label={t} checked={!!st[i]} onChange={() => toggle(i)} />)}
        </div>
      )}
    </div>
  )
}

function ExerciseCard(props: {
  n: number
  se: SessionExercise
  ex: Exercise
  prev: SessionExercise | null
  prevDate?: string
  barKg: number
  sugg: Progression | null
  stagnant: boolean
  videos: Video[]
  expanded: boolean
  isCurrent: boolean
  onToggle: () => void
  onChange: (fn: (e: SessionExercise) => SessionExercise) => void
  onSetDone: (idx: number) => void
  onMove: (d: -1 | 1) => void
  onAddVideo: () => void
  onRemove: () => void
}) {
  const { n, se, ex, prev, sugg, stagnant, videos, expanded, isCurrent, barKg } = props
  const [showTips, setShowTips] = useState(false)
  const [plates, setPlates] = useState(false)
  const [setupOpen, setSetupOpen] = useState(false)
  const [setupText, setSetupText] = useState(ex.setup ?? '')
  const [noteOpen, setNoteOpen] = useState(false)
  const doneCount = se.sets.filter((x) => x.done).length
  const complete = doneCount === se.sets.length && se.sets.length > 0
  const unit = ex.kind === 'time' ? 's' : 'reps'
  const range = se.repMin === se.repMax ? `${se.repMin} ${unit}` : `${se.repMin}–${se.repMax} ${unit}`

  const setField = (i: number, field: 'weight' | 'reps', num: number | null) => {
    props.onChange((e) => ({ ...e, sets: e.sets.map((x, j) => (j === i ? { ...x, [field]: num } : x)) }))
  }

  // valor sugerido para cada serie: la serie anterior de hoy, o la sugerencia, o lo de la vez pasada
  const placeholderFor = (i: number): { w: number | null; r: number | null } => {
    const prevToday = [...se.sets.slice(0, i)].reverse().find((y) => y.weight != null) ?? null
    const prevDone = prev?.sets.filter((y) => y.done) ?? []
    const prevSet = prevDone[i] ?? prevDone[prevDone.length - 1]
    const w = prevToday?.weight ?? sugg?.nextWeight ?? prevSet?.weight ?? null
    const r = sugg?.nextWeight != null ? null : prevSet?.reps ?? null
    return { w, r }
  }

  const tapDone = (i: number) => {
    const x = se.sets[i]
    if (!x.done) {
      const ph = placeholderFor(i)
      const w = x.weight ?? ph.w ?? 0
      const r = x.reps ?? ph.r
      if (r == null) {
        const el = document.getElementById(`reps-${se.key}-${i}`)
        el?.focus()
        return
      }
      props.onChange((e) => ({ ...e, sets: e.sets.map((y, j) => (j === i ? { ...y, weight: w, reps: r } : y)) }))
    }
    props.onSetDone(i)
  }

  if (se.skipped) {
    return (
      <div className="rounded-2xl border border-dashed border-neutral-700 p-3 flex items-center justify-between">
        <span className="text-neutral-500 line-through">{n}. {ex.name}</span>
        <Btn small onClick={() => props.onChange((e) => ({ ...e, skipped: false }))}>Retomar</Btn>
      </div>
    )
  }

  return (
    <div className={`glass rim rounded-[26px] transition-[box-shadow,border-color] duration-300 ${isCurrent ? '!border-lime-300/40 shadow-[0_0_0_1px_rgb(163_230_53/0.16),0_24px_54px_-26px_rgb(163_230_53/0.5)]' : complete ? '!border-emerald-300/25 !bg-emerald-400/[0.07]' : ''}`}>
      <button type="button" className="w-full text-left p-4 pb-2" onClick={props.onToggle}>
        <div className="flex items-start gap-2">
          <div className="flex-1 min-w-0">
            <div className="text-lg font-bold leading-tight flex items-start gap-2.5">
              <span className={`mt-0.5 h-6 min-w-6 px-1 rounded-full text-[13px] num flex items-center justify-center ${complete ? 'liquid-green' : isCurrent ? 'bg-lime-300/20 text-lime-200' : 'bg-white/[0.08] text-white/60'}`}>{complete ? '✓' : n}</span>
              <span className="min-w-0">{ex.name}</span>
            </div>
            <div className="text-sm text-neutral-400 mt-0.5">
              {se.sets.length} series × {range}{ex.perSide ? ' · por brazo' : ''} · al fallo
            </div>
          </div>
          <div className={`text-sm num pt-1 ${complete ? 'text-emerald-300' : 'text-white/50'}`}>{doneCount}/{se.sets.length}</div>
        </div>
        {!expanded && prev && (
          <div className="text-xs text-neutral-500 mt-1">Antes: {summarize(prev.sets, ex)}</div>
        )}
        {!expanded && sugg && !complete && <div className="text-xs text-lime-400 mt-1">⬆️ {sugg.text}</div>}
      </button>

      {expanded && (
        <div className="px-4 pb-4 animate-rise">
          {se.tip && <p className="text-sm text-neutral-300 mb-2">💡 {se.tip}</p>}
          {setupOpen ? (
            <div className="flex gap-2 mb-2">
              <input className={`${inputCls} text-base`} autoFocus placeholder="Ej. asiento 4, polea en 7" value={setupText} onChange={(ev) => setSetupText(ev.target.value)} />
              <Btn small variant="primary" onClick={() => { void db.exercises.update(ex.id, { setup: setupText.trim() || undefined }); setSetupOpen(false) }}>OK</Btn>
            </div>
          ) : (
            <button type="button" className="text-sm text-sky-300 mb-2 min-h-[32px] text-left" onClick={() => setSetupOpen(true)}>
              📌 {ex.setup ? `Ajuste: ${ex.setup}` : 'Anotar ajuste de máquina'}
            </button>
          )}
          {ex.barbellSafety && (
            <p className="text-sm text-amber-300 mb-2">⚠️ No vayas al fallo sin alguien que te asista o sin barras de seguridad.</p>
          )}
          {sugg && <div className="rounded-xl bg-lime-400/10 border border-lime-600 text-lime-300 text-sm p-2 mb-2">⬆️ {sugg.text}</div>}
          {stagnant && (
            <div className="rounded-xl bg-amber-950/50 border border-amber-700 text-amber-200 text-sm p-2 mb-2">
              <button type="button" className="text-left w-full" onClick={() => setShowTips(!showTips)}>
                ⏸️ 3 sesiones sin mejorar peso ni repeticiones. {showTips ? '▲' : 'Ver qué hacer ▼'}
              </button>
              {showTips && <ul className="list-disc pl-5 mt-1 space-y-0.5">{STAGNATION_TIPS.map((t) => <li key={t}>{t}</li>)}</ul>}
            </div>
          )}

          {videos.length > 0 && <div className="mb-2"><VideoList videos={videos} compact /></div>}

          <div className="grid grid-cols-3 gap-2 mb-3">
            <a href={tiktokUrl(ex.tiktokQuery)} target="_blank" rel="noreferrer" className="min-h-[44px] rounded-full bg-white/[0.07] border border-white/[0.07] flex items-center justify-center gap-1.5 text-[15px] active:bg-white/[0.14]"><Play size={14} fill="currentColor" /> TikTok</a>
            <a href={youtubeUrl(ex.youtubeQuery || ex.tiktokQuery)} target="_blank" rel="noreferrer" className="min-h-[44px] rounded-full bg-white/[0.07] border border-white/[0.07] flex items-center justify-center gap-1.5 text-[15px] active:bg-white/[0.14]"><Play size={14} fill="currentColor" /> YouTube</a>
            <button type="button" onClick={props.onAddVideo} className="min-h-[44px] rounded-full bg-white/[0.07] border border-white/[0.07] flex items-center justify-center gap-1 text-[15px] active:bg-white/[0.14]"><Plus size={15} /> Video</button>
          </div>

          <div className="grid grid-cols-[2rem_1fr_1fr_3.5rem] gap-2 items-center text-xs text-neutral-500 mb-1 px-1">
            <span>#</span><span>{ex.equipment === 'mancuerna' ? 'kg c/u' : 'Peso (kg)'}</span><span>{ex.kind === 'time' ? 'Segundos' : 'Reps'}</span><span />
          </div>
          <div className="space-y-2">
            {se.sets.map((x, i) => {
              const ph = placeholderFor(i)
              const p = prev?.sets.filter((y) => y.done)[i]
              return (
                <div key={i}>
                  <div className={`grid grid-cols-[2rem_1fr_1fr_3.5rem] gap-2 items-center ${x.done ? 'opacity-70' : ''}`}>
                    <span className="text-center font-bold text-neutral-400">{i + 1}</span>
                    <NumInput
                      className={`${inputCls} text-center tabular-nums`}
                      placeholder={ph.w != null ? String(ph.w) : 'kg'}
                      value={x.weight}
                      onValue={(v) => setField(i, 'weight', v)}
                    />
                    <NumInput
                      id={`reps-${se.key}-${i}`}
                      integer
                      className={`${inputCls} text-center tabular-nums`}
                      placeholder={ph.r != null ? String(ph.r) : `${se.repMin}–${se.repMax}`}
                      value={x.reps}
                      onValue={(v) => setField(i, 'reps', v == null ? null : Math.round(v))}
                    />
                    <button
                      type="button"
                      onClick={() => tapDone(i)}
                      data-done={x.done}
                      className={`set-check h-12 rounded-full flex items-center justify-center ${x.done ? 'liquid-green' : 'bg-white/[0.08] border border-white/[0.1] text-white/35 active:bg-white/[0.16]'}`}
                      aria-label={x.done ? 'Desmarcar serie' : 'Marcar serie hecha'}
                    >
                      <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
                        {!x.done && <path d="M5 12.5l4.5 4.5L19 7.5" />}
                        <path className="draw" d="M5 12.5l4.5 4.5L19 7.5" />
                      </svg>
                    </button>
                  </div>
                  {p && (
                    <div className="text-xs text-neutral-500 pl-10 mt-0.5">
                      Antes: {fmtKg(p.weight ?? 0)} × {p.reps}{ex.kind === 'time' ? ' s' : ''}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
          {!prev && <p className="text-xs text-neutral-500 mt-2">Primera vez: anota el peso con el que llegas al fallo en el rango.</p>}
          {plates && ex.equipment === 'barra' && (() => {
            const w = [...se.sets].reverse().find((x) => x.weight != null)?.weight ?? placeholderFor(0).w
            if (w == null) return <p className="text-sm text-neutral-400 mt-2">Anota un peso para ver los discos.</p>
            const ps = platesPerSide(w, barKg)
            return (
              <p className="text-sm mt-2 rounded-2xl bg-neutral-800 p-2">
                🧮 {fmtKg(w)} con barra de {barKg} kg: {ps == null ? 'no sale exacto con discos estándar' : ps.length === 0 ? 'solo la barra' : <>por lado <b>{ps.join(' + ')}</b></>}
              </p>
            )
          })()}

          <div className="flex flex-wrap gap-2 mt-3">
            <Btn small onClick={() => props.onChange((e) => ({ ...e, sets: [...e.sets, { weight: e.sets.at(-1)?.weight ?? null, reps: null, done: false } as SetEntry] }))}>+ Serie</Btn>
            <Btn small disabled={se.sets.length <= 1} onClick={() => props.onChange((e) => ({ ...e, sets: e.sets.slice(0, -1) }))}>− Serie</Btn>
            <Btn small onClick={() => props.onMove(-1)}>↑</Btn>
            <Btn small onClick={() => props.onMove(1)}>↓</Btn>
            <Btn small onClick={() => setNoteOpen(!noteOpen)}>📝</Btn>
            {ex.equipment === 'barra' && <Btn small onClick={() => setPlates(!plates)}>🧮</Btn>}
            <Btn small onClick={() => props.onChange((e) => ({ ...e, skipped: true }))}>Saltar</Btn>
            {doneCount === 0 && <Btn small variant="ghost" onClick={props.onRemove}>Quitar</Btn>}
          </div>
          {(noteOpen || se.note) && (
            <textarea
              className={`${inputCls} mt-2 min-h-[64px] py-2 text-base`}
              placeholder="Nota (ej. máquina 3, asiento en 4)"
              value={se.note ?? ''}
              onChange={(ev) => props.onChange((e) => ({ ...e, note: ev.target.value }))}
            />
          )}
          {prev?.note && <p className="text-xs text-neutral-500 mt-1">Nota anterior: {prev.note}</p>}
        </div>
      )}
    </div>
  )
}

export function summarize(sets: SetEntry[], ex?: Exercise): string {
  const ds = sets.filter((x) => x.done)
  if (ds.length === 0) return '—'
  const ws = new Set(ds.map((x) => x.weight ?? 0))
  const unit = ex?.kind === 'time' ? ' s' : ''
  if (ws.size === 1) return `${fmtKg(ds[0].weight ?? 0)} × ${ds.map((x) => x.reps).join(', ')}${unit}`
  return ds.map((x) => `${x.weight ?? 0}×${x.reps}`).join(', ')
}

function FinishSheet({ open, onClose, session, onFinish, onDiscard, showElbow }: {
  open: boolean
  onClose: () => void
  session: Session
  showElbow: boolean
  onFinish: (extra: Pick<Session, 'energy' | 'elbowPain' | 'notes'>) => void
  onDiscard: () => void
}) {
  const [energy, setEnergy] = useState<number | undefined>(session.energy)
  const [elbow, setElbow] = useState<number | undefined>(session.elbowPain)
  const [notes, setNotes] = useState(session.notes ?? '')
  const done = sessionDoneSets(session)
  const planned = sessionPlannedSets(session)
  return (
    <Sheet open={open} onClose={onClose} title="Terminar sesión">
      <p className="mb-3 text-neutral-300">Hiciste <b>{done}</b> de {planned} series.</p>
      <div className="mb-4">
        <div className="text-sm text-neutral-400 mb-1">¿Cómo te sentiste?</div>
        <div className="grid grid-cols-5 gap-2">
          {['😫', '😕', '😐', '🙂', '💪'].map((e, i) => (
            <button key={i} type="button" onClick={() => setEnergy(i + 1)} className={`h-12 rounded-xl text-2xl ${energy === i + 1 ? 'bg-lime-400' : 'bg-neutral-800'}`}>{e}</button>
          ))}
        </div>
      </div>
      {showElbow && (
        <div className="mb-4">
          <div className="text-sm text-neutral-400 mb-1">Molestia del codo derecho (0 = nada, 10 = mucha)</div>
          <div className="grid grid-cols-6 gap-1.5">
            {Array.from({ length: 11 }, (_, i) => (
              <button key={i} type="button" onClick={() => setElbow(i)} className={`h-11 rounded-lg text-base ${elbow === i ? (i >= 5 ? 'bg-red-500 text-black' : 'bg-lime-400 text-black') : 'bg-neutral-800'}`}>{i}</button>
            ))}
          </div>
        </div>
      )}
      <textarea className={`${inputCls} min-h-[72px] py-2 mb-3`} placeholder="Notas de la sesión (opcional)" value={notes} onChange={(e) => setNotes(e.target.value)} />
      <Btn variant="primary" className="w-full mb-2" disabled={done === 0} onClick={() => onFinish({ energy, elbowPain: elbow, notes: notes || undefined })}>Guardar y terminar</Btn>
      {done === 0 && <p className="text-sm text-neutral-400 mb-2">Marca al menos una serie para guardar.</p>}
      <Btn variant="danger" className="w-full" onClick={() => { if (confirmDiscard()) onDiscard() }}>Descartar sesión</Btn>
    </Sheet>
  )
}

function confirmDiscard() {
  // confirm() nativo funciona bien en Safari y es lo más simple aquí
  return window.confirm('¿Descartar esta sesión? Se borra lo anotado.')
}
