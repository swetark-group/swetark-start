export interface Box {
  top: number
  left: number
  width: number
  height: number
}

/** Keeps the card on the screen: beside a menu item, else under or over the target, else at the bottom. */
export function placeCard(box: Box | null, card: { width: number; height: number }, vw: number, vh: number) {
  const gap = 12
  const clamp = (v: number, max: number) => Math.min(Math.max(gap, v), Math.max(gap, max))
  // Nothing to point at: the bottom right corner, or the middle of the bottom edge on a phone.
  if (!box) {
    const left = vw >= 768 ? vw - card.width - gap : (vw - card.width) / 2
    return { left: clamp(left, vw), top: clamp(vh - card.height - gap, vh) }
  }
  const beside = box.left + box.width + gap
  if (box.left < 80 && box.width < 320 && beside + card.width + gap <= vw) {
    return { left: beside, top: clamp(box.top - 8, vh - card.height - gap) }
  }
  const left = clamp(box.left + box.width / 2 - card.width / 2, vw - card.width - gap)
  if (box.top + box.height + gap + card.height <= vh) return { left, top: box.top + box.height + gap }
  if (box.top - gap - card.height >= 0) return { left, top: box.top - gap - card.height }
  return { left, top: clamp(vh - card.height - gap, vh) }
}
