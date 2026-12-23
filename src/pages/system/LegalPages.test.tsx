import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { PrivacyPage, TermsPage } from './LegalPages'

describe('legal pages', () => {
  it('privacy page renders with the contact address and no draft note', () => {
    render(
      <MemoryRouter>
        <PrivacyPage />
      </MemoryRouter>,
    )
    expect(screen.getByRole('heading', { name: 'Privacy policy', level: 1 })).toBeInTheDocument()
    expect(screen.queryByRole('note')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'teamscspl2@swetark.com' })).toBeInTheDocument()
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
