import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, BookOpen, FileText } from 'lucide-react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { PageHeader } from '@/components/common/PageHeader'
import { Tile, TileGrid } from '@/components/common/Tile'
import { EmptyState, ErrorState } from '@/components/common/States'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { courseLink, useCourseFilter } from '@/features/learning/course-filter'
import { toUserMessage } from '@/lib/utils'
import { materialUrl, myStudyMaterial, recordChapterOpened } from '@/services/exam'

const PATH = '/participant/study-material'

/**
 * Study material of the courses the signed-in person is enrolled in (proposed design PD-08.5, PD-08.10). A course
 * with chapters: a tile per course, then a tile per chapter PDF. A course without chapters: its name, the cover of
 * its book and the button that opens the book. Opening a PDF counts in the course progress.
 */
export function StudyMaterialPage() {
  const course = useCourseFilter()
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['study-material'], queryFn: myStudyMaterial })
  const byProgramme = new Map<string, { name: string; rows: NonNullable<typeof q.data> }>()
  for (const r of q.data ?? []) {
    const g = byProgramme.get(r.programme_id) ?? { name: r.programme_name, rows: [] }
    g.rows.push(r)
    byProgramme.set(r.programme_id, g)
  }
  const chosen = course ? byProgramme.get(course) : undefined
  const isBook = (rows: NonNullable<typeof q.data>) => rows.length === 1 && rows[0]!.whole_course

  const open = async (chapterId: string, path: string) => {
    try {
      window.open(await materialUrl(path), '_blank', 'noopener')
    } catch (e) {
      toast.error(toUserMessage(e))
      return
    }
    // Progress is a convenience: a failure to record it must not stop the reading.
    try {
      await recordChapterOpened(chapterId)
      void qc.invalidateQueries({ queryKey: ['learning', 'study-progress'] })
      void qc.invalidateQueries({ queryKey: ['progress'] })
    } catch {
      /* counted the next time the chapter is opened */
    }
  }

  return (
    <>
      <PageHeader
        title={chosen ? chosen.name : 'Study material'}
        description={
          !chosen
            ? 'Your courses and their study material.'
            : isBook(chosen.rows)
              ? 'Open the book to read it.'
              : 'Chapter by chapter. Open a PDF to read it.'
        }
        actions={
          course ? (
            <Button variant="outline" asChild>
              <Link to={PATH}>
                <ArrowLeft aria-hidden /> All courses
              </Link>
            </Button>
          ) : undefined
        }
      />
      {q.isLoading && <Skeleton className="h-24 w-full" />}
      {q.isError && <ErrorState error={q.error} />}
      {q.data && (course ? !chosen : byProgramme.size === 0) && (
        <EmptyState
          title="No study material yet"
          description="Material appears here once you are enrolled in a programme and its chapters are set up."
        />
      )}
      {!course && (
        <TileGrid>
          {[...byProgramme.entries()].map(([id, g]) =>
            isBook(g.rows) ? (
              <BookTile key={id} name={g.name} book={g.rows[0]!} onOpen={(c, path) => void open(c, path)} />
            ) : (
              <Link
                key={id}
                to={courseLink(PATH, id)}
                className="grid rounded-xl focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none"
              >
                <Tile seed={id} icon={BookOpen} title={g.name}>
                  <p>
                    {g.rows.length} chapter{g.rows.length === 1 ? '' : 's'} ·{' '}
                    {g.rows.filter((r) => r.material_path).length} with PDF
                  </p>
                </Tile>
              </Link>
            ),
          )}
        </TileGrid>
      )}
      {chosen && isBook(chosen.rows) && (
        <TileGrid>
          <BookTile name={chosen.name} book={chosen.rows[0]!} onOpen={(c, path) => void open(c, path)} />
        </TileGrid>
      )}
      {chosen && !isBook(chosen.rows) && (
        <TileGrid>
          {chosen.rows.map((r) => (
            <Tile
              key={r.chapter_id}
              seed={r.programme_id}
              icon={FileText}
              label={`Chapter ${r.chapter_sequence}`}
              title={r.chapter_title}
              footer={
                r.material_path ? (
                  <Button size="sm" onClick={() => void open(r.chapter_id, r.material_path!)}>
                    Open PDF
                  </Button>
                ) : (
                  <span className="text-sm text-muted-foreground">PDF not added yet</span>
                )
              }
            />
          ))}
        </TileGrid>
      )}
    </>
  )
}

type Material = Awaited<ReturnType<typeof myStudyMaterial>>[number]

/** A course without chapters: the course name, then the cover page of its book. */
function BookTile({
  name,
  book,
  onOpen,
}: {
  name: string
  book: Material
  onOpen: (chapterId: string, path: string) => void
}) {
  const cover = useQuery({
    queryKey: ['study-material', 'cover', book.cover_path],
    queryFn: () => materialUrl(book.cover_path!),
    enabled: !!book.cover_path,
    // The signed link lasts five minutes.
    staleTime: 4 * 60 * 1000,
  })
  const path = book.material_path
  const picture = cover.data ? (
    <img src={cover.data} alt={`Cover of ${name}`} className="max-h-96 w-full rounded-md object-contain" />
  ) : (
    <span className="grid aspect-[3/4] max-h-96 w-full place-items-center rounded-md bg-muted">
      <BookOpen className="size-12" aria-hidden />
    </span>
  )
  return (
    <Tile
      seed={book.programme_id}
      icon={BookOpen}
      title={name}
      footer={
        path ? (
          <Button size="sm" onClick={() => onOpen(book.chapter_id, path)}>
            Open book
          </Button>
        ) : (
          <span className="text-sm text-muted-foreground">Book not added yet</span>
        )
      }
    >
      {path ? (
        <button
          type="button"
          aria-label={`Open the book of ${name}`}
          className="rounded-md focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none"
          onClick={() => onOpen(book.chapter_id, path)}
        >
          {picture}
        </button>
      ) : (
        picture
      )}
    </Tile>
  )
}
