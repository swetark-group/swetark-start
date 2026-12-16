import { useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState, ErrorState } from '@/components/common/States'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { CourseFilterNote } from '@/features/learning/CourseFilterNote'
import { useCourseFilter } from '@/features/learning/course-filter'
import { toUserMessage } from '@/lib/utils'
import { materialUrl, myStudyMaterial } from '@/services/exam'

/** Chapter PDFs for the programmes the signed-in person is enrolled in (proposed design PD-08.5). */
export function StudyMaterialPage() {
  const course = useCourseFilter()
  const q = useQuery({ queryKey: ['study-material'], queryFn: myStudyMaterial })
  const byProgramme = new Map<string, { name: string; rows: NonNullable<typeof q.data> }>()
  for (const r of (q.data ?? []).filter((x) => !course || x.programme_id === course)) {
    const g = byProgramme.get(r.programme_id) ?? { name: r.programme_name, rows: [] }
    g.rows.push(r)
    byProgramme.set(r.programme_id, g)
  }
  return (
    <>
      <PageHeader
        title="Study material"
        description="The chapters of your enrolled programmes, with their PDFs."
      />
      {course && byProgramme.size > 0 && (
        <CourseFilterNote name={[...byProgramme.values()][0]!.name} path="/participant/study-material" />
      )}
      {q.isLoading && <Skeleton className="h-24 w-full" />}
      {q.isError && <ErrorState error={q.error} />}
      {q.data && byProgramme.size === 0 && (
        <EmptyState
          title="No study material yet"
          description="Material appears here once you are enrolled in a programme and its chapters are set up."
        />
      )}
      <div className="grid gap-6">
        {[...byProgramme.entries()].map(([id, g]) => (
          <Card key={id}>
            <CardHeader>
              <CardTitle>{g.name}</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-2">
              {g.rows.map((r) => (
                <div key={r.chapter_id} className="flex items-center justify-between gap-3 text-sm">
                  <span>
                    {r.chapter_sequence}. {r.chapter_title}
                  </span>
                  {r.material_path ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        materialUrl(r.material_path!).then(
                          (u) => window.open(u, '_blank', 'noopener'),
                          (e) => toast.error(toUserMessage(e)),
                        )
                      }
                    >
                      Open PDF
                    </Button>
                  ) : (
                    <span className="text-muted-foreground">PDF not added yet</span>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        ))}
      </div>
    </>
  )
}
