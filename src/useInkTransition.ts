import { createContext, useContext } from 'react'

export type Change = () => void
export const InkContext = createContext<(change: Change) => void>(change => change())
export const useInkTransition = () => useContext(InkContext)
