import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { isCertificateValid } from './links'

export interface CertificateViewProps {
  holderName: string
  programmeName: string
  number: string
  issuedAt: string
  validUntil: string | null
  status: string
  verifyUrl: string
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
  return (
    <section
      id="certificate"
      aria-label={`Certificate ${p.number}`}
      className="mx-auto aspect-[1.414/1] w-full max-w-4xl border-8 border-double border-slate-700 bg-white p-8 text-center text-slate-900"
    >
      <p className="text-sm tracking-[0.3em] text-slate-500 uppercase">
        Swetark Talent Development Programme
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
