/** People who hold a participant or student role: the people who enrol in courses. */
export function isLearner(roleCodes: string[]): boolean {
  return roleCodes.some((c) => c === 'participant' || c === 'student')
}
