import { useState, type ComponentProps } from 'react'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { groupSkills, type SkillRecord } from './skills'

type Props = Omit<ComponentProps<typeof NativeSelect>, 'value' | 'onChange' | 'children'> & {
  skills: SkillRecord[]
  value: string
  onChange: (id: string) => void
}

/**
 * A skill drop-down for a long catalogue: skills are grouped under their field, and a filter box narrows the list by
 * skill or field name. The chosen skill stays listed whatever is typed. Takes FormField's id and aria properties.
 */
export function SkillSelect({ skills, value, onChange, ...select }: Props) {
  const [text, setText] = useState('')
  const q = text.trim().toLowerCase()
  const groups = groupSkills(skills)
    .map((f) => ({
      ...f,
      skills: f.name.toLowerCase().includes(q)
        ? f.skills
        : f.skills.filter((s) => s.id === value || s.name.toLowerCase().includes(q)),
    }))
    .filter((f) => f.skills.length > 0)

  return (
    <div className="grid gap-1.5">
      <Input
        type="search"
        aria-label="Filter skills"
        placeholder="Filter skills"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <NativeSelect {...select} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{groups.length === 0 ? 'No skill matches' : 'Choose a skill…'}</option>
        {groups.map((f) => (
          <optgroup key={f.id} label={f.name}>
            {f.skills.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </optgroup>
        ))}
      </NativeSelect>
    </div>
  )
}
