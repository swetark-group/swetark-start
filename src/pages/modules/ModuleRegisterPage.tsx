import { Link } from 'react-router'
import { PageHeader } from '@/components/common/PageHeader'
import { ImplementationStatusBadge } from '@/components/common/StatusBadge'
import { Card, CardContent } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { MODULES } from '@/modules/registry'

export function ModuleRegisterPage() {
  return (
    <>
      <PageHeader
        title="Module register"
        description="The SWETARK START software module structure and honest implementation status. A module is never marked complete because a screen or menu item exists."
      />
      <Card className="py-0">
        <CardContent className="px-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Module</TableHead>
                <TableHead className="hidden sm:table-cell">Phase</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {MODULES.map((m) => (
                <TableRow key={m.code}>
                  <TableCell className="font-mono text-xs">{m.code}</TableCell>
                  <TableCell>
                    <Link to={`/modules/${m.code}`} className="font-medium hover:underline">
                      {m.name}
                    </Link>
                    <p className="hidden text-xs text-muted-foreground md:block">{m.summary}</p>
                  </TableCell>
                  <TableCell className="hidden tabular-nums sm:table-cell">
                    {String(m.plannedPhase).padStart(2, '0')}
                  </TableCell>
                  <TableCell>
                    <ImplementationStatusBadge status={m.status} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </>
  )
}
