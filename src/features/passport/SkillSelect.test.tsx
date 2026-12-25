import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { FormField } from '@/components/common/FormField'
import { SkillSelect } from './SkillSelect'

const skills = [
  { id: 'f', name: 'Finance', parent_id: null },
  { id: 't', name: 'Tally', parent_id: 'f' },
  { id: 'd', name: 'Design', parent_id: null },
  { id: 'c', name: 'Canva', parent_id: 'd' },
]
const options = () => screen.getAllByRole('option').map((o) => o.textContent)

describe('SkillSelect', () => {
  it('is labelled, groups by field and never offers a field itself', () => {
    render(
      <FormField label="Add skill">
        <SkillSelect skills={skills} value="" onChange={vi.fn()} />
      </FormField>,
    )
    expect(screen.getByLabelText('Add skill').tagName).toBe('SELECT')
    expect(options()).toEqual(['Choose a skill…', 'Canva', 'Tally'])
  })

  it('filters by skill or field name and keeps the chosen skill', () => {
    const onChange = vi.fn()
    render(<SkillSelect skills={skills} value="c" onChange={onChange} />)
    const filter = screen.getByLabelText('Filter skills')
    fireEvent.change(filter, { target: { value: 'finan' } })
    expect(options()).toEqual(['Choose a skill…', 'Canva', 'Tally'])
    fireEvent.change(filter, { target: { value: 'zzz' } })
    expect(options()).toEqual(['Choose a skill…', 'Canva'])
    fireEvent.change(screen.getByRole('combobox'), { target: { value: '' } })
    expect(onChange).toHaveBeenCalledWith('')
  })
})
