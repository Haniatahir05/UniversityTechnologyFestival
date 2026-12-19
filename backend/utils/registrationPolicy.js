const DIVISION_PRIORITY = {
  A: 1,
  C: 2,
  B: 3,
}

function getDivisionPriority(division) {
  return DIVISION_PRIORITY[division] ?? 4
}

function compareWaitingEntries(first, second) {
  // First priority: Division A, then C, then B
  const divisionDifference =
    getDivisionPriority(first.divisionAtSubmission) -
    getDivisionPriority(second.divisionAtSubmission)

  if (divisionDifference !== 0) {
    return divisionDifference
  }

  // Second priority: Earlier waiting request comes first
  const firstTime = new Date(first.submittedAt).getTime()
  const secondTime = new Date(second.submittedAt).getTime()

  if (firstTime !== secondTime) {
    return firstTime - secondTime
  }

  // Final tie-breaker for stable ordering
  return String(first._id).localeCompare(String(second._id))
}

module.exports = {
  getDivisionPriority,
  compareWaitingEntries,
}