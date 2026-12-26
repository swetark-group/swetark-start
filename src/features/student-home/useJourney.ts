import { useQuery, type UseQueryResult } from '@tanstack/react-query'
import { useAccess } from '@/features/access/AccessProvider'
import { getMyProgress } from '@/services/applicant-discovery'
import { myActivityStreak, myMockTests } from '@/services/exam'
import { listMyCertificates, listMyEnrolments } from '@/services/learning'
import { listMyEntries, listMySkills } from '@/services/passport'
import { myProfileMissing } from '@/services/profile'
import { journeySteps, type StepKey } from './journey'

const read = <T>(q: UseQueryResult<T>, pick: (data: T) => number) => (q.data ? pick(q.data) : null)

/** The signed-in person's own records, turned into journey steps. Steps they have no permission for are left out. */
export function useJourney() {
  const { context, can } = useAccess()
  const userId = context!.profile!.id
  const learn = can('learning.enrol')
  const passport = can('passport.self.manage')
  const discover = can('applicant_profile.self')

  const missing = useQuery({ queryKey: ['profile-missing', userId], queryFn: myProfileMissing })
  const questions = useQuery({
    queryKey: ['know-yourself', 'progress'],
    queryFn: getMyProgress,
    enabled: discover,
  })
  const entries = useQuery({
    queryKey: ['passport', 'entries', userId],
    queryFn: () => listMyEntries(userId),
    enabled: passport,
  })
  const skills = useQuery({
    queryKey: ['passport', 'skills', userId],
    queryFn: () => listMySkills(userId),
    enabled: passport,
  })
  const enrolments = useQuery({
    queryKey: ['learning', 'enrolments', 'mine', userId],
    queryFn: () => listMyEnrolments(userId),
    enabled: learn,
  })
  const mocks = useQuery({ queryKey: ['mock', 'list'], queryFn: myMockTests, enabled: learn })
  const certificates = useQuery({
    queryKey: ['cert', 'mine', userId],
    queryFn: () => listMyCertificates(userId),
    enabled: learn,
  })
  const streak = useQuery({ queryKey: ['mock', 'streak'], queryFn: myActivityStreak, enabled: learn })

  const published = questions.data?.published ? questions.data : null
  const mine = (enrolments.data ?? []).filter((e) => e.participant_id === userId)
  const joined = read(enrolments, () => mine.filter((e) => ['active', 'completed'].includes(e.status)).length)

  const hidden: Partial<Record<StepKey, boolean>> = {
    // the questionnaire is optional and may not be published
    discover: !discover || (questions.data !== undefined && !published),
    passport: !passport,
    course: !learn,
    practise: !learn,
    certificate: !learn,
  }
  const steps = journeySteps({
    profileMissing: read(missing, (m) => m.length),
    questions: published ? { answered: published.answered, total: published.total } : null,
    passportItems:
      entries.data && skills.data
        ? entries.data.filter((e) => e.status === 'current').length + skills.data.length
        : null,
    coursesJoined: joined,
    coursesWaiting: mine.filter((e) => e.status === 'requested').length,
    mockTestsDone: read(mocks, (m) => m.filter((t) => t.status === 'submitted').length),
    certificates: read(
      certificates,
      (c) => c.filter((x) => x.participant_id === userId && x.status !== 'revoked').length,
    ),
  }).filter((s) => !hidden[s.key])

  // Disabled queries stay "pending", so wait only for the ones that are switched on.
  const loading = [missing, questions, entries, skills, enrolments, mocks, certificates].some(
    (q) => q.isLoading,
  )
  return { steps, loading, streak: streak.data ?? null }
}
