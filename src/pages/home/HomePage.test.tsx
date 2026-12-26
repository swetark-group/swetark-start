import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'
import { rememberIntro } from '@/features/home/intro-state'
import { HomePage } from './HomePage'

const panel = (id: string) => document.getElementById(id)!

describe('HomePage', () => {
  beforeEach(() => {
    rememberIntro()
    window.location.hash = ''
  })

  const show = () =>
    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    )

  it('opens on the first screen, with only that screen in use', () => {
    show()
    expect(panel('top')).not.toHaveAttribute('inert')
    expect(panel('about')).toHaveAttribute('inert')
    expect(screen.queryByRole('button', { name: /section 2|dot/i })).not.toBeInTheDocument()
  })

  it('brings one section at a time, by the arrow, the menu and the keys', () => {
    show()
    fireEvent.click(screen.getByRole('button', { name: 'Next: About Us' }))
    expect(panel('about')).not.toHaveAttribute('inert')
    expect(panel('top')).toHaveAttribute('inert')
    fireEvent.click(screen.getAllByRole('link', { name: 'CEO Message' })[0]!)
    expect(panel('ceo')).not.toHaveAttribute('inert')
    fireEvent.keyDown(window, { key: 'ArrowDown' })
    expect(panel('contact')).not.toHaveAttribute('inert')
    expect(screen.queryByRole('button', { name: /^Next:/ })).not.toBeInTheDocument()
  })
})
