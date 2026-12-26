import { cn } from '@/lib/utils'

/** The dark background that stays behind every section. */
export function Backdrop({ className }: { className: string }) {
  return (
    <div aria-hidden className={cn('sidebar-surface inset-0 overflow-hidden bg-sidebar', className)}>
      <div className="fx-float pointer-events-none absolute -top-40 -right-32 size-[34rem] rounded-full bg-violet/30 blur-3xl" />
      <div className="fx-float pointer-events-none absolute -bottom-48 -left-24 size-[30rem] rounded-full bg-amber/20 blur-3xl [animation-delay:-3s] [animation-duration:10s]" />
    </div>
  )
}
