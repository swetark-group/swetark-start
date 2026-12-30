import type { CSSProperties } from 'react'
import type { DesignLayout, FieldKey, FieldLayout } from '@/services/certificate-designs'

export interface CanvasText {
  name: string
  course: string
  date: string
  number?: string
  qrUrl?: string
}

const SERIF = '"Cormorant Garamond", "Palatino Linotype", Palatino, Georgia, serif'

/** A long course name is written smaller so that it stays on one line and clear of the design's own text. */
export const fitSize = (size: number, text: string) => size * Math.min(1, 52 / Math.max(1, text.length))

function place(f: FieldLayout): CSSProperties {
  return {
    position: 'absolute',
    left: `${f.x}%`,
    top: `${f.y}%`,
    transform: 'translate(-50%, -50%)',
    fontSize: `${f.size}cqw`,
    color: f.color ?? '#0f1f45',
    fontFamily: SERIF,
    lineHeight: 1.15,
    textAlign: 'center',
    maxWidth: '62%',
  }
}

/**
 * The design picture with the participant's name, the course, the date (and optionally the certificate number and a
 * QR code) written at the positions set in the design. Sizes use container-query units so it scales with the page.
 */
export function CertificateCanvas({
  imageUrl,
  width,
  height,
  layout,
  text,
  selected,
  onPlace,
}: {
  imageUrl: string
  width: number
  height: number
  layout: DesignLayout
  text: CanvasText
  selected?: FieldKey
  onPlace?: (x: number, y: number) => void
}) {
  const mark = (k: FieldKey): CSSProperties =>
    selected === k ? { outline: '2px dashed #e4572e', outlineOffset: 3 } : {}
  return (
    <div
      data-testid="certificate-canvas"
      style={{
        position: 'relative',
        aspectRatio: `${width} / ${height}`,
        containerType: 'inline-size',
        width: '100%',
      }}
      onClick={
        onPlace
          ? (e) => {
              const r = e.currentTarget.getBoundingClientRect()
              const x = Math.min(100, Math.max(0, ((e.clientX - r.left) / r.width) * 100))
              const y = Math.min(100, Math.max(0, ((e.clientY - r.top) / r.height) * 100))
              onPlace(Math.round(x * 10) / 10, Math.round(y * 10) / 10)
            }
          : undefined
      }
      className={onPlace ? 'cursor-crosshair' : undefined}
    >
      <img
        src={imageUrl}
        alt=""
        draggable={false}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
      />
      <span style={{ ...place(layout.name), fontStyle: 'italic', fontWeight: 600, ...mark('name') }}>
        {text.name}
      </span>
      <span
        style={{
          ...place({ ...layout.course, size: fitSize(layout.course.size, text.course) }),
          fontStyle: 'italic',
          width: 'max-content',
          ...mark('course'),
        }}
      >
        {text.course}
      </span>
      <span style={{ ...place(layout.date), letterSpacing: '0.04em', ...mark('date') }}>{text.date}</span>
      {layout.number && text.number && (
        <span style={{ ...place(layout.number), letterSpacing: '0.05em', ...mark('number') }}>
          Certificate no. {text.number}
        </span>
      )}
      {layout.qr && text.qrUrl && (
        <img
          src={text.qrUrl}
          alt="QR code to verify this certificate"
          style={{
            position: 'absolute',
            left: `${layout.qr.x}%`,
            top: `${layout.qr.y}%`,
            width: `${layout.qr.size}cqw`,
            transform: 'translate(-50%, -50%)',
            ...mark('qr'),
          }}
        />
      )}
    </div>
  )
}
