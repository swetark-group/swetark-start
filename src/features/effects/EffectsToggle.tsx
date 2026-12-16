import { useState } from 'react'
import { Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { effectsEnabled, setEffects } from './effects-preference'

export function EffectsToggle() {
  const [on, setOn] = useState(effectsEnabled)
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-pressed={on}
      aria-label="Cursor and motion effects"
      title={on ? 'Turn off cursor and motion effects' : 'Turn on cursor and motion effects'}
      onClick={() => {
        setEffects(!on)
        setOn(!on)
      }}
    >
      <Sparkles aria-hidden className={on ? 'text-violet' : 'text-muted-foreground'} />
    </Button>
  )
}
