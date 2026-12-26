import { cn } from '@/lib/utils'

/**
 * The dark background that stays behind every section. `still` is for phones: the same two glows painted once, with
 * no blur filter or movement to slow the scrolling.
 */
export function Backdrop({ className, still = false }: { className: string; still?: boolean }) {
  return (
    <div aria-hidden className={cn('sidebar-surface inset-0 overflow-hidden bg-sidebar', className)}>
      {still ? (
        <div className="story-glow absolute inset-0" />
      ) : (
        <>
          <div className="fx-float pointer-events-none absolute -top-40 -right-32 size-[34rem] rounded-full bg-violet/30 blur-3xl" />
          <div className="fx-float pointer-events-none absolute -bottom-48 -left-24 size-[30rem] rounded-full bg-amber/20 blur-3xl [animation-delay:-3s] [animation-duration:10s]" />
        </>
      )}
    </div>
  )
}
