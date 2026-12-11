// Videos guardados: links de TikTok/YouTube que te sirvieron, con una nota.
import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, uid } from '../db/db'
import type { Video } from '../db/types'
import { Btn, Empty, Field, Header, Sheet, inputCls } from '../components/ui'
import { useNav } from '../lib/nav'
import { isUrl, videoSource } from '../lib/links'

export function VideoList({ videos, compact }: { videos: Video[]; compact?: boolean }) {
  return (
    <div className="space-y-2">
      {[...videos].sort((a, b) => b.createdAt - a.createdAt).map((v) => (
        <div key={v.id} className="flex items-center gap-2 rounded-2xl bg-neutral-800/70 p-2">
          <a href={v.url} target="_blank" rel="noreferrer" className="flex-1 min-w-0 min-h-[40px] flex flex-col justify-center active:opacity-70">
            <span className="text-sm font-semibold text-lime-300">⭐ {videoSource(v.url) === 'tiktok' ? 'TikTok' : videoSource(v.url) === 'youtube' ? 'YouTube' : 'Video'} guardado</span>
            {v.note && <span className="text-sm text-neutral-300 truncate">{v.note}</span>}
          </a>
          {!compact && (
            <button type="button" className="h-10 w-10 rounded-lg bg-neutral-700 text-neutral-300" onClick={() => { if (confirm('¿Borrar este video?')) void db.videos.delete(v.id) }}>🗑</button>
          )}
        </div>
      ))}
    </div>
  )
}

export function VideoSaveSheet({ exerciseId, onClose }: { exerciseId: string | null; onClose: () => void }) {
  const ex = useLiveQuery(() => (exerciseId ? db.exercises.get(exerciseId) : undefined), [exerciseId])
  const [url, setUrl] = useState('')
  const [note, setNote] = useState('')
  const valid = isUrl(url)
  const paste = async () => {
    try {
      const t = await navigator.clipboard.readText()
      if (t) setUrl(t.trim())
    } catch { /* sin permiso: que lo pegue a mano */ }
  }
  const save = async () => {
    if (!exerciseId || !valid) return
    await db.videos.put({ id: uid(), exerciseId, url: url.trim(), note: note.trim(), createdAt: Date.now() })
    setUrl('')
    setNote('')
    onClose()
  }
  return (
    <Sheet open={!!exerciseId} onClose={onClose} title={`Guardar video${ex ? ` · ${ex.name}` : ''}`}>
      <Field label="Link (TikTok o YouTube)" hint="En TikTok: Compartir → Copiar enlace, y pégalo aquí.">
        <div className="flex gap-2">
          <input className={inputCls} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" inputMode="url" />
          <Btn small onClick={paste}>Pegar</Btn>
        </div>
      </Field>
      <Field label="Nota corta">
        <input className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ej. buena explicación de los codos" maxLength={120} />
      </Field>
      {url && !valid && <p className="text-sm text-amber-300 mb-2">Eso no parece un link (debe empezar con https://).</p>}
      <Btn variant="primary" className="w-full" disabled={!valid} onClick={save}>Guardar</Btn>
    </Sheet>
  )
}

export default function VideosScreen() {
  const nav = useNav()
  const videos = useLiveQuery(() => db.videos.toArray(), [])
  const exercises = useLiveQuery(() => db.exercises.toArray(), [])
  const [addFor, setAddFor] = useState<string | null>(null)
  const [pick, setPick] = useState(false)
  if (!videos || !exercises) return null
  const groups = exercises
    .map((e) => ({ ex: e, vids: videos.filter((v) => v.exerciseId === e.id) }))
    .filter((g) => g.vids.length > 0)
    .sort((a, b) => a.ex.name.localeCompare(b.ex.name))
  return (
    <div className="pb-24">
      <Header title="Videos guardados" onBack={nav.pop} right={<Btn small variant="primary" onClick={() => setPick(true)}>+ Video</Btn>} />
      <div className="p-3 space-y-4">
        {groups.length === 0 && (
          <Empty>
            Aún no guardas videos. En cada ejercicio de la sesión toca <b>+ Video</b> y pega el link que te sirvió. Saldrá primero en la tarjeta.
          </Empty>
        )}
        {groups.map((g) => (
          <div key={g.ex.id}>
            <div className="flex items-center justify-between mb-1 px-1">
              <h3 className="font-bold">{g.ex.name}</h3>
              <button type="button" className="text-sm text-lime-400 min-h-[40px] px-2" onClick={() => setAddFor(g.ex.id)}>+ otro</button>
            </div>
            <VideoList videos={g.vids} />
          </div>
        ))}
      </div>
      <Sheet open={pick} onClose={() => setPick(false)} title="¿De qué ejercicio?">
        <div className="space-y-2">
          {[...exercises].sort((a, b) => a.name.localeCompare(b.name)).map((x) => (
            <button key={x.id} type="button" onClick={() => { setPick(false); setAddFor(x.id) }} className="w-full min-h-[48px] rounded-2xl bg-neutral-800 px-3 text-left">{x.name}</button>
          ))}
        </div>
      </Sheet>
      <VideoSaveSheet exerciseId={addFor} onClose={() => setAddFor(null)} />
    </div>
  )
}
