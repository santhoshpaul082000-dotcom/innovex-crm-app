import { displayLeadStatus } from '../../../utils/leadStatus.js'
import { canTransitionLeadStatus, getLeadTransferPlan } from '../../allLeads/utils/leadWorkflows.js'
import { canCloseRegistration } from '../../coordinator/utils/coordinatorData.js'

export const PIPELINE_STAGES = ['New Lead', 'Follow-up', 'Walked-in', 'Registration', 'Closed']

/** Return an authorized action for moving a lead into a target pipeline stage. @param {{lead: object, nextStatus: string, actor: object, users: Array, transfers?: Array}} options @returns {{kind: string, previousStatus: string, nextStatus: string, transferPlan?: object}|null} */
export function getPipelineMovePlan({ lead, nextStatus, actor, users, transfers = [] }) {
  if (!lead || !PIPELINE_STAGES.includes(nextStatus)) return null
  const previousStatus = displayLeadStatus(lead.leadStatus)
  if (previousStatus === nextStatus) return null
  if (canTransitionLeadStatus({ role: actor?.role, previousStatus, nextStatus })) return { kind: 'status', previousStatus, nextStatus }

  const transferPlan = getLeadTransferPlan({ lead, actor, users, transfers })
  if (transferPlan?.nextStatus === nextStatus) return { kind: 'transfer', previousStatus, nextStatus, transferPlan }
  if (nextStatus === 'Closed' && canCloseRegistration(actor, lead)) return { kind: 'close', previousStatus, nextStatus }
  return null
}

/** Filter leads by displayed stage, search phrase, priority, and source without mutating source rows. @param {Array<object>} leads @param {{query?: string, priority?: string, source?: string}} filters @returns {Array<object>} */
export function filterPipelineLeads(leads, filters = {}) {
  const query = String(filters.query || '').trim().toLowerCase()
  return leads.filter(matchesPipelineFilters)

  /** Match one lead against current Pipeline search and dropdown filters. @param {object} lead @returns {boolean} */
  function matchesPipelineFilters(lead) {
    const searchable = `${lead.leadId} ${lead.fullName} ${lead.phone} ${lead.email || ''}`.toLowerCase()
    return (!query || searchable.includes(query)) && (!filters.priority || lead.priority === filters.priority) && (!filters.source || lead.leadSource === filters.source)
  }
}

const PRIORITY_RANK = { High: 0, Medium: 1, Low: 2 }

/** Group cloned display rows in workflow order while accepting the legacy initial status. @param {Array<object>} leads @returns {Array<{status: string, leads: Array<object>}>} */
export function groupPipelineLeads(leads) {
  return PIPELINE_STAGES.map(createStageGroup)

  /** Select leads belonging to one displayed pipeline stage without editing them. @param {string} status @returns {{status: string, leads: Array<object>}} */
  function createStageGroup(status) {
    return { status, leads: leads.filter(matchesStage).sort(byPriority) }
    /** Compare the user-facing status so legacy New / Initial records are grouped correctly. @param {object} lead @returns {boolean} */
    function matchesStage(lead) { return displayLeadStatus(lead.leadStatus) === status }
    /** Sort leads within a stage by priority (High -> Medium -> Low). @param {object} a @param {object} b @returns {number} */
    function byPriority(a, b) { return (PRIORITY_RANK[a.priority] ?? 9) - (PRIORITY_RANK[b.priority] ?? 9) }
  }
}
