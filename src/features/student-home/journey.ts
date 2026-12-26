/**
 * A learner's journey on the participant dashboard. Each step is marked from the person's own records only; nothing is
 * estimated. `done: null` means the record could not be read, so the step makes no claim either way.
 */
export interface JourneyFacts {
  /** Mandatory profile details still missing. */
  profileMissing: number | null
  questions: { answered: number; total: number } | null
  /** Skills and passport entries the person has added. */
  passportItems: number | null
  coursesJoined: number | null
  coursesWaiting: number
  mockTestsDone: number | null
  certificates: number | null
}

export type StepKey = 'profile' | 'discover' | 'passport' | 'course' | 'practise' | 'certificate'

export interface JourneyStep {
  key: StepKey
  title: string
  done: boolean | null
  optional?: boolean
  /** Where the person stands, from their own records. */
  status: string
  why: string
  to: string
  action: string
}

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
const UNKNOWN = 'Could not be checked just now'

export function journeySteps(f: JourneyFacts): JourneyStep[] {
  const q = f.questions
  return [
    {
      key: 'profile',
      title: 'Set up your profile',
      done: f.profileMissing === null ? null : f.profileMissing === 0,
      status:
        f.profileMissing === null
          ? UNKNOWN
          : f.profileMissing === 0
            ? 'All required details are filled in'
            : `${count(f.profileMissing, 'detail')} still to fill in`,
      why: 'Your name and details appear on your certificates, and are needed to join a course.',
      to: '/account/profile',
      action: 'Open my profile',
    },
    {
      key: 'discover',
      title: 'Know yourself',
      optional: true,
      done: q ? q.total > 0 && q.answered >= q.total : null,
      status: q ? `${q.answered} of ${q.total} questions answered` : UNKNOWN,
      why: 'Tell us your interests and strengths, so suggestions fit you. You can stop and resume any time.',
      to: '/participant/know-yourself',
      action: q && q.answered > 0 ? 'Continue' : 'Start',
    },
    {
      key: 'passport',
      title: 'Build your passport',
      done: f.passportItems === null ? null : f.passportItems > 0,
      status:
        f.passportItems === null
          ? UNKNOWN
          : f.passportItems > 0
            ? `${count(f.passportItems, 'entry', 'entries')} added`
            : 'Nothing added yet',
      why: 'Add your education and skills. This is the record you can show for jobs and internships.',
      to: '/participant/passport',
      action: 'Open my passport',
    },
    {
      key: 'course',
      title: 'Join a course',
      done: f.coursesJoined === null ? null : f.coursesJoined > 0,
      status:
        f.coursesJoined === null
          ? UNKNOWN
          : f.coursesJoined > 0
            ? `${count(f.coursesJoined, 'course')} joined`
            : f.coursesWaiting > 0
              ? `${count(f.coursesWaiting, 'request')} waiting for approval`
              : 'No course yet',
      why: 'Learn the skills you are missing, with study material and practice.',
      to: f.coursesJoined ? '/participant/learning' : '/participant/courses',
      action: f.coursesJoined ? 'Go to my learning' : 'Browse courses',
    },
    {
      key: 'practise',
      title: 'Practise',
      done: f.mockTestsDone === null ? null : f.mockTestsDone > 0,
      status:
        f.mockTestsDone === null
          ? UNKNOWN
          : f.mockTestsDone > 0
            ? `${count(f.mockTestsDone, 'mock test')} completed`
            : 'No mock test yet',
      why: 'Mock tests are unlimited and never count against you. Use them to find weak chapters.',
      to: '/participant/mock-tests',
      action: 'Take a mock test',
    },
    {
      key: 'certificate',
      title: 'Earn a certificate',
      done: f.certificates === null ? null : f.certificates > 0,
      status:
        f.certificates === null
          ? UNKNOWN
          : f.certificates > 0
            ? `${count(f.certificates, 'certificate')} earned`
            : 'Pass a final exam to earn one',
      why: 'Passing the final exam of a course issues your certificate.',
      to: f.certificates ? '/participant/certification' : '/participant/exams',
      action: f.certificates ? 'See my certificates' : 'See final exams',
    },
  ]
}

/** The first step still to do; optional steps only after the required ones. */
export function nextStep(steps: JourneyStep[]): JourneyStep | undefined {
  return steps.find((s) => s.done === false && !s.optional) ?? steps.find((s) => s.done === false)
}
