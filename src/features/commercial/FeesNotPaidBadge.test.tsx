import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import { FeesNotPaidBadge } from './FeesNotPaidBadge'

vi.mock('@/services/fees-not-paid', () => ({
  listFeesNotPaid: vi
    .fn()
    .mockResolvedValue(
      new Map([
        [
          'owes',
          {
            invoices: 1,
            unissued: 1,
            amounts: [{ currency: 'INR', amount: 600 }],
            oldestDueOn: '2027-01-15',
          },
        ],
      ]),
    ),
}))

function show(userId: string) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={qc}>
      <FeesNotPaidBadge userId={userId} />
    </QueryClientProvider>,
  )
}

describe('FeesNotPaidBadge', () => {
  it('shows the tag, with the balance as a tooltip, for someone who owes fees', async () => {
    show('owes')
    const tag = await screen.findByText('Fees not paid')
    expect(tag.getAttribute('title')).toContain('INR 600')
    expect(tag.getAttribute('title')).toContain('1 invoice not yet issued')
  })

  it('shows nothing for someone who does not', async () => {
    show('paid')
    await new Promise((r) => setTimeout(r, 50))
    expect(screen.queryByText('Fees not paid')).toBeNull()
  })
})
