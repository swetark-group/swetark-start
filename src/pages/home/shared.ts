import type { CSSProperties } from 'react'

export const NAV = [
  { href: '#about', label: 'About Us' },
  { href: '#vision', label: 'Vision' },
  { href: '#ceo', label: 'CEO Message' },
  { href: '#contact', label: 'Contact Us' },
]
/** The sections in the order they are shown: the first screen, then the ones in the menu. */
export const IDS = ['top', 'about', 'vision', 'ceo', 'contact'] as const
export const NAMES = ['Home', ...NAV.map((n) => n.label)]

/** Position of a piece in the order of arrival (or leaving). */
export const order = (n: number) => ({ '--n': n }) as CSSProperties

export const WRAP = 'mx-auto w-full max-w-[1152px] px-5'
export const GLASS = 'rounded-2xl border border-white/15 bg-white/10 p-6 backdrop-blur-sm'
