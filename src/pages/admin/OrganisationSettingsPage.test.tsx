import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { OrganisationSettingsPage } from './OrganisationSettingsPage'

const update = vi.fn(async (_id: string, _v: unknown) => undefined)
const orgs = [
  {
    id: 'o1',
    org_code: 'ORG-ONE',
    name: 'Org One',
    legal_name: null,
    country_code: 'IN',
    contact_email: null,
    contact_phone: null,
    website: null,
    address: null,
    status: 'active',
  },
  {
    id: 'o2',
    org_code: 'ORG-TWO',
    name: 'Org Two',
    legal_name: null,
    country_code: null,
    contact_email: null,
    contact_phone: null,
    website: null,
    address: null,
    status: 'active',
  },
]
vi.mock('@/features/access/AccessProvider', () => ({
  useAccess: () => ({
    context: {
      account_active: true,
      platform_permissions: [],
      memberships: [{ organisation: { id: 'o1' }, permissions: ['admin.organisation.settings'] }],
    },
  }),
}))
vi.mock('@/services/organisation-settings', () => ({
  listOrganisationDetails: vi.fn(async () => orgs),
  updateOrganisationDetails: (id: string, v: unknown) => update(id, v),
}))

function show() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <OrganisationSettingsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('OrganisationSettingsPage', () => {
  it('offers only the organisation the person may edit, with the code read-only', async () => {
    show()
    expect(await screen.findByDisplayValue('Org One')).toBeInTheDocument()
    expect(screen.queryByText('Org Two')).not.toBeInTheDocument()
    expect(screen.getByDisplayValue('ORG-ONE')).toHaveAttribute('readonly')
  })

  it('refuses a bad e-mail and saves a good change', async () => {
    show()
    const email = await screen.findByLabelText('Contact e-mail')
    fireEvent.change(email, { target: { value: 'nope' } })
    fireEvent.click(screen.getByRole('button', { name: /Save details/ }))
    expect(await screen.findByText('Enter a valid e-mail address')).toBeInTheDocument()
    expect(update).not.toHaveBeenCalled()
    fireEvent.change(email, { target: { value: 'hello@example.test' } })
    fireEvent.click(screen.getByRole('button', { name: /Save details/ }))
    await waitFor(() => expect(update).toHaveBeenCalled())
    expect(update.mock.calls[0]![0]).toBe('o1')
    expect(update.mock.calls[0]![1]).toMatchObject({ name: 'Org One', contactEmail: 'hello@example.test' })
  })
})
