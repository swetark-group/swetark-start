import { createContext, useContext, useState, type ReactNode } from 'react'
import { useAuth } from '@/features/auth/AuthProvider'
import { hasSeenTour, rememberTourSeen } from './seen'

interface TourState {
  open: boolean
  start: () => void
  close: () => void
}

const TourContext = createContext<TourState>({ open: false, start: () => {}, close: () => {} })

/** Opens the tour by itself the first time an account signs in; `start` shows it again on request. */
export function TourProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const [asked, setAsked] = useState(false)
  const [closedFor, setClosedFor] = useState<string | null>(null)
  const open = !!user && (asked || (closedFor !== user.id && !hasSeenTour(user)))
  const value: TourState = {
    open,
    start: () => setAsked(true),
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
