import type { ReactNode } from 'react'
import { SocialLinks } from '@/features/home/SocialLinks'
import { HOME } from '@/content/home'
import { cn } from '@/lib/utils'
import { GLASS, order, WRAP } from './shared'

/** Optional photo of the CEO: put a file named ceo.jpg, ceo.png or ceo.webp in src/assets and it appears. */
const photos = import.meta.glob('/src/assets/ceo.{jpg,jpeg,png,webp}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>
const CEO_PHOTO = Object.values(photos)[0]

/** Each word on its own, so that a phone can bring the text in as far as the visitor has scrolled. */
function Words({ text }: { text: string }) {
  return text.split(' ').map((word, i) => (
    <span key={i}>
      {i > 0 && ' '}
      <span className="story-w">{word}</span>
    </span>
  ))
}

function Heading({ id, eyebrow, title }: { id: string; eyebrow?: string; title: string }) {
  return (
    <div>
      {eyebrow && (
        <p
          className="deck-a text-sm font-semibold tracking-widest text-sidebar-highlight uppercase"
          style={order(0)}
        >
          {eyebrow}
        </p>
      )}
      <h2 id={id} className="deck-a mt-1 text-3xl font-bold text-white sm:text-4xl" style={order(1)}>
        {title}
      </h2>
      <div aria-hidden className="deck-a deck-line mt-3 h-1 w-16 rounded-full bg-amber" style={order(2)} />
    </div>
  )
}

export function About() {
  return (
    <div className={WRAP}>
      <Heading id="about-title" eyebrow={HOME.about.intro} title={HOME.about.heading} />
      <div className="deck-cols mt-7 grid items-start gap-8 min-[900px]:grid-cols-[1.35fr_0.65fr] min-[900px]:gap-12">
        <div className="deck-text grid gap-4 text-base leading-relaxed text-sidebar-muted">
          {HOME.about.paragraphs.map((p, i) => (
            <p key={i} data-words className="deck-a" style={order(3 + i)}>
              <Words text={p} />
            </p>
          ))}
        </div>
        <aside className="deck-a deck-from-right" style={order(4)}>
          <div className={GLASS}>
            <p className="font-semibold text-white">Where we work</p>
            {HOME.contact.offices.map((o) => (
              <p key={o.label} className="mt-4 text-sm">
                <strong className="block text-white">{o.label}</strong>
                <span className="text-sidebar-muted">{o.name}</span>
              </p>
            ))}
          </div>
        </aside>
      </div>
    </div>
  )
}

export function Vision() {
  const v = HOME.vision
  return (
    <div className="mx-auto w-full max-w-4xl px-5">
      <Heading id="vision-title" eyebrow={v.intro} title={v.heading} />
      <p className="my-7 text-lg leading-relaxed text-white sm:text-2xl">
        {/* the statement builds up word by word */}
        {v.text.split(' ').map((word, i) => (
          <span key={i}>
            <span className="deck-a deck-word story-w story-rise" style={order(3 + i * 0.22)}>
              {word}
            </span>{' '}
          </span>
        ))}
      </p>
      <div className="deck-a" style={order(16)}>
        <div className={cn(GLASS, 'leading-relaxed')}>
          <Words text={v.students} />
        </div>
      </div>
    </div>
  )
}

export function CeoMessage() {
  const c = HOME.ceo
  return (
    <div className={WRAP}>
      <Heading id="ceo-title" title={c.heading} />
      <div className="deck-cols mt-7 grid items-center gap-6 min-[900px]:grid-cols-[17rem_1fr] min-[900px]:gap-10">
        <figure
          className="deck-a deck-from-left mx-auto w-56 text-center min-[900px]:w-full"
          style={order(3)}
        >
          {CEO_PHOTO ? (
            <div className="relative aspect-[4/5] overflow-hidden rounded-2xl border-[3px] border-white/80 bg-linear-to-b from-[#1b466b] to-navy">
              <img
                src={CEO_PHOTO}
                alt={`${c.name}, ${c.title}`}
                className="absolute inset-0 h-full w-full object-contain object-bottom"
              />
            </div>
          ) : (
            <div
              role="img"
              aria-label={c.name}
              className="brand-gradient grid aspect-[4/5] place-items-center rounded-2xl text-6xl font-bold text-white"
            >
              {c.initials}
            </div>
          )}
          <figcaption className="mt-3">
            <p className="font-bold text-white">{c.name}</p>
            <p className="text-sm text-sidebar-muted">{c.title}</p>
          </figcaption>
        </figure>
        <blockquote className="deck-a deck-from-right" style={order(5)}>
          <div className={cn(GLASS, 'deck-quote grid gap-3 text-[15.5px] leading-relaxed')}>
            {c.message.map((p, i) => (
              <p key={i}>
                <Words text={p} />
              </p>
            ))}
          </div>
        </blockquote>
      </div>
    </div>
  )
}

export function Contact({ children }: { children?: ReactNode }) {
  const c = HOME.contact
  return (
    <div className={WRAP}>
      <Heading id="contact-title" title={c.heading} />
      <div className="deck-cols mt-7 grid gap-5 min-[900px]:grid-cols-3">
        <div className="deck-a" style={order(3)}>
          <div className={cn(GLASS, 'h-full text-sm')}>
            <p className="mb-2 font-semibold text-white">Reach us</p>
            <a href={`mailto:${c.email}`} className="block py-1.5 text-white hover:underline">
              {c.email}
            </a>
            <a href={`tel:${c.phone}`} className="block py-1.5 text-white hover:underline">
              {c.phoneDisplay}
            </a>
            <p className="mt-4 mb-2 font-semibold text-white">Follow us</p>
            <SocialLinks links={c.social} dark />
          </div>
        </div>
        {c.offices.map((o, i) => (
          <div key={o.label} className="deck-a" style={order(4 + i)}>
            <address className={cn(GLASS, 'h-full text-sm leading-relaxed not-italic')}>
              <p className="font-semibold text-white">{o.label}</p>
              <p className="font-medium">{o.name}</p>
              {o.lines.map((l) => (
                <p key={l} className="text-sidebar-muted">
                  {l}
                </p>
              ))}
            </address>
          </div>
        ))}
      </div>
      {children}
    </div>
  )
}
