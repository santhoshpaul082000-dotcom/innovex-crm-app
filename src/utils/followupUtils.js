/** Check whether a pending reminder deadline has passed using the user's local calendar and 24-hour clock. @param {object} lead @param {Array<object>} followups @param {Date} now @returns {boolean} */
export function hasOverduePendingFollowup(lead, followups, now = new Date()) {
  const today = localDate(now)
  const currentTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
  return followups.some(matchesOverdueReminder)

  /** Match pending reminders for this lead whose date or scheduled time has passed. @param {object} followup @returns {boolean} */
  function matchesOverdueReminder(followup) {
    if (followup.leadId !== lead.leadId || followup.status !== 'Pending') return false
    return followup.followUpDate < today || (followup.followUpDate === today && Boolean(followup.followUpTime) && followup.followUpTime < currentTime)
  }
  /** Format the local date without converting through UTC. @param {Date} date @returns {string} */
  function localDate(date) { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}` }
}
