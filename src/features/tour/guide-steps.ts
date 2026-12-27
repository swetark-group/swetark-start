import type { NavItem } from '@/features/access/workspaces'
import type { JourneyStep } from '@/features/student-home/journey'

export interface GuideStep {
  key: string
  title: string
  /** What to press, shown while the person is somewhere else. */
  press: string
  /** What to do, shown once they are on the page. */
  there: string
  /** The page the step happens on; the last card has none. */
  path?: string
  /** CSS selectors for the thing to press, best first. */
  targets: string[]
  /** True once the person's records show it is done; absent for steps that are only for looking. */
  done?: boolean | null
}

const link = (path: string) => `nav a[href$="${path}"]`
/** The button that opens the menu on a phone or small tablet. */
export const MENU = 'button[aria-label="Open navigation"]'
const menuStep = (path: string) => [link(path), MENU]

const FINISH: GuideStep = {
  key: 'finish',
  title: 'You are ready',
  press: 'That is the whole flow. To see the guide again, open your picture menu and choose Take the tour.',
  there: '',
  targets: [],
}

/** The student's way through the app, in order. Steps the person has no access to are left out. */
export function studentSteps(journey: JourneyStep[], canEnrol: boolean): GuideStep[] {
  const of = (key: JourneyStep['key']) => journey.find((s) => s.key === key)
  const profile = of('profile')
  const discover = of('discover')
  const passport = of('passport')
  const course = of('course')
  const steps: (GuideStep | false | undefined)[] = [
    profile && {
      key: 'profile',
      title: 'Complete your profile',
      press: 'Press the ringed button to open My profile.',
      there: 'Fill in your details and press Save. The next step appears by itself.',
      path: '/account/profile',
      targets: [
        '[role="menuitem"][href$="/account/profile"]',
        'main a[href$="/account/profile"]',
        'button[aria-label="Open user menu"]',
      ],
      done: profile.done,
    },
    discover && {
      key: 'discover',
      title: 'Know yourself (optional)',
      press: 'Press Know Yourself in the menu.',
      there: 'Answer the questions. You can stop and come back later.',
      path: '/participant/know-yourself',
      targets: menuStep('/participant/know-yourself'),
      done: discover.done,
    },
    passport && {
      key: 'passport',
      title: 'Build your passport',
      press: 'Press My passport in the menu.',
      there: 'Add your education or a skill.',
      path: '/participant/passport',
      targets: menuStep('/participant/passport'),
      done: passport.done,
    },
    course && {
      key: 'course',
      title: 'Join a course',
      press: 'Press Courses in the menu.',
      there: 'Choose a course and press Enrol. A course with a fee asks you to pay first.',
      path: '/participant/courses',
      targets: menuStep('/participant/courses'),
      done: course.done,
    },
    canEnrol && {
      key: 'learn',
      title: 'Study',
      press: 'Press My learning in the menu.',
      there: 'Open Study material on your course and read the chapters.',
      path: '/participant/learning',
      targets: menuStep('/participant/learning'),
    },
    canEnrol && {
      key: 'exams',
      title: 'Practise, then take the final exam',
      press: 'Press My exams in the menu.',
      there: 'Try a mock test first. Pass the final exam and your certificate appears under Certificates.',
      path: '/participant/mock-tests',
      targets: menuStep('/participant/mock-tests'),
    },
    FINISH,
  ]
  return steps.filter((s): s is GuideStep => !!s)
}

/** Staff are walked through the first pages of their own menu. */
export function staffSteps(menu: NavItem[]): GuideStep[] {
  return [
    ...menu
      .filter((n) => !n.label.endsWith('ashboard'))
      .slice(0, 5)
      .map((n) => ({
        key: n.to,
        title: n.label,
        press: `Press ${n.label} in the menu.`,
        there: n.description ?? `This is ${n.label}.`,
        path: n.to,
        targets: menuStep(n.to),
      })),
    FINISH,
  ]
}
