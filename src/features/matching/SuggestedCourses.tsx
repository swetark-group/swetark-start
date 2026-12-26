import { Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { Sparkles } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useAccess } from '@/features/access/AccessProvider'
import { fieldOfSkill } from '@/features/passport/skills'
import { isLearner } from '@/features/profile/learner'
import { getMyQuestionnaire } from '@/services/applicant-discovery'
import { listAllProgrammeSkills, listMyEnrolments, listProgrammes } from '@/services/learning'
import { listApprovedRecords, listMyEntries, listMySkills } from '@/services/passport'
import { hasSignals, suggestCourses, type MatchPerson } from './match'

/** "Suggested for you": up to three courses, each with why. Shown to participants and students. */
export function SuggestedCourses() {
  const { context } = useAccess()
  const userId = context?.profile?.id
  const learner = isLearner((context?.memberships ?? []).flatMap((m) => m.roles.map((r) => r.code)))
  const enabled = learner && !!userId

  const programmes = useQuery({ queryKey: ['learning', 'programmes'], queryFn: listProgrammes, enabled })
  const taught = useQuery({
    queryKey: ['learning', 'all-programme-skills'],
    queryFn: listAllProgrammeSkills,
    enabled,
  })
  const enrolments = useQuery({
    queryKey: ['learning', 'enrolments', 'mine', userId],
    queryFn: () => listMyEnrolments(userId!),
    enabled,
  })
  const catalogue = useQuery({
    queryKey: ['approved', 'skill'],
    queryFn: () => listApprovedRecords('skill'),
    enabled,
  })
  const mySkills = useQuery({
    queryKey: ['passport', 'skills', userId],
    queryFn: () => listMySkills(userId!),
    enabled,
  })
  const entries = useQuery({
    queryKey: ['passport', 'entries', userId],
    queryFn: () => listMyEntries(userId!),
    enabled,
  })
  // the questionnaire is optional; if it cannot be read, suggestions still use education and skills
  const questionnaire = useQuery({
    queryKey: ['know-yourself', 'for-suggestions', userId],
    queryFn: getMyQuestionnaire,
    enabled,
  })

  const needed = [programmes, taught, enrolments, catalogue, mySkills, entries]
  if (!enabled || needed.some((q) => !q.data) || questionnaire.isPending) return null

  const answers = (questionnaire.data?.version?.sections ?? []).flatMap((s) =>
    s.questions.flatMap((q) =>
      q.answer?.status === 'answered' ? q.options.filter((o) => q.answer!.option_ids.includes(o.id)) : [],
    ),
  )
  const person: MatchPerson = {
    answers: answers.map((o) => ({ code: o.code, label: o.label })),
    education: entries
      .data!.filter((e) => e.kind === 'education' && e.status === 'current')
      .map((e) => [e.title, e.detail, e.description].filter(Boolean).join(' ')),
    skillIds: mySkills.data!.flatMap((s) => s.skill_id ?? []),
  }
  const fields = fieldOfSkill(catalogue.data!)
  const taken = new Set(
    enrolments
      .data!.filter(
        (e) => e.participant_id === userId && ['requested', 'active', 'completed'].includes(e.status),
      )
      .map((e) => e.programme_id),
  )
  const suggestions = suggestCourses(
    person,
    programmes
      .data!.filter((p) => p.status === 'published' && !taken.has(p.id))
      .map((p) => ({
        id: p.id,
        name: p.name,
        skillIds: taught.data!.filter((t) => t.programme_id === p.id).map((t) => t.skill_id),
      })),
    catalogue.data!.map((s) => ({ id: s.id, name: s.name, field: fields.get(s.id) ?? '' })),
  )

  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Sparkles aria-hidden className="size-4" /> Suggested for you
        </CardTitle>
        <CardDescription>
          Based on your Know Yourself answers, education and skills. A guide only; you can join any open
          course.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3 text-sm">
        {!hasSignals(person) ? (
          <p>
            Answer{' '}
            <Link className="underline" to="/participant/know-yourself">
              Know Yourself
            </Link>{' '}
            or add skills and education in{' '}
            <Link className="underline" to="/participant/passport">
              My passport
            </Link>{' '}
            to see suggestions.
          </p>
        ) : suggestions.length === 0 ? (
          <p className="text-muted-foreground">No open course matches your details yet.</p>
        ) : (
          suggestions.map((s) => (
            <div key={s.id} className="border-b pb-3 last:border-0 last:pb-0">
              <p className="font-medium">{s.name}</p>
              <p className="text-muted-foreground">{s.reasons.join(' · ')}</p>
              <p className="text-muted-foreground">
                Skills new to you: {s.newSkills.slice(0, 4).join(', ')}
                {s.newSkills.length > 4 && ` and ${s.newSkills.length - 4} more`}
              </p>
            </div>
          ))
        )}
        <Link className="w-fit underline" to="/participant/courses">
          See all courses
        </Link>
      </CardContent>
    </Card>
  )
}
