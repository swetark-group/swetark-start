import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import type { DesignLayout } from '@/services/certificate-designs'
import { CertificateCanvas } from './CertificateCanvas'
import { isCertificateValid } from './links'

export interface CertificateViewProps {
  holderName: string
  programmeName: string
  number: string
  issuedAt: string
  validUntil: string | null
  status: string
  verifyUrl: string
  /** The chosen design. Without one, the plain built-in layout is used. */
  design?: { imageUrl: string; width: number; height: number; layout: DesignLayout }
  /** A small picture in a list: not the printable certificate, so it carries no id for Download PDF. */
  preview?: boolean
}

export function CertificateView(p: CertificateViewProps) {
  const [qr, setQr] = useState('')
  useEffect(() => {
    let live = true
    void QRCode.toDataURL(p.verifyUrl, { margin: 1, width: 160 }).then((u) => live && setQr(u))
    return () => {
      live = false
    }
  }, [p.verifyUrl])
  const valid = isCertificateValid(p.status, p.validUntil)
  if (p.design) {
    return (
      <section
        id={p.preview ? undefined : 'certificate'}
        aria-label={`Certificate ${p.number}`}
        className="relative mx-auto w-full max-w-[max(20rem,calc((100dvh-13rem)*1.414))] bg-white shadow-sm print:shadow-none"
        style={{ printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' }}
      >
        <CertificateCanvas
          imageUrl={p.design.imageUrl}
          width={p.design.width}
          height={p.design.height}
          layout={p.design.layout}
          text={{
            name: p.holderName,
            course: p.programmeName,
            date: new Date(p.issuedAt).toLocaleDateString('en-GB', {
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            }),
            number: p.number,
            qrUrl: qr,
          }}
        />
        {!valid && (
          <p
            role="status"
            className={`absolute inset-x-0 top-1/2 -translate-y-1/2 -rotate-12 text-center ${p.preview ? 'text-xl' : 'text-5xl'} font-bold tracking-widest text-red-700/60 uppercase`}
          >
            Not valid · {p.status}
          </p>
        )}
      </section>
    )
  }
  return (
    <section
      id="certificate"
      aria-label={`Certificate ${p.number}`}
      className="mx-auto aspect-[1.414/1] w-full max-w-[max(20rem,calc((100dvh-13rem)*1.414))] border-8 border-double border-slate-700 bg-white p-8 text-center text-slate-900"
    >
      <p className="text-2xl font-bold tracking-[0.3em] text-slate-700 uppercase">START</p>
      <p className="mt-1 text-xs text-slate-500">
        Swetark Talent Advancement, Recruitment &amp; Transformation
      </p>
      <h2 className="mt-6 text-3xl font-semibold">Certificate of Completion</h2>
      <p className="mt-8 text-sm text-slate-600">This certifies that</p>
      <p className="mt-2 text-4xl font-semibold">{p.holderName}</p>
      <p className="mt-6 text-sm text-slate-600">has completed</p>
      <p className="mt-2 text-2xl">{p.programmeName}</p>
      <div className="mt-10 flex items-end justify-between text-left text-xs text-slate-600">
        <div className="grid gap-1">
          <span>Certificate no. {p.number}</span>
          <span>Issued {new Date(p.issuedAt).toLocaleDateString()}</span>
          <span>{p.validUntil ? `Valid until ${p.validUntil}` : 'No expiry date'}</span>
          <span className="font-semibold">{valid ? 'Status: valid' : `Status: ${p.status}`}</span>
        </div>
        <div className="text-center">
          {qr && <img src={qr} alt={`QR code to verify certificate ${p.number}`} className="size-24" />}
          <span>Scan to verify (sign-in required)</span>
        </div>
      </div>
    </section>
  )
}
