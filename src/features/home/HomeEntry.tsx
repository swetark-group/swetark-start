import { useState } from 'react'
import { useAuth } from '@/features/auth/AuthProvider'
import { RedirectIfAuthenticated } from '@/features/auth/guards'
import { Intro } from './Intro'
import { rememberIntro, shouldPlayIntro } from './intro-state'

/**
 * The main address. Signed-out visitors get the home page, which runs its own opening animation. Signed-in people
 * see the same animation here and then go on to their workspace.
 */
export function HomeEntry() {
  const { status, recoveryMode } = useAuth()
  const [playing, setPlaying] = useState(shouldPlayIntro)
  if (playing && status === 'authenticated' && !recoveryMode) {
    return (
      <Intro
        onLeave={() => {}}
        onDone={() => {
          rememberIntro()
          setPlaying(false)
        }}
      />
    )
  }
  return <RedirectIfAuthenticated />
}
