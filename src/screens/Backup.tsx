import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import { Alert, Btn, Card, Check, Header, Section } from '../components/ui'
import { useNav } from '../lib/nav'
import { useSettings } from '../lib/hooks'
import { buildBackup, restoreBackup, shareOrDownload, validateBackup } from '../lib/backup'

export default function BackupScreen() {
  const nav = useNav()
  const settings = useSettings()
  const [photos, setPhotos] = useState(false)
  const [msg, setMsg] = useState<{ tone: 'good' | 'bad'; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const counts = useLiveQuery(async () => ({
    sessions: await db.sessions.count(), runs: await db.runs.count(), meals: await db.meals.count(), photos: await db.photos.count(),
  }), [])

  const doExport = async () => {
    setBusy(true); setMsg(null)
    try {
      const b = await buildBackup(photos)
      const how = await shareOrDownload(b)
      setMsg({ tone: 'good', text: how === 'shared' ? 'Listo. Guárdalo en Archivos o mándatelo por WhatsApp/correo.' : 'Archivo descargado.' })
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setMsg({ tone: 'bad', text: `No se pudo exportar: ${(e as Error).message}` })
    } finally { setBusy(false) }
  }

  const doImport = async (f: File | undefined) => {
    if (!f) return
    setMsg(null)
    try {
      const obj = JSON.parse(await f.text())
      if (!validateBackup(obj)) throw new Error('El archivo no es un respaldo de JD Workout.')
      const when = new Date(obj.exportedAt).toLocaleString('es-PE')
      if (!confirm(`¿Reemplazar TODOS tus datos actuales por el respaldo del ${when}?`)) return
      setBusy(true)
      const c = await restoreBackup(obj)
      setMsg({ tone: 'good', text: `Respaldo cargado: ${c.sessions} sesiones, ${c.runs} carreras, ${c.meals} comidas${c.photos != null ? `, ${c.photos} fotos` : ''}.` })
    } catch (e) {
      setMsg({ tone: 'bad', text: (e as Error).message })
    } finally { setBusy(false) }
  }

  return (
    <div className="pb-24">
      <Header title="Respaldo" onBack={nav.pop} />
      <div className="p-3">
        <p className="text-neutral-300">Tus datos viven solo en este teléfono. Si borras Safari o cambias de iPhone, se pierden: exporta un respaldo cada 2 semanas.</p>
        {settings?.lastExport ? (
          <p className="text-sm text-neutral-400 mt-2">Último respaldo: {new Date(settings.lastExport).toLocaleDateString('es-PE')}</p>
        ) : <p className="text-sm text-amber-300 mt-2">Nunca hiciste un respaldo.</p>}
        {counts && <p className="text-sm text-neutral-500 mt-1">{counts.sessions} sesiones · {counts.runs} carreras · {counts.meals} comidas · {counts.photos} fotos</p>}
        {msg && <div className="mt-3"><Alert tone={msg.tone} title={msg.text} /></div>}

        <Section title="Exportar">
          <Card>
            <Check label="Incluir fotos de progreso" sub="El archivo pesa más" checked={photos} onChange={setPhotos} />
            <Btn variant="primary" className="w-full mt-3" disabled={busy} onClick={doExport}>{busy ? 'Preparando…' : '⬇️ Exportar respaldo (JSON)'}</Btn>
          </Card>
        </Section>
        <Section title="Importar">
          <Card>
            <p className="text-sm text-neutral-400 mb-3">Reemplaza todo lo que hay en la app por lo del archivo. Si el respaldo no trae fotos, las fotos actuales se quedan.</p>
            <label className="flex min-h-[52px] items-center justify-center rounded-2xl bg-neutral-800 text-lg active:bg-neutral-700">
              ⬆️ Elegir archivo de respaldo
              <input type="file" accept="application/json,.json" className="hidden" onChange={(e) => { void doImport(e.target.files?.[0]); e.target.value = '' }} />
            </label>
          </Card>
        </Section>
      </div>
    </div>
  )
}
