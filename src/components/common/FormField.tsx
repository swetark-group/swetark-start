import { useId, type ReactElement, type ReactNode } from 'react'
import { cloneElement } from 'react'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'

/**
 * Accessible field wrapper: wires label, description and error message to the
 * control via id / aria-describedby / aria-invalid.
 */
export function FormField({
  label,
  error,
  description,
  children,
  className,
}: {
  label: ReactNode
  error?: string
  description?: ReactNode
  children: ReactElement<Record<string, unknown>>
  className?: string
}) {
  const id = useId()
  const descId = description ? `${id}-desc` : undefined
  const errId = error ? `${id}-err` : undefined
  const describedBy = [descId, errId].filter(Boolean).join(' ') || undefined
  return (
    <div className={cn('grid gap-1.5', className)}>
      <Label htmlFor={id}>{label}</Label>
      {cloneElement(children, {
        id,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': describedBy,
      })}
      {description && !error && (
        <p id={descId} className="text-xs text-muted-foreground">
          {description}
        </p>
      )}
      {error && (
        <p id={errId} className="text-xs font-medium text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
