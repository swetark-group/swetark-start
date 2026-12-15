import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { FormField } from '@/components/common/FormField'
import { PageHeader } from '@/components/common/PageHeader'
import { NativeSelect } from '@/components/ui/native-select'
import { useAccess } from '@/features/access/AccessProvider'
import { EditCourse } from '@/features/course-builder/EditCourse'
import { NewCourse } from '@/features/course-builder/NewCourse'
import { listProgrammes } from '@/services/learning'

/** One window to create or edit a course: details, chapters, chapter PDFs, MCQs and the final exam (PD-08.5). */
export function CourseBuilderPage() {
  const { can } = useAccess()
  const [selected, setSelected] = useState('')
  const programmes = useQuery({ queryKey: ['learning', 'programmes'], queryFn: listProgrammes })
  const allowed = can('learning.manage') && can('assessment.manage')
  return (
    <>
      <PageHeader
        title="Course builder"
        description="Create a course with all its chapters, study material PDFs and MCQs in one place, or open an existing course to change anything."
      />
      {!allowed ? (
        <Alert>
          <AlertDescription>
            You need permission to manage programmes and assessments to build courses.
          </AlertDescription>
        </Alert>
      ) : (
        <div className="grid gap-6">
          <FormField label="What do you want to do?" className="max-w-md">
            <NativeSelect value={selected} onChange={(e) => setSelected(e.target.value)}>
              <option value="">Create a new course</option>
              {(programmes.data ?? []).map((p) => (
                <option key={p.id} value={p.id}>
                  Edit: {p.code} — {p.name}
                </option>
              ))}
            </NativeSelect>
          </FormField>
          {selected ? <EditCourse programmeId={selected} /> : <NewCourse onCreated={setSelected} />}
        </div>
      )}
    </>
  )
}
