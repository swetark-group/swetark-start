import type { ReactNode } from 'react'
import { MoreHorizontal } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

export type MoreMenuItem = {
  label: string
  icon?: ReactNode
  onSelect: () => void
  destructive?: boolean
  disabled?: boolean
}

/**
 * A "more actions" button (three dots) that opens a short menu. Used to keep a row to one main button, with the
 * less common actions (such as withdrawing) one step away. Destructive items sit at the bottom, after a separator.
 */
export function MoreMenu({ label, items }: { label: string; items: MoreMenuItem[] }) {
  const normal = items.filter((i) => !i.destructive)
  const danger = items.filter((i) => i.destructive)
  if (items.length === 0) return null
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="icon" variant="outline" aria-label={label}>
          <MoreHorizontal aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {normal.map((i) => (
          <DropdownMenuItem key={i.label} disabled={i.disabled} onSelect={i.onSelect}>
            {i.icon} {i.label}
          </DropdownMenuItem>
        ))}
        {normal.length > 0 && danger.length > 0 && <DropdownMenuSeparator />}
        {danger.map((i) => (
          <DropdownMenuItem key={i.label} variant="destructive" disabled={i.disabled} onSelect={i.onSelect}>
            {i.icon} {i.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
