import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** Brand icons are not in the icon set we use, so these are small outline drawings (24 x 24, stroke only). */
const ICONS: Record<string, ReactNode> = {
  linkedin: (
    <>
      <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
      <rect width="4" height="12" x="2" y="9" />
      <circle cx="4" cy="4" r="2" />
    </>
  ),
  instagram: (
    <>
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </>
  ),
  youtube: (
    <>
      <path d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17" />
      <path d="m10 15 5-3-5-3z" />
    </>
  ),
}

export type SocialLink = { id: keyof typeof ICONS | string; label: string; url: string }

/** Round icon buttons that open Swetark's official pages in a new tab. `dark` is for the navy footer. */
export function SocialLinks({
  links,
  dark = false,
  className,
}: {
  links: readonly SocialLink[]
  dark?: boolean
  className?: string
}) {
  return (
    <ul className={cn('flex items-center gap-3', className)} aria-label="Swetark on social media">
      {links.map((l) => (
        <li key={l.id}>
          <a
            href={l.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Swetark on ${l.label} (opens in a new tab)`}
            title={l.label}
            className={cn(
              'grid size-10 place-items-center rounded-full border transition-all duration-300 hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
              dark
                ? 'border-white/25 bg-white/10 text-white hover:bg-amber hover:text-navy'
                : 'border-border bg-secondary text-navy hover:bg-primary hover:text-primary-foreground',
            )}
          >
            <svg
              viewBox="0 0 24 24"
              className="size-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              {ICONS[l.id]}
            </svg>
          </a>
        </li>
      ))}
    </ul>
  )
}
