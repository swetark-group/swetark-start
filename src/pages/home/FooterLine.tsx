import { Link } from 'react-router'
import { BRAND_SANSKRIT } from '@/lib/brand'
import { cn } from '@/lib/utils'

const YEAR = new Date().getFullYear()

/** Copyright line with the privacy and terms links. */
export function FooterLine({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-3 text-xs text-sidebar-muted',
        className,
      )}
    >
      <p>© {YEAR} Swetark Group. All rights reserved.</p>
      <p lang="sa" title="Krutsnam vishwam vyapnuhi" className="text-base font-bold text-amber">
        {BRAND_SANSKRIT}
      </p>
      <div className="flex items-center gap-4">
        <Link to="/privacy" className="hover:text-white hover:underline">
          Privacy policy
        </Link>
        <Link to="/terms" className="hover:text-white hover:underline">
          Terms
        </Link>
      </div>
    </div>
  )
}
