import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, getSettings } from '../db/db'
import type { Settings } from '../db/types'
import { proteinTarget } from './calc'
import { ymd } from './dates'

export function useSettings(): Settings | undefined {
  return useLiveQuery(getSettings, [])
}

/** Fecha de hoy que se actualiza sola al pasar la medianoche. */
export function useToday(): string {
  const [d, setD] = useState(ymd())
  useEffect(() => {
    const id = setInterval(() => setD(ymd()), 30_000)
    const onVis = () => setD(ymd())
    document.addEventListener('visibilitychange', onVis)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', onVis) }
  }, [])
  return d
}

export function useNow(ms = 1000): number {
  const [n, setN] = useState(Date.now())
  useEffect(() => {
    const id = setInterval(() => setN(Date.now()), ms)
    return () => clearInterval(id)
  }, [ms])
  return n
}

export function useLatestWeight(): number | undefined {
  return useLiveQuery(async () => {
    const all = await db.body.orderBy('date').reverse().toArray()
    return all.find((b) => b.weight != null)?.weight
  }, [])
}

/** Meta de proteína: automática según tu último peso (1.6–2 g/kg) o la que pusiste a mano. */
export function useProteinTarget(): { min: number; max: number } | undefined {
  const s = useSettings()
  const w = useLatestWeight()
  if (!s) return undefined
  if (s.autoProtein && w) return proteinTarget(w)
  return { min: s.proteinMin, max: s.proteinMax }
}
