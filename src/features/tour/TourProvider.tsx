import { createContext, useContext, useState, type ReactNode } from 'react'
import { useAuth } from '@/features/auth/AuthProvider'
import { hasSeenTour, rememberGuideStep, rememberTourSeen } from './seen'

interface TourState {
  open: boolean
  /** Counts the times the guide was asked for, so each starts afresh. */
  run: number
  start: () => void
  close: () => void
}

const TourContext = createContext<TourState>({ open: false, run: 0, start: () => {}, close: () => {} })

/** Starts the guide by itself for an account that has not finished it; `start` shows it again on request. */
export function TourProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const [run, setRun] = useState(0)
  const [asked, setAsked] = useState(false)
  const [closedFor, setClosedFor] = useState<string | null>(null)
  const open = !!user && (asked || (closedFor !== user.id && !hasSeenTour(user)))
  const value: TourState = {
    open,
    run,
    start: () => {
      if (user) rememberGuideStep(user.id, 0)
      setRun((n) => n + 1)
      setAsked(true)
    },
    close: () => {
      if (!user) return
      setAsked(false)
      setClosedFor(user.id)
      rememberTourSeen(user)
    },
  }
  return <TourContext.Provider value={value}>{children}</TourContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export const useTour = () => useContext(TourContext)
