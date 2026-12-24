import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState, ErrorState } from '@/components/common/States'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { NativeSelect } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { listCourseParticipants, listMyTeachingCourses } from '@/services/faculty'

const STATUS_LABEL: Record<string, string> = {
  not_started: 'Not started',
  in_progress: 'In progress',
  completed: 'Completed',
}

/** Faculty see who is enrolled in the courses they are allocated to (name, STDP ID and progress only). */
export function FacultyParticipantsPage() {
  const [picked, setPicked] = useState('')
  const courses = useQuery({ queryKey: ['faculty', 'teaching'], queryFn: listMyTeachingCourses })
  const courseId = picked || courses.data?.[0]?.course_id || ''
  const people = useQuery({
    queryKey: ['faculty', 'participants', courseId],
    queryFn: () => listCourseParticipants(courseId),
    enabled: !!courseId,
  })

  return (
    <>
      <PageHeader
        title="My participants"
        description="The people enrolled in the courses you teach and how far they have come. Contact details are not shown."
      />
      {courses.isLoading && <Skeleton className="h-24 w-full" />}
      {courses.error && <ErrorState error={courses.error} />}
      {courses.data && courses.data.length === 0 && (
        <EmptyState
          title="No courses allocated yet"
          description="When an administrator allocates you to a course, its participants appear here."
        />
      )}
      {courses.data && courses.data.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Course</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4">
            <div className="max-w-md">
              <NativeSelect aria-label="Course" value={courseId} onChange={(e) => setPicked(e.target.value)}>
                {courses.data.map((c) => (
                  <option key={c.course_id} value={c.course_id}>
                    {c.programme_name}: {c.course_title} ({c.enrolled_count})
                  </option>
                ))}
              </NativeSelect>
            </div>
            {people.isLoading && <Skeleton className="h-24 w-full" />}
            {people.error && <ErrorState error={people.error} />}
            {people.data && people.data.length === 0 && (
              <p className="text-sm text-muted-foreground">Nobody is enrolled in this course yet.</p>
            )}
            {people.data && people.data.length > 0 && (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>STDP ID</TableHead>
                    <TableHead>Enrolment</TableHead>
                    <TableHead>Course progress</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {people.data.map((p) => (
                    <TableRow key={p.enrolment_id}>
                      <TableCell>{p.participant_name}</TableCell>
                      <TableCell>{p.stdp_id}</TableCell>
                      <TableCell>
                        <Badge variant="muted">{p.enrolment_status}</Badge>
                      </TableCell>
                      <TableCell>{STATUS_LABEL[p.course_status] ?? p.course_status}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}
    </>
  )
}
