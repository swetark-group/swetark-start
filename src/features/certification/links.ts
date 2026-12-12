/** URL a QR code points to: the signed-in verification check, which returns no personal data. */
export function verifyUrlFor(appUrl: string, number: string) {
  return `${appUrl.replace(/\/$/, '')}/participant/certification?verify=${encodeURIComponent(number)}`
}

/** A certificate is valid only while issued (not revoked) and not past its end date. */
export function isCertificateValid(status: string, validUntil: string | null, today = new Date()) {
  return status === 'issued' && (!validUntil || validUntil >= today.toISOString().slice(0, 10))
}
