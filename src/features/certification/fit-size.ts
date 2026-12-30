/** A long course name is written smaller so that it stays on one line and clear of the design's own text. */
export const fitSize = (size: number, text: string) => size * Math.min(1, 52 / Math.max(1, text.length))
