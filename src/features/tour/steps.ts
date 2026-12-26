import {
  Award,
  BadgeCheck,
  BarChart3,
  BookOpen,
  ClipboardCheck,
  Compass,
  GraduationCap,
  PartyPopper,
  Route,
  Sparkles,
  UserRound,
  type LucideIcon,
} from 'lucide-react'

export interface TourStep {
  key: string
  title: string
  text: string
  /** Where in the app this is, in the words on the screen. */
  where?: string
  icon: LucideIcon
}

export interface TourFacts {
  /** Permission in the active organisation. */
  can: (permission: string) => boolean
  /** The workspace the person is in, with the menu items they can actually see. */
  workspace: { key: string; label: string; menu: string[] } | null
  /** True when the person can switch between more than one workspace. */
  severalWorkspaces: boolean
}

/** The first-time walkthrough. Only the steps the person can actually use are shown. */
export function tourSteps({ can, workspace, severalWorkspaces }: TourFacts): TourStep[] {
  const student = workspace?.key === 'participant'
  const steps: (TourStep | false)[] = [
    {
      key: 'welcome',
      title: 'Welcome to SWETARK START',
      text: 'This short tour shows you how to use the app, one step at a time. It takes about a minute.',
      icon: Sparkles,
    },
    {
      key: 'around',
      title: 'Finding your way',
      text: 'The menu lists your pages: on a phone, tap the menu button at the top left. At the top right are your notifications and your picture menu.',
      icon: Route,
    },
    student && {
      key: 'profile',
      title: 'Complete your profile',
      text: 'Your name and details appear on your certificates, and are needed before you can join a course.',
      where: 'Picture menu › My profile',
      icon: UserRound,
    },
    student &&
      can('applicant_profile.self') && {
        key: 'discover',
        title: 'Know yourself (optional)',
        text: 'Answer a few questions about your interests and strengths, so course suggestions fit you. You can stop and resume.',
        where: 'Menu › Know Yourself',
        icon: Compass,
      },
    student &&
      can('passport.self.manage') && {
        key: 'passport',
        title: 'Build your passport',
        text: 'Add your education, skills and documents. My competency gaps then shows what is still missing.',
        where: 'Menu › My passport',
        icon: BadgeCheck,
      },
    student &&
      can('learning.enrol') && {
        key: 'courses',
        title: 'Join a course',
        text: 'Open Courses, choose the course you want and enrol. Some courses have a fee to pay first.',
        where: 'Menu › Courses',
        icon: BookOpen,
      },
    student &&
      can('learning.enrol') && {
        key: 'learn',
        title: 'Learn',
        text: 'My learning shows the courses you joined. Study material has the reading for each chapter.',
        where: 'Menu › My learning, Study material',
        icon: GraduationCap,
      },
    student &&
      can('learning.enrol') && {
        key: 'exams',
        title: 'Practise and take the exam',
        text: 'Mock tests are unlimited and do not count against you. The final exam is timed: read the instructions, tick the box and press Start exam.',
        where: 'Menu › My exams',
        icon: ClipboardCheck,
      },
    student &&
      can('learning.enrol') && {
        key: 'certificate',
        title: 'Get your certificate',
        text: 'When you pass the final exam, your certificate is issued automatically. You can open and download it.',
        where: 'Menu › My learning › Certificate',
        icon: Award,
      },
    !student &&
      !!workspace && {
        key: 'workspace',
        title: `Your ${workspace.label} workspace`,
        text: workspace.menu.length
          ? `Your menu has: ${workspace.menu.join(', ')}.`
          : 'Your pages are listed in the menu.',
        where: 'Menu',
        icon: BarChart3,
      },
    severalWorkspaces && {
      key: 'switch',
      title: 'Switch workspace',
      text: 'You have more than one role. Use the switch button at the top to move between your workspaces.',
      where: 'Top bar › Switch workspace',
      icon: Route,
    },
    {
      key: 'done',
      title: 'You are ready',
      text: 'You can see this tour again at any time.',
      where: 'Picture menu › Take the tour',
      icon: PartyPopper,
    },
  ]
  return steps.filter((s): s is TourStep => !!s)
}
