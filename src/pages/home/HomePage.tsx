import { useRef, useState, type CSSProperties, type MouseEvent, type ReactNode, type Ref } from 'react'
import { Link } from 'react-router'
import {
  ArrowDown,
  BadgeCheck,
  GraduationCap,
  LineChart,
  LogIn,
  Menu,
  ShieldCheck,
  UserPlus,
  X,
} from 'lucide-react'
import icon from '@/assets/swetark-start-icon.png'
import logo from '@/assets/swetark-start-logo.png'
import { BrandMark } from '@/components/common/BrandMark'
import { Button } from '@/components/ui/button'
import { Intro, type IntroExit } from '@/features/home/Intro'
import { rememberIntro, shouldPlayIntro } from '@/features/home/intro-state'
import { SocialLinks } from '@/features/home/SocialLinks'
import { useDeck } from '@/features/home/useDeck'
import { useFitPanels } from '@/features/home/useFitPanels'
import { useLogoFlight } from '@/features/home/useLogoFlight'
import { HOME } from '@/content/home'
import { BRAND_SANSKRIT } from '@/lib/brand'
import { cn } from '@/lib/utils'

const ICONS = { identity: BadgeCheck, learning: GraduationCap, progress: LineChart, privacy: ShieldCheck }

const NAV = [
  { href: '#about', label: 'About Us' },
  { href: '#vision', label: 'Vision' },
  { href: '#ceo', label: 'CEO Message' },
  { href: '#contact', label: 'Contact Us' },
]
/** The sections in the order they are shown: the first screen, then the ones in the menu. */
const IDS = ['top', 'about', 'vision', 'ceo', 'contact'] as const
const NAMES = ['Home', ...NAV.map((n) => n.label)]

/** Optional photo of the CEO: put a file named ceo.jpg, ceo.png or ceo.webp in src/assets and it appears. */
const photos = import.meta.glob('/src/assets/ceo.{jpg,jpeg,png,webp}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>
const CEO_PHOTO = Object.values(photos)[0]

const YEAR = new Date().getFullYear()

function Header({
  at,
  go,
  homeLink,
}: {
  at: number
  go: (i: number) => void
  homeLink: Ref<HTMLAnchorElement>
}) {
  const [open, setOpen] = useState(false)
  const show = (i: number) => (e: MouseEvent) => {
    e.preventDefault()
    setOpen(false)
    go(i)
  }
  return (
    <header
      className={cn(
        'relative z-40 shrink-0 border-b backdrop-blur-md transition-shadow duration-300',
        at > 0 ? 'border-border bg-white/90 shadow-md' : 'border-transparent bg-white/75',
      )}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3">
        {/* The small mark on the first screen; the full logo lands here once the visitor moves on. */}
        <a
          ref={homeLink}
          href="#top"
          aria-label="START home"
          onClick={show(0)}
          className="relative flex h-12 shrink-0 items-center"
        >
          <img data-logo="icon" src={icon} alt="" className="h-10 w-auto transition-opacity duration-500" />
          <img
            data-logo="full"
            src={logo}
            alt=""
            className="invisible absolute top-1/2 left-0 h-auto w-24 max-w-none -translate-y-1/2 max-[359px]:w-20 sm:w-40"
          />
        </a>
        <nav aria-label="Sections" className="hidden items-center gap-1 lg:flex">
          {NAV.map((n, i) => (
            <a
              key={n.href}
              href={n.href}
              onClick={show(i + 1)}
              aria-current={at === i + 1 ? 'true' : undefined}
              className="rounded-md px-3 py-2 text-sm font-medium text-navy transition-colors hover:bg-secondary hover:text-primary aria-[current]:text-primary"
            >
              {n.label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
            <Link to="/login">Sign in</Link>
          </Button>
          <Button asChild size="sm">
            <Link to="/register">Create an account</Link>
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="lg:hidden"
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
          >
            {open ? <X aria-hidden /> : <Menu aria-hidden />}
          </Button>
        </div>
      </div>
      {open && (
        <nav
          aria-label="Sections"
          className="absolute inset-x-0 top-full border-b bg-white px-5 py-2 lg:hidden"
        >
          {NAV.map((n, i) => (
            <a
              key={n.href}
              href={n.href}
              onClick={show(i + 1)}
              className="block rounded-md px-3 py-3 text-sm font-medium text-navy"
            >
              {n.label}
            </a>
          ))}
          <Link to="/login" className="block rounded-md px-3 py-3 text-sm font-medium text-navy">
            Sign in
          </Link>
        </nav>
      )}
    </header>
  )
}

/** Position of a piece in the order of arrival (or leaving). */
const order = (n: number) => ({ '--n': n }) as CSSProperties

/** `still`: the opening animation delivers the logo to this spot, so the logo must not move on its own. */
function Hero({ still }: { still: boolean }) {
  return (
    <div>
      <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 pt-16 pb-16 md:pt-24 md:pb-6 lg:grid-cols-[1.1fr_0.9fr]">
        <div>
          <div className={still ? undefined : 'home-rise'} data-home-logo>
            <BrandMark inverted large className="mx-0 max-w-md text-left [&>*]:mx-0 [&_img]:mx-0" />
          </div>
          <div className="deck-out">
            <h1
              id="home-title"
              className="home-rise mt-10 text-3xl leading-tight font-bold text-balance sm:text-4xl lg:text-5xl [animation-delay:120ms]"
            >
              {HOME.hero.headline}
            </h1>
            <p className="home-rise mt-5 max-w-xl text-base text-sidebar-muted sm:text-lg [animation-delay:220ms]">
              {HOME.hero.sub}
            </p>
            <div className="home-rise mt-8 flex flex-wrap gap-3 [animation-delay:320ms]">
              <Button
                asChild
                size="lg"
                className="bg-amber bg-none font-semibold text-navy hover:bg-amber/90 hover:brightness-100"
              >
                <Link to="/register">
                  <UserPlus aria-hidden /> Create an account
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="border-white/40 bg-white/5 text-white hover:bg-white/15 hover:text-white"
              >
                <Link to="/login">
                  <LogIn aria-hidden /> Sign in
                </Link>
              </Button>
            </div>
            <p className="home-rise mt-6 text-xs text-sidebar-muted [animation-delay:400ms]">
              Student of a partner university?{' '}
              <Link to="/register/student" className="font-semibold text-white underline underline-offset-4">
                Register with your university e-mail
              </Link>
            </p>
          </div>
        </div>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1" aria-label="What START offers">
          {HOME.features.map((f, i) => {
            const Icon = ICONS[f.icon]
            return (
              <li key={f.title} className="deck-out deck-out-right" style={order(i)}>
                <div className="home-rise" style={{ animationDelay: `${300 + i * 110}ms` }}>
                  <div
                    className="fx-float rounded-xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm"
                    style={{ animationDelay: `${-i * 1.4}s` }}
                  >
                    <div className="flex items-start gap-3">
                      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-white/15 text-sidebar-highlight">
                        <Icon className="size-5" aria-hidden />
                      </span>
                      <div>
                        <p className="font-semibold text-white">{f.title}</p>
                        <p className="mt-0.5 text-sm text-sidebar-muted">{f.text}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}

/** One screenful. It scrolls inside itself only when the screen is too small for its text. */
function Panel({
  i,
  at,
  labelledBy,
  className,
  children,
}: {
  i: number
  at: number
  labelledBy: string
  className?: string
  children: ReactNode
}) {
  return (
    <section
      id={IDS[i]}
      data-panel={i}
      aria-labelledby={labelledBy}
      inert={at !== i}
      className={cn('deck-panel', at === i && 'deck-on', i < at && 'deck-before')}
    >
      <div data-scroller className="deck-scroller">
        <div data-fit className={cn('flex min-h-full flex-col', className)}>
          {children}
        </div>
      </div>
    </section>
  )
}

const SECTION = 'deck-section justify-center pt-7 pb-16'
const WRAP = 'mx-auto w-full max-w-[1152px] px-5'
const GLASS = 'rounded-2xl border border-white/15 bg-white/10 p-6 backdrop-blur-sm'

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

function About() {
  return (
    <div className={WRAP}>
      <Heading id="about-title" eyebrow={HOME.about.intro} title={HOME.about.heading} />
      <div className="deck-cols mt-7 grid items-start gap-8 min-[900px]:grid-cols-[1.35fr_0.65fr] min-[900px]:gap-12">
        <div className="deck-text grid gap-4 text-base leading-relaxed text-sidebar-muted">
          {HOME.about.paragraphs.map((p, i) => (
            <p key={i} className="deck-a" style={order(3 + i)}>
              {p}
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

function Vision() {
  const v = HOME.vision
  return (
    <div className="mx-auto w-full max-w-4xl px-5">
      <Heading id="vision-title" eyebrow={v.intro} title={v.heading} />
      <p className="my-7 text-lg leading-relaxed text-white sm:text-2xl">
        {/* the statement builds up word by word */}
        {v.text.split(' ').map((word, i) => (
          <span key={i}>
            <span className="deck-a deck-word" style={order(3 + i * 0.22)}>
              {word}
            </span>{' '}
          </span>
        ))}
      </p>
      <div className="deck-a" style={order(16)}>
        <div className={cn(GLASS, 'leading-relaxed')}>{v.students}</div>
      </div>
    </div>
  )
}

function CeoMessage() {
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
              <p key={i}>{p}</p>
            ))}
          </div>
        </blockquote>
      </div>
    </div>
  )
}

function Contact() {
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
    </div>
  )
}

/** Shown along the bottom of the last section. */
function Footer({ shown }: { shown: boolean }) {
  return (
    <footer
      inert={!shown}
      className={cn(
        'absolute inset-x-0 bottom-0 z-10 border-t border-white/15 bg-sidebar/80 backdrop-blur-sm transition-all duration-500',
        shown ? 'visible opacity-100 delay-700' : 'invisible translate-y-full opacity-0',
      )}
    >
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-3 text-xs text-sidebar-muted">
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
    </footer>
  )
}

/**
 * The first page anyone sees when they open the START link. Signed-in people never see it (they go straight to their
 * workspace). Wording lives in `src/content/home.ts`.
 *
 * The page is one screen tall. Moving on (wheel, swipe, keys, menu or arrow) sends the logo to the top left and brings
 * the next section in on the same dark background (design approved by the Project Authority, 26 Dec 2026).
 */
export function HomePage() {
  // 'play' holds the page still behind the opening animation; 'slide' and 'fade' are its two ways of handing over.
  const [played] = useState(shouldPlayIntro)
  const [intro, setIntro] = useState<'play' | IntroExit | 'done'>(played ? 'play' : 'done')
  const stage = useRef<HTMLDivElement>(null)
  const homeLink = useRef<HTMLAnchorElement>(null)
  const { at, go } = useDeck(IDS, intro === 'done', stage)
  useFitPanels(stage)
  useLogoFlight(at > 0, stage, homeLink)
  const last = IDS.length - 1
  return (
    <div
      className={cn(
        'h-svh overflow-hidden bg-background',
        intro === 'play' && 'intro-hold',
        (intro === 'play' || intro === 'slide') && 'intro-waiting',
      )}
    >
      {intro !== 'done' && (
        <Intro
          onLeave={setIntro}
          onDone={() => {
            rememberIntro()
            setIntro('done')
          }}
        />
      )}
      <div inert={intro === 'play'} className="flex h-full flex-col">
        <Header at={at} go={go} homeLink={homeLink} />
        <div ref={stage} className="relative min-h-0 flex-1 overflow-hidden text-sidebar-foreground">
          <div aria-hidden className="sidebar-surface absolute inset-0 overflow-hidden bg-sidebar">
            <div className="fx-float pointer-events-none absolute -top-40 -right-32 size-[34rem] rounded-full bg-violet/30 blur-3xl" />
            <div className="fx-float pointer-events-none absolute -bottom-48 -left-24 size-[30rem] rounded-full bg-amber/20 blur-3xl [animation-delay:-3s] [animation-duration:10s]" />
          </div>
          <div
            aria-hidden
            className="absolute top-0 left-0 z-10 h-[3px] bg-amber transition-[width] duration-700"
            style={{ width: `${(at / last) * 100}%` }}
          />
          <main>
            <Panel i={0} at={at} labelledBy="home-title">
              <Hero still={played} />
            </Panel>
            <Panel i={1} at={at} labelledBy="about-title" className={SECTION}>
              <About />
            </Panel>
            <Panel i={2} at={at} labelledBy="vision-title" className={SECTION}>
              <Vision />
            </Panel>
            <Panel i={3} at={at} labelledBy="ceo-title" className={SECTION}>
              <CeoMessage />
            </Panel>
            <Panel i={4} at={at} labelledBy="contact-title" className={cn(SECTION, 'pb-28')}>
              <Contact />
            </Panel>
          </main>
          <Footer shown={at === last} />
          {at < last && (
            <button
              type="button"
              aria-label={`Next: ${NAMES[at + 1]}`}
              onClick={() => go(at + 1)}
              className="deck-next absolute right-3 bottom-3 z-20 grid size-10 cursor-pointer place-items-center rounded-full border border-white/35 bg-navy/70 text-white hover:bg-white/20 min-[900px]:right-auto min-[900px]:left-1/2 min-[900px]:-translate-x-1/2"
            >
              <ArrowDown className="size-5" aria-hidden />
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
