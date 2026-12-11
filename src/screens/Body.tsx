// Cuerpo: peso semanal, cintura cada 2 semanas, gráficos y fotos de progreso (solo en el teléfono).
import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { db, uid } from '../db/db'
import type { BodyEntry, Photo } from '../db/types'
import { Alert, Btn, Card, Empty, Field, Header, Section, Segmented, Stat, inputCls } from '../components/ui'
import { useNav } from '../lib/nav'
import { movingAverage, fmtKg } from '../lib/calc'
import { recompVerdict, weightPace, waistStalled } from '../lib/rules'
import { cap, daysBetween, prettyDate, shortDate, ymd } from '../lib/dates'

export default function BodyScreen() {
  const nav = useNav()
  const body = useLiveQuery(() => db.body.toArray(), [])
  const sessions = useLiveQuery(() => db.sessions.where('status').equals('done').toArray(), [])
  const [tab, setTab] = useState<'registro' | 'graficos' | 'fotos'>('registro')
  if (!body || !sessions) return null
  const v = recompVerdict(body, sessions, ymd())
  return (
    <div className="pb-24">
      <Header title="Cuerpo" onBack={nav.pop} />
      <div className="p-3">
        <div className={`mb-3 rounded-2xl border p-3 ${v.status === 'bien' ? 'border-emerald-600 bg-emerald-950/40' : v.status === 'faltan-datos' ? 'border-neutral-700 bg-neutral-900' : 'border-amber-600 bg-amber-950/30'}`}>
          <div className="text-xs uppercase text-neutral-400">¿Vas bien? Cintura vs. fuerza</div>
          <div className="font-bold">{v.title}</div>
          <div className="text-sm text-neutral-300">{v.text}</div>
        </div>
        <Segmented value={tab} onChange={setTab} options={[{ value: 'registro', label: 'Registro' }, { value: 'graficos', label: 'Gráficos' }, { value: 'fotos', label: 'Fotos' }]} />
        {tab === 'registro' && <BodyForm body={body} />}
        {tab === 'graficos' && <BodyCharts body={body} />}
        {tab === 'fotos' && <Photos />}
      </div>
    </div>
  )
}

function BodyForm({ body }: { body: BodyEntry[] }) {
  const [date, setDate] = useState(ymd())
  const [weight, setWeight] = useState('')
  const [waist, setWaist] = useState('')
  const [note, setNote] = useState('')
  const sorted = [...body].sort((a, b) => b.date.localeCompare(a.date))
  const lastW = sorted.find((b) => b.weight != null)
  const lastC = sorted.find((b) => b.waist != null)
  const today = ymd()
  const pace = weightPace(body)
  const save = async () => {
    const w = weight ? Number(weight.replace(',', '.')) : undefined
    const c = waist ? Number(waist.replace(',', '.')) : undefined
    if (w == null && c == null) return
    // si ya hay registro ese día, se completa
    const same = body.find((b) => b.date === date)
    if (same) await db.body.put({ ...same, weight: w ?? same.weight, waist: c ?? same.waist, note: note || same.note })
    else await db.body.put({ id: uid(), date, weight: w, waist: c, note: note || undefined })
    setWeight(''); setWaist(''); setNote('')
  }
  return (
    <div className="mt-3">
      <div className="grid grid-cols-2 gap-2">
        <Stat label="Último peso" value={lastW ? fmtKg(lastW.weight) : '–'} sub={lastW ? `hace ${daysBetween(lastW.date, today)} día(s)` : 'pésate en ayunas'} />
        <Stat label="Última cintura" value={lastC ? `${lastC.waist} cm` : '–'} sub={lastC ? `hace ${daysBetween(lastC.date, today)} día(s)` : 'a la altura del ombligo'} />
      </div>
      {pace && (
        <div className="mt-2">
          <Alert tone={pace.tooFast ? 'warn' : pace.gaining ? 'info' : 'good'} title={`Ritmo: ${pace.changePerWeek > 0 ? '+' : ''}${pace.changePerWeek} kg por semana`}>
            {pace.tooFast ? 'Más rápido que 0.4 kg/semana: riesgo de perder músculo. Come un poco más (1 mano de carbohidrato).' : pace.gaining ? 'Estás subiendo. Mira la cintura: si también sube, recorta un poco.' : 'Buen ritmo para recomposición (0.25–0.4 kg/semana como máximo).'}
          </Alert>
        </div>
      )}
      {waistStalled(body) && <div className="mt-2"><Alert tone="warn" title="Cintura sin bajar en 3 semanas">Quita 1 mano de carbohidrato en una comida más.</Alert></div>}
      <Card className="mt-3">
        <Field label="Fecha"><input type="date" className={inputCls} value={date} max={today} onChange={(e) => setDate(e.target.value)} /></Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Peso (kg)" hint="1 vez por semana, en ayunas"><input className={inputCls} inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} placeholder={lastW?.weight ? String(lastW.weight) : '74'} /></Field>
          <Field label="Cintura (cm)" hint="Cada 2 semanas, en el ombligo"><input className={inputCls} inputMode="decimal" value={waist} onChange={(e) => setWaist(e.target.value)} placeholder={lastC?.waist ? String(lastC.waist) : '85'} /></Field>
        </div>
        <Field label="Nota (opcional)"><input className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        <Btn variant="primary" className="w-full" disabled={!weight && !waist} onClick={save}>Guardar</Btn>
      </Card>
      <Section title="Historial">
        {sorted.length === 0 ? <Empty>Sin registros.</Empty> : (
          <div className="space-y-2">
            {sorted.map((b) => (
              <div key={b.id} className="flex items-center gap-2 rounded-xl bg-neutral-900 border border-neutral-800 p-3">
                <div className="flex-1">
                  <div className="font-semibold">{cap(prettyDate(b.date))}</div>
                  <div className="text-sm text-neutral-400">{b.weight != null ? fmtKg(b.weight) : ''}{b.weight != null && b.waist != null ? ' · ' : ''}{b.waist != null ? `${b.waist} cm` : ''}{b.note ? ` · ${b.note}` : ''}</div>
                </div>
                <button type="button" className="h-10 w-10 rounded-lg bg-neutral-800 text-neutral-400" onClick={() => { if (confirm('¿Borrar este registro?')) void db.body.delete(b.id) }}>🗑</button>
              </div>
            ))}
          </div>
        )}
      </Section>
    </div>
  )
}

function BodyCharts({ body }: { body: BodyEntry[] }) {
  const weights = movingAverage(body.filter((b) => b.weight != null).map((b) => ({ date: b.date, value: b.weight as number })))
    .map((p) => ({ fecha: shortDate(p.date), peso: p.value, media: p.avg }))
  const waists = body.filter((b) => b.waist != null).sort((a, b) => a.date.localeCompare(b.date)).map((b) => ({ fecha: shortDate(b.date), cintura: b.waist }))
  const tip = { contentStyle: { background: 'rgba(22,25,31,0.85)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 14, backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)', boxShadow: '0 12px 30px -10px rgba(0,0,0,0.7)' } }
  return (
    <div className="mt-3">
      <Section title="Peso y media móvil de 7 días">
        {weights.length < 2 ? <Empty>Necesitas al menos 2 pesajes.</Empty> : (
          <Card className="h-64 p-2">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={weights}><CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} /><XAxis dataKey="fecha" stroke="rgba(255,255,255,0.4)" tickLine={false} axisLine={false} fontSize={12} /><YAxis stroke="rgba(255,255,255,0.4)" tickLine={false} axisLine={false} fontSize={12} width={36} domain={['dataMin - 1', 'dataMax + 1']} /><Tooltip {...tip} /><Legend /><Line isAnimationActive={false} dataKey="peso" stroke="rgba(255,255,255,0.45)" dot /><Line isAnimationActive={false} dataKey="media" name="media 7 d" stroke="#a3e635" strokeWidth={3} dot={false} /></LineChart>
            </ResponsiveContainer>
          </Card>
        )}
      </Section>
      <Section title="Cintura (lo que manda)">
        {waists.length < 2 ? <Empty>Necesitas al menos 2 medidas de cintura.</Empty> : (
          <Card className="h-56 p-2">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={waists}><CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} /><XAxis dataKey="fecha" stroke="rgba(255,255,255,0.4)" tickLine={false} axisLine={false} fontSize={12} /><YAxis stroke="rgba(255,255,255,0.4)" tickLine={false} axisLine={false} fontSize={12} width={36} domain={['dataMin - 1', 'dataMax + 1']} /><Tooltip {...tip} /><Line isAnimationActive={false} dataKey="cintura" stroke="#38bdf8" strokeWidth={3} dot /></LineChart>
            </ResponsiveContainer>
          </Card>
        )}
      </Section>
    </div>
  )
}

/** Reduce la foto a 1080 px en JPEG para no llenar el teléfono. */
async function compress(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image()
      i.onload = () => res(i)
      i.onerror = rej
      i.src = url
    })
    const scale = Math.min(1, 1080 / Math.max(img.width, img.height))
    const c = document.createElement('canvas')
    c.width = Math.round(img.width * scale)
    c.height = Math.round(img.height * scale)
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
    return await new Promise<Blob>((res) => c.toBlob((b) => res(b ?? file), 'image/jpeg', 0.82))
  } finally {
    URL.revokeObjectURL(url)
  }
}

function PhotoImg({ blob, className }: { blob: Blob; className?: string }) {
  const url = useMemo(() => URL.createObjectURL(blob), [blob])
  useEffect(() => () => URL.revokeObjectURL(url), [url])
  return <img src={url} className={className} alt="" />
}

function Photos() {
  const photos = useLiveQuery(() => db.photos.orderBy('date').toArray(), [])
  const [pose, setPose] = useState<Photo['pose']>('frente')
  const [busy, setBusy] = useState(false)
  const [compare, setCompare] = useState(false)
  if (!photos) return null
  const add = async (files: FileList | null) => {
    if (!files?.length) return
    setBusy(true)
    try {
      for (const f of Array.from(files)) {
        const blob = await compress(f)
        await db.photos.put({ id: uid(), date: ymd(), pose, blob, createdAt: Date.now() })
      }
    } finally { setBusy(false) }
  }
  const ofPose = photos.filter((p) => p.pose === pose)
  const dates = [...new Set(photos.map((p) => p.date))].sort().reverse()
  const last = photos.length ? photos[photos.length - 1].date : null
  return (
    <div className="mt-3">
      <p className="text-sm text-neutral-400">Cada 4 semanas: frente, lado y espalda, con la misma luz. Se guardan solo en este teléfono{last ? ` · últimas: hace ${daysBetween(last, ymd())} día(s)` : ''}.</p>
      <div className="mt-2"><Segmented value={pose} onChange={setPose} options={[{ value: 'frente', label: 'Frente' }, { value: 'lado', label: 'Lado' }, { value: 'espalda', label: 'Espalda' }]} /></div>
      <label className="mt-3 flex min-h-[52px] items-center justify-center rounded-xl bg-lime-400 text-black font-bold text-lg active:bg-lime-300">
        {busy ? 'Guardando…' : `📷 Agregar foto de ${pose}`}
        <input type="file" accept="image/*" className="hidden" onChange={(e) => { void add(e.target.files); e.target.value = '' }} />
      </label>
      {ofPose.length >= 2 && <Btn className="w-full mt-2" onClick={() => setCompare(!compare)}>{compare ? 'Ver todas' : `Comparar primera vs. última (${pose})`}</Btn>}
      {compare && ofPose.length >= 2 ? (
        <div className="grid grid-cols-2 gap-2 mt-3">
          {[ofPose[0], ofPose[ofPose.length - 1]].map((p) => (
            <div key={p.id}><PhotoImg blob={p.blob} className="w-full rounded-xl" /><div className="text-center text-sm text-neutral-400 mt-1">{shortDate(p.date)}</div></div>
          ))}
        </div>
      ) : (
        dates.length === 0 ? <div className="mt-3"><Empty>Sin fotos todavía.</Empty></div> : dates.map((d) => (
          <Section key={d} title={cap(prettyDate(d))}>
            <div className="grid grid-cols-3 gap-2">
              {photos.filter((p) => p.date === d).map((p) => (
                <div key={p.id} className="relative">
                  <PhotoImg blob={p.blob} className="w-full aspect-[3/4] object-cover rounded-xl" />
                  <div className="absolute bottom-1 left-1 rounded bg-black/70 px-1 text-xs">{p.pose}</div>
                  <button type="button" className="absolute top-1 right-1 h-8 w-8 rounded-lg bg-black/70 text-sm" onClick={() => { if (confirm('¿Borrar esta foto?')) void db.photos.delete(p.id) }}>🗑</button>
                </div>
              ))}
            </div>
          </Section>
        ))
      )}
    </div>
  )
}
