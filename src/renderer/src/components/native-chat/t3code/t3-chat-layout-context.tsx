import { createContext, useContext } from 'react'

export const T3ChatLayoutContext = createContext<boolean>(false)

export function useT3ChatLayout(): boolean {
  return useContext(T3ChatLayoutContext)
}
