import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import {
  ArrowRight,
  BadgeCheck,
  GraduationCap,
  LineChart,
  LogIn,
  Mail,
  MapPin,
  Menu,
  Phone,
  Quote,
  ShieldCheck,
  UserPlus,
  X,
} from 'lucide-react'
import { BrandMark } from '@/components/common/BrandMark'
import { Button } from '@/components/ui/button'
import { Intro, type IntroExit } from '@/features/home/Intro'
import { rememberIntro, shouldPlayIntro } from '@/features/home/intro-state'
import { Reveal } from '@/features/home/Reveal'
import { SocialLinks } from '@/features/home/SocialLinks'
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

/** Optional photo of the CEO: put a file named ceo.jpg, ceo.png or ceo.webp in src/assets and it appears. */
const photos = import.meta.glob('/src/assets/ceo.{jpg,jpeg,png,webp}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>
const CEO_PHOTO = Object.values(photos)[0]

const YEAR = new Date().getFullYear()

function Header() {
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  return (
    <header
      className={cn(
        'sticky top-0 z-40 border-b backdrop-blur-md transition-shadow duration-300',
        scrolled ? 'border-border bg-white/90 shadow-md' : 'border-transparent bg-white/75',
      )}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3">
        <a href="#top" aria-label="START home" className="shrink-0">
          <BrandMark compact />
        </a>
        <nav aria-label="Sections" className="hidden items-center gap-1 md:flex">
          {NAV.map((n) => (
            <a
              key={n.href}
              href={n.href}
              className="rounded-md px-3 py-2 text-sm font-medium text-navy transition-colors hover:bg-secondary hover:text-primary"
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
            className="md:hidden"
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
          >
            {open ? <X aria-hidden /> : <Menu aria-hidden />}
          </Button>
        </div>
      </div>
      {open && (
        <nav aria-label="Sections" className="border-t bg-white px-5 py-2 md:hidden">
          {[...NAV, { href: '/login', label: 'Sign in' }].map((n) =>
            n.href.startsWith('#') ? (
              <a
                key={n.href}
                href={n.href}
                onClick={() => setOpen(false)}
                className="block rounded-md px-3 py-3 text-sm font-medium text-navy"
              >
                {n.label}
              </a>
            ) : (
              <Link
                key={n.href}
                to={n.href}
                className="block rounded-md px-3 py-3 text-sm font-medium text-navy"
              >
                {n.label}
              </Link>
            ),
          )}
        </nav>
      )}
    </header>
  )
}

/** `still`: the opening animation delivers the logo to this spot, so the logo must not move on its own. */
function Hero({ still }: { still: boolean }) {
  return (
    <section
      id="top"
      className="sidebar-surface relative overflow-hidden bg-sidebar text-sidebar-foreground"
      aria-labelledby="home-title"
    >
      <div
        aria-hidden
        className="fx-float pointer-events-none absolute -top-40 -right-32 size-[34rem] rounded-full bg-violet/30 blur-3xl"
      />
      <div
        aria-hidden
        className="fx-float pointer-events-none absolute -bottom-48 -left-24 size-[30rem] rounded-full bg-amber/20 blur-3xl [animation-delay:-3s] [animation-duration:10s]"
      />
      <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 pt-16 pb-28 md:pt-24 md:pb-36 lg:grid-cols-[1.1fr_0.9fr]">
        <div>
          <div className={still ? undefined : 'home-rise'} data-home-logo>
            <BrandMark inverted large className="mx-0 max-w-md text-left [&>*]:mx-0 [&_img]:mx-0" />
          </div>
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
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1" aria-label="What START offers">
          {HOME.features.map((f, i) => {
            const Icon = ICONS[f.icon]
            return (
              <li key={f.title} className="home-rise" style={{ animationDelay: `${300 + i * 110}ms` }}>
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
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}

/**
 * One rounded box per section, all the same shape and spacing, on one continuous page background, so that sections of
 * different colours read as one flow rather than as separate bands.
 */
function Tile({ id, className, children }: { id: string; className?: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20 px-3 sm:px-5" aria-labelledby={`${id}-title`}>
      <div
        className={cn(
          'relative mx-auto max-w-6xl overflow-hidden rounded-3xl border px-5 py-10 shadow-xl shadow-navy/10 sm:px-10 sm:py-14',
          className,
        )}
      >
        {children}
      </div>
    </section>
  )
}

function About() {
  return (
    <Tile id="about" className="bg-card">
      <Reveal>
        <p className="text-sm font-semibold tracking-widest text-primary uppercase">{HOME.about.intro}</p>
        <h2 id="about-title" className="mt-2 text-3xl font-bold text-navy sm:text-4xl">
          {HOME.about.heading}
        </h2>
        <div className="mt-3 h-1 w-16 rounded-full bg-amber" aria-hidden />
      </Reveal>
      <div className="mt-8 grid gap-10 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="grid gap-5 text-base leading-relaxed text-foreground/90">
          {HOME.about.paragraphs.map((p, i) => (
            <Reveal key={i} delay={i * 100}>
              <p>{p}</p>
            </Reveal>
          ))}
        </div>
        <Reveal delay={150}>
          <div className="rounded-2xl border bg-secondary/40 p-6 shadow-sm transition-shadow hover:shadow-lg">
            <p className="text-sm font-semibold text-navy">Where we work</p>
            <ul className="mt-4 grid gap-4">
              {HOME.contact.offices.map((o) => (
                <li key={o.label} className="flex items-start gap-3 text-sm">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-amber" aria-hidden />
                  <span>
                    <strong className="block text-navy">{o.label}</strong>
                    <span className="text-muted-foreground">{o.name}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </Reveal>
      </div>
    </Tile>
  )
}

function Vision() {
  const v = HOME.vision
  return (
    <Tile id="vision" className="sidebar-surface border-transparent bg-sidebar text-sidebar-foreground">
      <div
        aria-hidden
        className="fx-float pointer-events-none absolute -top-32 -left-24 size-[26rem] rounded-full bg-violet/25 blur-3xl"
      />
      <div className="relative mx-auto max-w-4xl">
        <Reveal>
          <p className="text-sm font-semibold tracking-widest text-sidebar-highlight uppercase">{v.intro}</p>
          <h2 id="vision-title" className="mt-2 text-3xl font-bold text-white sm:text-4xl">
            {v.heading}
          </h2>
          <div className="mt-3 h-1 w-16 rounded-full bg-amber" aria-hidden />
        </Reveal>
        <Reveal delay={100}>
          <p className="mt-8 text-lg leading-relaxed text-balance sm:text-xl">{v.text}</p>
        </Reveal>
        <Reveal delay={200}>
          <div className="mt-8 flex items-start gap-3 rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur-sm">
            <GraduationCap className="mt-0.5 size-6 shrink-0 text-sidebar-highlight" aria-hidden />
            <p className="text-base leading-relaxed">{v.students}</p>
          </div>
        </Reveal>
      </div>
    </Tile>
  )
}

function CeoMessage() {
  const c = HOME.ceo
  return (
    <Tile id="ceo" className="bg-secondary">
      <Reveal>
        <h2 id="ceo-title" className="text-3xl font-bold text-navy sm:text-4xl">
          {c.heading}
        </h2>
        <div className="mt-3 h-1 w-16 rounded-full bg-amber" aria-hidden />
      </Reveal>
      <div className="mt-10 grid items-center gap-10 md:grid-cols-[18rem_1fr]">
        <Reveal className="mx-auto md:mx-0">
          <figure className="text-center">
            {CEO_PHOTO ? (
              <div className="relative mx-auto aspect-[4/5] w-60 overflow-hidden bg-linear-to-b from-[#1b466b] to-navy rounded-2xl shadow-lg ring-4 ring-white md:w-72">
                <div
                  aria-hidden
                  className="fx-float absolute -top-10 -right-10 size-44 rounded-full bg-amber/40 blur-3xl"
                />
                <img
                  src={CEO_PHOTO}
                  alt={`${c.name}, ${c.title}`}
                  className="absolute inset-x-0 bottom-0 h-full w-full object-contain object-bottom"
                />
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-1/5 bg-linear-to-t from-navy/80 to-transparent"
                />
              </div>
            ) : (
              <div
                role="img"
                aria-label={c.name}
                className="brand-gradient mx-auto grid aspect-[4/5] w-60 place-items-center rounded-2xl text-6xl font-bold text-white shadow-lg ring-4 ring-white md:w-72"
              >
                {c.initials}
              </div>
            )}
            <figcaption className="mt-4">
              <p className="text-lg font-bold text-navy">{c.name}</p>
              <p className="text-sm text-muted-foreground">{c.title}</p>
            </figcaption>
          </figure>
        </Reveal>
        <Reveal delay={120}>
          <blockquote className="relative rounded-2xl border bg-card p-6 shadow-sm sm:p-8">
            <Quote className="absolute -top-4 left-6 size-8 fill-amber text-amber" aria-hidden />
            <div className="grid gap-4 text-base leading-relaxed">
              {c.message.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
            <footer className="mt-5">
              <p className="font-semibold text-navy">{c.name}</p>
              <p className="text-sm text-muted-foreground">{c.title}</p>
            </footer>
          </blockquote>
        </Reveal>
      </div>
    </Tile>
  )
}

function Contact() {
  const c = HOME.contact
  return (
    <Tile id="contact" className="bg-card">
      <Reveal>
        <h2 id="contact-title" className="text-3xl font-bold text-navy sm:text-4xl">
          {c.heading}
        </h2>
        <div className="mt-3 h-1 w-16 rounded-full bg-amber" aria-hidden />
      </Reveal>
      <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        <Reveal>
          <div className="h-full rounded-2xl border bg-secondary/40 p-6 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg">
            <p className="mb-4 font-bold text-navy">Reach us</p>
            <a
              href={`mailto:${c.email}`}
              className="flex items-center gap-3 py-2 text-sm font-medium text-primary hover:underline"
            >
              <Mail className="size-4 shrink-0" aria-hidden /> {c.email}
            </a>
            <a
              href={`tel:${c.phone}`}
              className="flex items-center gap-3 py-2 text-sm font-medium text-primary hover:underline"
            >
              <Phone className="size-4 shrink-0" aria-hidden /> {c.phoneDisplay}
            </a>
            <p className="mt-5 mb-2 text-sm font-semibold text-navy">Follow us</p>
            <SocialLinks links={c.social} />
          </div>
        </Reveal>
        {c.offices.map((o, i) => (
          <Reveal key={o.label} delay={(i + 1) * 110}>
            <address className="h-full rounded-2xl border bg-secondary/40 p-6 text-sm leading-relaxed not-italic shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg">
              <p className="mb-1 flex items-center gap-2 font-bold text-navy">
                <MapPin className="size-4 text-amber" aria-hidden /> {o.label}
              </p>
              <p className="font-medium">{o.name}</p>
              {o.lines.map((l) => (
                <p key={l} className="text-muted-foreground">
                  {l}
                </p>
              ))}
            </address>
          </Reveal>
        ))}
      </div>
    </Tile>
  )
}

function Footer() {
  const c = HOME.contact
  return (
    <footer className="sidebar-surface relative bg-sidebar text-sidebar-foreground">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 md:grid-cols-[1.2fr_1fr_1fr_0.8fr]">
        <div>
          <BrandMark inverted lockup className="max-w-xs [&>*]:mx-0 [&_img]:mx-0 text-left" />
        </div>
        {c.offices.map((o) => (
          <address key={o.label} className="text-sm leading-relaxed not-italic">
            <p className="font-semibold text-white">{o.label}</p>
            <p className="mt-1 text-sidebar-muted">{o.name}</p>
            {o.lines.map((l) => (
              <p key={l} className="text-sidebar-muted">
                {l}
              </p>
            ))}
          </address>
        ))}
        <div className="text-sm">
          <p className="font-semibold text-white">Links</p>
          <ul className="mt-1 grid gap-1.5 text-sidebar-muted">
            <li>
              <Link to="/privacy" className="hover:text-white hover:underline">
                Privacy policy
              </Link>
            </li>
            <li>
              <Link to="/terms" className="hover:text-white hover:underline">
                Terms
              </Link>
            </li>
            <li>
              <Link to="/login" className="hover:text-white hover:underline">
                Sign in
              </Link>
            </li>
            <li>
              <Link to="/register" className="hover:text-white hover:underline">
                Create an account
              </Link>
            </li>
            <li>
              <a href={`mailto:${c.email}`} className="hover:text-white hover:underline">
                {c.email}
              </a>
            </li>
            <li>
              <a href={`tel:${c.phone}`} className="hover:text-white hover:underline">
                {c.phoneDisplay}
              </a>
            </li>
          </ul>
          <SocialLinks links={c.social} dark className="mt-4" />
        </div>
      </div>
      <div className="border-t border-sidebar-border">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-4 text-xs text-sidebar-muted">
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
            <a href="#top" className="inline-flex items-center gap-1 hover:text-white">
              Back to top <ArrowRight className="size-3 -rotate-90" aria-hidden />
            </a>
          </div>
        </div>
      </div>
    </footer>
  )
}

/**
 * The first page anyone sees when they open the START link. Signed-in people never see it (they go straight to their
 * workspace). Wording lives in `src/content/home.ts`.
 */
export function HomePage() {
  // 'play' holds the page still behind the opening animation; 'slide' and 'fade' are its two ways of handing over.
  const [played] = useState(shouldPlayIntro)
  const [intro, setIntro] = useState<'play' | IntroExit | 'done'>(played ? 'play' : 'done')
  return (
    <div
      className={cn(
        'min-h-svh bg-background',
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
      <div inert={intro === 'play'}>
        <Header />
        <main>
          <Hero still={played} />
          {/* The first box rides up over the top section, so the dark colour hands over smoothly. */}
          <div className="relative z-10 -mt-14 grid grid-cols-1 gap-6 pb-10 md:-mt-20 md:gap-8 md:pb-14">
            <About />
            <Vision />
            <CeoMessage />
            <Contact />
          </div>
        </main>
        <Footer />
      </div>
    </div>
  )
}
