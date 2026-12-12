import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CertificateView } from './CertificateView'
import { isCertificateValid, verifyUrlFor } from './links'

describe('verifyUrlFor', () => {
  it('builds a verification link without a double slash', () => {
    expect(verifyUrlFor('https://x.example/', 'STDP-2026-000001')).toBe(
      'https://x.example/participant/certification?verify=STDP-2026-000001',
    )
  })
})

describe('CertificateView', () => {
  const base = {
    holderName: 'Asha Rao',
    programmeName: 'Global Professional Foundation Programme',
    number: 'STDP-2026-000001',
    issuedAt: '2026-12-12T00:00:00Z',
    validUntil: null,
    verifyUrl: 'https://x.example/v',
  }
  it('shows name, programme, number and valid status', async () => {
    render(<CertificateView {...base} status="issued" />)
    expect(screen.getByText('Asha Rao')).toBeInTheDocument()
    expect(screen.getByText(/STDP-2026-000001/)).toBeInTheDocument()
    expect(screen.getByText('Status: valid')).toBeInTheDocument()
    expect(await screen.findByAltText(/QR code/)).toBeInTheDocument()
  })
  it('does not call a revoked certificate valid', () => {
    render(<CertificateView {...base} status="revoked" />)
    expect(screen.getByText('Status: revoked')).toBeInTheDocument()
  })
})

describe('isCertificateValid', () => {
  const today = new Date('2026-12-12T00:00:00Z')
  it('is valid when issued and not expired', () => {
    expect(isCertificateValid('issued', null, today)).toBe(true)
    expect(isCertificateValid('issued', '2026-12-12', today)).toBe(true)
  })
  it('is not valid when expired or revoked', () => {
    expect(isCertificateValid('issued', '2026-12-11', today)).toBe(false)
    expect(isCertificateValid('revoked', null, today)).toBe(false)
  })
})
