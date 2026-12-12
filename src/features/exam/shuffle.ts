/** Deterministic shuffle: the same attempt always sees the same order (reload-safe), each attempt differs (PD-08.3). */
function seedFrom(text: string) {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function mulberry32(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function shuffled<T>(items: readonly T[], seed: string): T[] {
  const rand = mulberry32(seedFrom(seed))
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    const a = out[i] as T
    out[i] = out[j] as T
    out[j] = a
  }
  return out
}

export function shufflePaper<Q extends { id: string; options: readonly unknown[] }>(
  questions: readonly Q[],
  attemptId: string,
): Q[] {
  return shuffled(questions, `${attemptId}:q`).map((q) => ({
    ...q,
    options: shuffled(q.options, `${attemptId}:${q.id}`),
  }))
}
