import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { PrivacyPage, TermsPage } from './LegalPages'

describe('legal pages', () => {
  it('privacy page renders and says it is a draft', () => {
    render(
      <MemoryRouter>
        <PrivacyPage />
      </MemoryRouter>,
    )
    expect(screen.getByRole('heading', { name: 'Privacy policy', level: 1 })).toBeInTheDocument()
    expect(screen.getByRole('note')).toHaveTextContent(/draft for review/i)
    expect(screen.getByText(/deleted 6 months after your request is decided/i)).toBeInTheDocument()
  })
  it('terms page renders', () => {
    render(
      <MemoryRouter>
        <TermsPage />
      </MemoryRouter>,
    )
    expect(screen.getByRole('heading', { name: 'Terms of service', level: 1 })).toBeInTheDocument()
  })
})
