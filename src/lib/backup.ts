// Respaldo: exporta e importa todos los datos en un archivo JSON.
import { db, saveSettings } from '../db/db'
import type { Photo } from '../db/types'

export const BACKUP_APP = 'jd-workout'
export const BACKUP_VERSION = 1

const TABLES = ['exercises', 'days', 'items', 'sessions', 'runs', 'meals', 'dayLogs', 'body', 'videos', 'favorites', 'kv'] as const
type TableName = (typeof TABLES)[number]

export interface BackupFile {
  app: string
  version: number
  exportedAt: string
  data: Partial<Record<TableName, unknown[]>> & { photos?: (Omit<Photo, 'blob'> & { dataUrl: string })[] }
}

async function blobToDataUrl(b: Blob): Promise<string> {
  const buf = new Uint8Array(await b.arrayBuffer())
  let bin = ''
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000))
  return `data:${b.type || 'image/jpeg'};base64,${btoa(bin)}`
}

function dataUrlToBlob(u: string): Blob {
  const [head, b64] = u.split(',')
  const type = /data:([^;]+)/.exec(head)?.[1] ?? 'image/jpeg'
  const bin = atob(b64)
  const arr = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i)
  return new Blob([arr], { type })
}

export async function buildBackup(includePhotos: boolean): Promise<BackupFile> {
  const data: BackupFile['data'] = {}
  for (const t of TABLES) data[t] = await db.table(t).toArray()
  if (includePhotos) {
    const photos = await db.photos.toArray()
    data.photos = await Promise.all(photos.map(async ({ blob, ...rest }) => ({ ...rest, dataUrl: await blobToDataUrl(blob) })))
  }
  return { app: BACKUP_APP, version: BACKUP_VERSION, exportedAt: new Date().toISOString(), data }
}

export function validateBackup(obj: unknown): obj is BackupFile {
  if (!obj || typeof obj !== 'object') return false
  const o = obj as BackupFile
  return o.app === BACKUP_APP && typeof o.version === 'number' && !!o.data && Array.isArray(o.data.sessions)
}

/** Reemplaza todos los datos por los del respaldo. Si el respaldo no trae fotos, se conservan las actuales. */
export async function restoreBackup(b: BackupFile): Promise<Record<string, number>> {
  if (!validateBackup(b)) throw new Error('El archivo no es un respaldo de JD Workout.')
  const counts: Record<string, number> = {}
  await db.transaction('rw', [...TABLES.map((t) => db.table(t)), db.photos], async () => {
    for (const t of TABLES) {
      const rows = (b.data[t] ?? []) as object[]
      await db.table(t).clear()
      if (rows.length) await db.table(t).bulkPut(rows)
      counts[t] = rows.length
    }
    if (b.data.photos) {
      await db.photos.clear()
      await db.photos.bulkPut(b.data.photos.map(({ dataUrl, ...rest }) => ({ ...rest, blob: dataUrlToBlob(dataUrl) })))
      counts.photos = b.data.photos.length
    }
  })
  return counts
}

export function backupFileName(): string {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `jd-workout-respaldo-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.json`
}

/** En iPhone abre "Compartir" (Guardar en Archivos, AirDrop, WhatsApp…); si no, descarga el archivo. */
export async function shareOrDownload(b: BackupFile): Promise<'shared' | 'downloaded'> {
  const json = JSON.stringify(b)
  const name = backupFileName()
  const file = new File([json], name, { type: 'application/json' })
  const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean }
  if (nav.canShare?.({ files: [file] }) && nav.share) {
    try {
      await nav.share({ files: [file], title: 'Respaldo JD Workout' })
      await saveSettings({ lastExport: Date.now() })
      return 'shared'
    } catch (e) {
      if ((e as Error).name === 'AbortError') throw e
    }
  }
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
  await saveSettings({ lastExport: Date.now() })
  return 'downloaded'
}
