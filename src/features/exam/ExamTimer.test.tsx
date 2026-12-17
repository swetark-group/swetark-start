import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ExamTimer } from './ExamTimer'

vi.mock('sonner', () => ({ toast: { error: vi.fn(), warning: vi.fn() } }))

describe('ExamTimer', () => {
  it('shows nothing when there is no time limit', () => {
    const onExpire = vi.fn()
    render(<ExamTimer expiresAt={null} onExpire={onExpire} />)
    expect(screen.queryByRole('timer')).toBeNull()
    expect(onExpire).not.toHaveBeenCalled()
  })

  it('shows the time left', () => {
    render(<ExamTimer expiresAt={new Date(Date.now() + 90 * 60_000).toISOString()} onExpire={vi.fn()} />)
    expect(screen.getByRole('timer').textContent).toMatch(/1:(29|30):\d\d/)
  })

  it('calls onExpire once when time is already up', () => {
    const onExpire = vi.fn()
    const { rerender } = render(
      <ExamTimer expiresAt={new Date(Date.now() - 1000).toISOString()} onExpire={onExpire} />,
    )
    rerender(<ExamTimer expiresAt={new Date(Date.now() - 1000).toISOString()} onExpire={onExpire} />)
    expect(onExpire).toHaveBeenCalledTimes(1)
  })
})
