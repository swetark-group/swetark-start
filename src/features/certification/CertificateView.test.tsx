import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CertificateView } from './CertificateView'
import { isCertificateValid, verifyUrlFor } from './links'

describe('verifyUrlFor', () => {
  it('builds a verification link without a double slash', () => {
    expect(verifyUrlFor('https://x.example/', 'abc123')).toBe('https://x.example/verify/abc123')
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

describe('CertificateView with a design', () => {
  const base = {
    holderName: 'Asha Rao',
    programmeName: 'Global Professional Foundation Programme',
    number: 'STDP-2026-000001',
    issuedAt: '2026-12-12T00:00:00Z',
    validUntil: null,
    verifyUrl: 'https://x.example/v',
    design: {
      imageUrl: '/certificates/royal-prestige.webp',
      width: 1795,
      height: 1269,
      layout: {
        name: { x: 50, y: 49, size: 3.4 },
        course: { x: 50, y: 60, size: 2.6 },
        date: { x: 29, y: 80, size: 1.5 },
        number: { x: 29, y: 86, size: 0.8 },
      },
    },
  }
  it('writes the name, course, date and number on the picture at the set positions', () => {
    render(<CertificateView {...base} status="issued" />)
    const name = screen.getByText('Asha Rao')
    expect(name).toBeInTheDocument()
    expect(name.style.left).toBe('50%')
    expect(name.style.top).toBe('49%')
    expect(screen.getByText('Global Professional Foundation Programme')).toBeInTheDocument()
    expect(screen.getByText('12 December 2026')).toBeInTheDocument()
    expect(screen.getByText(/STDP-2026-000001/)).toBeInTheDocument()
    expect(screen.queryByText(/Not valid/)).toBeNull()
  })
  it('marks a revoked certificate as not valid', () => {
    render(<CertificateView {...base} status="revoked" />)
    expect(screen.getByText(/Not valid/)).toBeInTheDocument()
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
