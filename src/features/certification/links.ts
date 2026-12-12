/** URL a QR code points to: the public check page, which uses a random code, not the sequential number. */
export function verifyUrlFor(appUrl: string, code: string) {
  return `${appUrl.replace(/\/$/, '')}/verify/${encodeURIComponent(code)}`
}

/** A certificate is valid only while issued (not revoked) and not past its end date. */
export function isCertificateValid(status: string, validUntil: string | null, today = new Date()) {
  return status === 'issued' && (!validUntil || validUntil >= today.toISOString().slice(0, 10))
}
