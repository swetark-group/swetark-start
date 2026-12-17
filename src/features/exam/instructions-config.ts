/**
 * How many seconds a student must spend on the instructions page before the Start exam button works.
 * Five minutes in real use. Automated browser tests set VITE_EXAM_READ_SECONDS to a few seconds.
 */
export function examReadSeconds(): number {
  const raw = Number(import.meta.env.VITE_EXAM_READ_SECONDS)
  return Number.isFinite(raw) && raw >= 0 && import.meta.env.VITE_EXAM_READ_SECONDS !== undefined ? raw : 300
}
