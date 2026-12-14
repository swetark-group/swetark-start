import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { examChapterBreakdown } from '@/services/exam'

/** Per-chapter result of a drawn exam, so the person knows what to revise. */
export function ChapterBreakdown({ attemptId }: { attemptId: string }) {
  const q = useQuery({
    queryKey: ['exam', 'breakdown', attemptId],
    queryFn: () => examChapterBreakdown(attemptId),
    retry: false,
  })
  if (!q.data || q.data.length === 0) return null
  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle>Result by chapter</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-2 text-sm">
        {q.data.map((c) => (
          <div key={c.chapter_title} className="flex items-center justify-between gap-3 border-b pb-1">
            <span>{c.chapter_title}</span>
            <span className={c.percent < 60 ? 'font-medium text-destructive' : ''}>
              {c.correct} of {c.answered} ({c.percent}%)
            </span>
          </div>
        ))}
        <p className="text-xs text-muted-foreground">
          Chapters under 60% are worth revising.{' '}
          <Link className="underline" to="/participant/learning-plan">
            Open your learning plan
          </Link>{' '}
          to practise them.
        </p>
      </CardContent>
    </Card>
  )
}
