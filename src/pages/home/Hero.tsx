import { Link } from 'react-router'
import { BadgeCheck, GraduationCap, LineChart, LogIn, ShieldCheck, UserPlus } from 'lucide-react'
import { BrandMark } from '@/components/common/BrandMark'
import { Button } from '@/components/ui/button'
import { HOME } from '@/content/home'
import { order } from './shared'

const ICONS = { identity: BadgeCheck, learning: GraduationCap, progress: LineChart, privacy: ShieldCheck }

/** `still`: the opening animation delivers the logo to this spot, so the logo must not move on its own. */
export function Hero({ still }: { still: boolean }) {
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
