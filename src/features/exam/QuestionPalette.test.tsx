import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { QuestionPalette, type QuestionMark } from './QuestionPalette'

describe('QuestionPalette', () => {
  it('shows a question marked for review but not answered in red, and says so', () => {
    const marks: QuestionMark[] = ['answered', 'review', 'review_unanswered', 'none']
    render(<QuestionPalette count={4} current={0} markOf={(i) => marks[i]!} onSelect={vi.fn()} />)
    const red = screen.getByRole('button', { name: 'Question 3, marked for review, not answered' })
    expect(red.className).toContain('bg-red-600')
    expect(
      screen.getByRole('button', { name: 'Question 2, answered and marked for review' }).className,
    ).toContain('bg-blue-600')
    expect(screen.getByRole('button', { name: 'Question 1, answered' }).className).toContain('bg-green-600')
  })
})
