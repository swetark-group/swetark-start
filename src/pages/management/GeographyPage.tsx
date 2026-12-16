import { useQuery } from '@tanstack/react-query'
import { PageHeader } from '@/components/common/PageHeader'
import { ErrorState } from '@/components/common/States'
import { Button } from '@/components/ui/button'
import { downloadCsv } from '@/lib/csv'
import { downloadPdf } from '@/lib/pdf'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { geographyReport } from '@/services/passport'

export function GeographyPage() {
  const q = useQuery({ queryKey: ['management', 'geography'], queryFn: geographyReport })
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />
  return (
    <>
      <PageHeader
        title="Geography"
        description="Participants, current skills and issued certificates by the country and region people gave on their own profile. Counts only; groups of fewer than three people are hidden so nobody can be identified. Proposed design PD-03.9."
      />
      <div className="mb-3">
        <Button
          variant="outline"
          size="sm"
          disabled={!q.data}
          onClick={() =>
            downloadCsv('geography.csv', [
              ['Country', 'Region', 'Participants', 'Skills', 'Certificates'],
              ...(q.data ?? []).map((r) => {
                const country = r.country_code === '--' ? 'Not stated' : r.country_code
                return r.hidden
                  ? [country, r.region, 'fewer than 3', '', '']
                  : [country, r.region, r.participants, r.skills, r.certificates]
              }),
            ])
          }
        >
          Download as CSV
        </Button>
        <Button
          className="ml-2"
          variant="outline"
          size="sm"
          disabled={!q.data}
          onClick={() =>
            void downloadPdf(
              'geography.pdf',
              'Geography',
              ['Country', 'Region', 'Participants', 'Skills', 'Certificates'],
              (q.data ?? []).map((r) => {
                const country = r.country_code === '--' ? 'Not stated' : r.country_code
                return r.hidden
                  ? [country, r.region, 'fewer than 3', '', '']
                  : [country, r.region, r.participants, r.skills, r.certificates]
              }),
            )
          }
        >
          Download as PDF
        </Button>
      </div>
      {q.isPending ? (
        <Skeleton className="h-40" />
      ) : (
        <Card>
          <CardContent className="overflow-x-auto p-0">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left">
                  <th className="p-3">Country</th>
                  <th className="p-3">Region</th>
                  <th className="p-3 text-right">Participants</th>
                  <th className="p-3 text-right">Skills</th>
                  <th className="p-3 text-right">Certificates</th>
                </tr>
              </thead>
              <tbody>
                {q.data.map((r) => (
                  <tr key={`${r.country_code}-${r.region}`} className="border-b">
                    <td className="p-3">{r.country_code === '--' ? 'Not stated' : r.country_code}</td>
                    <td className="p-3">{r.region}</td>
                    {r.hidden ? (
                      <td className="p-3 text-right text-muted-foreground" colSpan={3}>
                        fewer than 3 people
                      </td>
                    ) : (
                      <>
                        <td className="p-3 text-right">{r.participants}</td>
                        <td className="p-3 text-right">{r.skills}</td>
                        <td className="p-3 text-right">{r.certificates}</td>
                      </>
                    )}
                  </tr>
                ))}
                {q.data.length === 0 && (
                  <tr>
                    <td className="p-3 text-muted-foreground" colSpan={5}>
                      No people recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </>
  )
}
