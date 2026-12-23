import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { BarChart } from './BarChart'

describe('BarChart', () => {
  it('describes the recorded values for screen readers', () => {
    render(
      <BarChart
        title="Enrolments started"
        unit="enrolments"
        data={[
          { label: 'Oct 2026', value: 2 },
          { label: 'Nov 2026', value: 5 },
        ]}
      />,
    )
    expect(screen.getByRole('img', { name: /Oct 2026 2, Nov 2026 5/ })).toBeInTheDocument()
    expect(screen.getByText('7 enrolments in 2 months')).toBeInTheDocument()
    expect(screen.getByRole('row', { name: /Nov 2026 5/ })).toBeInTheDocument()
  })
  it('says so when there is no history', () => {
    render(<BarChart title="Certificates issued" unit="certificates" data={[]} />)
    expect(screen.getByText(/No complete month of history yet/)).toBeInTheDocument()
  })
})
