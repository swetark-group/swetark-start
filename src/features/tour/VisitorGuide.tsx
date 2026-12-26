import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Coach } from './Coach'
import { rememberVisitorGuideOver, visitorGuideOver } from './visitor'

const PAGES = {
  home: {
    title: 'Start here',
    text: 'New here? Press Create an account. Already registered? Press Sign in.',
    targets: ['header a[href$="/login"]', 'header a[href$="/register"]'],
  },
  login: {
    title: 'Sign in',
    text: 'Press Sign in with Google, or enter your e-mail and password.',
    targets: ['[data-guide="google"] button', 'main form button[type="submit"]'],
  },
  register: {
    title: 'Create your account',
    text: 'Press Sign up with Google, or fill in the form.',
    targets: ['[data-guide="google"] button', 'main form button[type="submit"]'],
  },
}

/** Step 1 of the guide, before there is an account to remember anything on. */
export function VisitorGuide({ page }: { page: keyof typeof PAGES }) {
  const [off, setOff] = useState(visitorGuideOver)
  // On the home page the card steps aside as soon as the visitor scrolls to read.
  const [reading, setReading] = useState(false)
  useEffect(() => {
    if (page !== 'home') return
    const read = () => setReading(true)
    window.addEventListener('wheel', read, { passive: true })
    window.addEventListener('touchmove', read, { passive: true })
    return () => {
      window.removeEventListener('wheel', read)
      window.removeEventListener('touchmove', read)
    }
  }, [page])
  if (off || reading) return null
  const { title, text, targets } = PAGES[page]
  return (
    <Coach
      targets={targets}
      inline={page !== 'home'}
      label="Step 1"
      title={title}
      actions={
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            rememberVisitorGuideOver()
            setOff(true)
          }}
        >
          Close guide
        </Button>
      }
    >
      {text}
    </Coach>
  )
}
