import { useState } from 'react'
import { Download, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { downloadElementAsA4, downloadElementAsPage } from '@/lib/dom-pdf'

/** Downloads the element with the given id as a PDF file. */
export function DownloadPdfButton({
  targetId,
  filename,
  layout,
}: {
  targetId: string
  filename: string
  layout: 'page' | 'a4'
}) {
  const [busy, setBusy] = useState(false)
  const download = async () => {
    const el = document.getElementById(targetId)
    if (!el) return
    setBusy(true)
    try {
      await (layout === 'a4' ? downloadElementAsA4 : downloadElementAsPage)(el, filename)
    } catch {
      toast.error('The PDF could not be made. Use Print, then Save as PDF.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <Button onClick={() => void download()} disabled={busy}>
      {busy ? <Loader2 className="animate-spin" aria-hidden /> : <Download aria-hidden />}
      Download PDF
    </Button>
  )
}
