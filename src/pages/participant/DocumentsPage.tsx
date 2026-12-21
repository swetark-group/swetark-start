import { PageHeader } from '@/components/common/PageHeader'
import { Button } from '@/components/ui/button'
import { Link } from 'react-router'
import { DocumentsPanel } from '@/features/documents/DocumentsPanel'

/** My documents: the same documents that are shown on the Skill Passport. */
export function DocumentsPage() {
  return (
    <>
      <PageHeader
        title="My documents"
        description="Upload your qualifications, experience certificates, CV, identity documents and other certifications in six categories. These are the same documents as on your Skill Passport; add one to your passport in a click."
        actions={
          <Button variant="outline" asChild>
            <Link to="/participant/passport">Open my Skill Passport</Link>
          </Button>
        }
      />
      <DocumentsPanel />
    </>
  )
}
