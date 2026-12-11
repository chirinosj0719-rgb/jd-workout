import { createContext, useContext } from 'react'

export type Tab = 'hoy' | 'rutina' | 'comida' | 'progreso' | 'mas'

export type Route =
  | { name: 'session'; id: string }
  | { name: 'run' }
  | { name: 'body' }
  | { name: 'videos' }
  | { name: 'editRoutine' }
  | { name: 'editDay'; dayId: string }
  | { name: 'backup' }
  | { name: 'settings' }
  | { name: 'exercise'; id: string }
  | { name: 'guide' }
  | { name: 'history' }
  | { name: 'sessionDetail'; id: string }

export interface Nav {
  tab: Tab
  setTab: (t: Tab) => void
  push: (r: Route) => void
  pop: () => void
  replace: (r: Route) => void
}

export const NavContext = createContext<Nav>(null as unknown as Nav)
export const useNav = () => useContext(NavContext)
