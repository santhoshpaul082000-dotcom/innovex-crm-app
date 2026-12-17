const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

/** Format a Date using local calendar fields to avoid UTC date shifts. @param {Date} date @returns {string} */
export function formatLocalDate(date) {
  /** Pad a local date part to two digits. @param {number} value @returns {string} */
  const pad = (value) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** Return the default reporting range from the current month's first day through today. @param {Date} now @returns {{from: string, to: string}} */
export function getDefaultDateRange(now = new Date()) {
  return { from: formatLocalDate(new Date(now.getFullYear(), now.getMonth(), 1)), to: formatLocalDate(now) }
}

/** Check that both range endpoints are real ISO dates ordered from earliest to latest. @param {{from: string, to: string}} range @returns {boolean} */
export function isValidDateRange(range) {
  /** Validate date fields using UTC calendar parts, independent of the browser's time zone. @param {string} value @returns {boolean} */
  const isDate = (value) => {
    if (!DATE_PATTERN.test(value)) return false
    const [year, month, day] = value.split('-').map(Number)
    const candidate = new Date(Date.UTC(year, month - 1, day))
    return candidate.getUTCFullYear() === year && candidate.getUTCMonth() === month - 1 && candidate.getUTCDate() === day
  }
  return Boolean(range?.from && range?.to && isDate(range.from) && isDate(range.to) && range.from <= range.to)
}

/** Check whether an ISO calendar date is inside an inclusive date range. @param {string} date @param {{from: string, to: string}} range @returns {boolean} */
export function isDateInRange(date, range) {
  return date >= range.from && date <= range.to
}

/** Build joined and sorted follow-up groups without mutating imported JSON records. @param {Array} followups @param {Array} leads @param {Array} users @param {string} today @param {{from: string, to: string}} range @returns {{today: Array, expired: Array}} */
export function getDashboardFollowups(followups, leads, users, today, range) {
  if (![followups, leads, users].every(Array.isArray)) throw new TypeError('Dashboard follow-up data is unavailable.')
  const leadById = new Map()
  const userById = new Map()
  for (const lead of leads) leadById.set(lead.leadId, lead)
  for (const user of users) userById.set(user.userId, user)
  const rows = []
  for (const followup of followups) {
    const lead = leadById.get(followup.leadId)
    const user = userById.get(followup.assignedUserId)
    if (!lead || !user) throw new Error(`Follow-up ${followup.followUpId} has a missing lead or assigned user.`)
    rows.push({ ...followup, lead, user })
  }
  /** Sort two same-day follow-ups by earliest time first. @param {object} first @param {object} second @returns {number} */
  const byTime = (first, second) => first.followUpTime.localeCompare(second.followUpTime)
  /** Sort overdue items by oldest date, then earliest time. @param {object} first @param {object} second @returns {number} */
  const byDateThenTime = (first, second) => first.followUpDate.localeCompare(second.followUpDate) || byTime(first, second)
  /** Match a follow-up due today and inside the selected range. @param {object} row @returns {boolean} */
  const isDueToday = (row) => row.followUpDate === today && isDateInRange(row.followUpDate, range)
  /** Match past-due follow-ups that have not been completed and are inside the selected range. @param {object} row @returns {boolean} */
  const isOverdueOpen = (row) => row.followUpDate < today && isDateInRange(row.followUpDate, range) && row.status !== 'Completed'
  return {
    all: rows,
    today: rows.filter(isDueToday).sort(byTime),
    expired: rows.filter(isOverdueOpen).sort(byDateThenTime),
  }
}

/** Filter daily call totals by an inclusive date range without changing source data. @param {Array} activity @param {{from: string, to: string}} range @returns {Array} */
export function filterCallActivity(activity, range) {
  if (!Array.isArray(activity)) throw new TypeError('Call activity data is unavailable.')
  /** Keep a call-activity day when it falls within the selected inclusive range. @param {object} day @returns {boolean} */
  function isInSelectedRange(day) { return isDateInRange(day.date, range) }
  return activity.filter(isInSelectedRange)
}

/** Calculate funnel stages for leads created in the selected range, using dashboard aggregates when all leads are included. @param {Array} selectedLeads @param {Array} allLeads @param {Array} sourceFunnel @returns {Array<{stage: string, count: number}>} */
export function getLeadFunnel(selectedLeads, allLeads, sourceFunnel) {
  if (![selectedLeads, allLeads, sourceFunnel].every(Array.isArray)) throw new TypeError('Lead conversion data is unavailable.')
  const useDashboardTotals = selectedLeads.length === allLeads.length
  const total = selectedLeads.length
  /** Count lead records in a requested funnel status group. @param {object} lead @returns {boolean} */
  function isWalkedInStage(lead) { return ['Walked-in', 'Registration', 'Closed'].includes(lead.leadStatus) }
  /** Count registered and closed leads in the registration stage. @param {object} lead @returns {boolean} */
  function isRegisteredStage(lead) { return ['Registration', 'Closed'].includes(lead.leadStatus) }
  /** Count leads that reached the closed stage. @param {object} lead @returns {boolean} */
  function isClosedStage(lead) { return lead.leadStatus === 'Closed' }
  const walkedIn = selectedLeads.filter(isWalkedInStage).length
  const registration = selectedLeads.filter(isRegisteredStage).length
  const closed = selectedLeads.filter(isClosedStage).length
  const calculated = [
    { stage: 'Leads', sourceStage: 'All Leads', count: total },
    { stage: 'Walked-in', sourceStage: 'Walked-in', count: walkedIn },
    { stage: 'Registration', sourceStage: 'Registration', count: registration },
    { stage: 'Closed', sourceStage: 'Closed', count: closed },
  ]
  /** Resolve a displayed funnel stage against its aggregate dashboard record. @param {object} stage @returns {{stage: string, count: number}} */
  function resolveStage(stage) {
    /** Match a source aggregate by the stage's source name. @param {object} item @returns {boolean} */
    function matchesSourceStage(item) { return item.stage === stage.sourceStage }
    const source = sourceFunnel.find(matchesSourceStage)
    return { stage: stage.stage, count: useDashboardTotals && source ? source.count : stage.count }
  }
  return calculated.map(resolveStage)
}
