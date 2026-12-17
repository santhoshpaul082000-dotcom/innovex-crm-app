import { createContext, useContext, useState } from 'react'
import { followups as initialFollowups, leads as initialLeads, users } from '../../utils/mockData.js'
import { createLeadTransfer } from './utils/telecallerData.js'

const TelecallerDataContext = createContext(null)
const CURRENT_TELECALLER_ID = 'U001'

/** Provide cloned lead/follow-up state shared across Telecaller routes; source JSON remains unchanged. @param {{children: import('react').ReactNode}} props @returns {JSX.Element} */
export function TelecallerDataProvider({ children }) {
  const [leads, setLeads] = useState(cloneInitialLeads)
  const [followups, setFollowups] = useState(cloneInitialFollowups)
  const [transferHistory, setTransferHistory] = useState([])

  /** Merge an allowed lead edit and synchronize its pending follow-up schedule in state. @param {string} leadId @param {object} changes @returns {void} */
  function updateLead(leadId, changes) {
    const selectedLead = findLead(leads, leadId)
    if (!selectedLead) throw new Error(`Lead ${leadId} is no longer available.`)
    function applyLeadChanges(currentLeads) {
      return currentLeads.map(mergeLeadChanges)
      /** Clone the selected lead and apply permitted field changes. @param {object} lead @returns {object} */
      function mergeLeadChanges(lead) { return lead.leadId === leadId ? { ...lead, ...changes } : lead }
    }
    setLeads(applyLeadChanges)
    if (Object.hasOwn(changes, 'followUpDate') || Object.hasOwn(changes, 'followUpTime')) {
      function synchronizeSchedule(currentFollowups) {
        const activeSchedules = []
        const history = []
        for (const item of currentFollowups) {
          if (item.leadId === leadId && item.status !== 'Completed') activeSchedules.push(item)
          else history.push(item)
        }
        if (!changes.followUpDate) return history
        const firstSchedule = activeSchedules[0]
        if (firstSchedule) {
          history.push({ ...firstSchedule, followUpDate: changes.followUpDate, followUpTime: changes.followUpTime || '', status: 'Pending' })
          return history
        }
        return [...history, {
          followUpId: `F-LOCAL-${leadId}`,
          leadId,
          assignedUserId: changes.assignedSalespersonId || selectedLead.assignedSalespersonId,
          followUpDate: changes.followUpDate,
          followUpTime: changes.followUpTime || '',
          status: 'Pending',
          notes: 'Scheduled from the Telecaller lead editor.',
        }]
      }
      setFollowups(synchronizeSchedule)
    }
  }

  /** Remove a lead and its follow-up rows from this in-memory Telecaller workspace. @param {string} leadId @returns {void} */
  function deleteLead(leadId) {
    function removeLead(currentLeads) { return currentLeads.filter(keepLead) }
    /** Keep all leads except the confirmed deletion. @param {object} lead @returns {boolean} */
    function keepLead(lead) { return lead.leadId !== leadId }
    /** Keep follow-ups belonging to leads that remain in the workspace. @param {Array} currentFollowups @returns {Array} */
    function removeLeadFollowups(currentFollowups) { return currentFollowups.filter(keepFollowup) }
    /** Keep follow-up history unless it belongs to the removed lead. @param {object} item @returns {boolean} */
    function keepFollowup(item) { return item.leadId !== leadId }
    setLeads(removeLead)
    setFollowups(removeLeadFollowups)
  }

  /** Add validated outbound import candidates with unique local IDs and default CRM fields. @param {Array<object>} records @returns {number} */
  function addOutboundLeads(records) {
    let nextNumber = leads.length + 1
    const knownIds = new Set()
    for (const lead of leads) knownIds.add(lead.leadId)
    const createdDate = localDate(new Date())
    const imported = []
    for (const record of records) {
      let leadId = `L-IMP-${String(nextNumber).padStart(4, '0')}`
      while (knownIds.has(leadId)) { nextNumber += 1; leadId = `L-IMP-${String(nextNumber).padStart(4, '0')}` }
      knownIds.add(leadId)
      imported.push({
        ...record,
        leadId,
        leadSource: 'Outbound',
        leadStatus: 'New / Initial',
        priority: record.priority || 'Medium',
        assignedSalespersonId: CURRENT_TELECALLER_ID,
        createdDate,
        followUpDate: '',
        followUpTime: '',
        notes: record.notes || 'Imported from an outbound lead file.',
      })
      nextNumber += 1
    }
    function appendImported(currentLeads) { return [...currentLeads, ...imported] }
    setLeads(appendImported)
    return imported.length
  }

  /** Transfer an eligible lead to an active counsellor and store the transfer audit entry. @param {string} leadId @param {string} destinationUserId @returns {object} */
  function transferLead(leadId, destinationUserId) {
    const lead = findLead(leads, leadId)
    const destinationUser = findUser(destinationUserId)
    if (!lead) throw new Error(`Lead ${leadId} is no longer available.`)
    const result = createLeadTransfer({ lead, destinationUser, users, transferHistory })
    function updateTransferredLead(currentLeads) {
      return currentLeads.map(mergeTransfer)
      /** Replace the transferred lead with its Walked-in counsellor assignment. @param {object} item @returns {object} */
      function mergeTransfer(item) { return item.leadId === leadId ? result.lead : item }
    }
    /** Reassign active scheduled follow-ups to the receiving counsellor. @param {Array} currentFollowups @returns {Array} */
    function updateTransferredFollowups(currentFollowups) {
      return currentFollowups.map(reassignFollowup)
      /** Reassign only unfinished follow-ups for this transferred lead. @param {object} item @returns {object} */
      function reassignFollowup(item) {
        return item.leadId === leadId && item.status !== 'Completed' ? { ...item, assignedUserId: destinationUserId } : item
      }
    }
    /** Append the transfer audit record without changing existing history. @param {Array} currentHistory @returns {Array} */
    function appendTransfer(currentHistory) { return [...currentHistory, result.transfer] }
    setLeads(updateTransferredLead)
    setFollowups(updateTransferredFollowups)
    setTransferHistory(appendTransfer)
    return result.transfer
  }

  return <TelecallerDataContext.Provider value={{ leads, followups, transferHistory, updateLead, deleteLead, addOutboundLeads, transferLead }}>{children}</TelecallerDataContext.Provider>
}

/** Read the active Telecaller workspace state and operations. @returns {object} */
// Context hook export is intentionally colocated with its provider and data operations.
// eslint-disable-next-line react-refresh/only-export-components
export function useTelecallerData() {
  const context = useContext(TelecallerDataContext)
  if (!context) throw new Error('useTelecallerData must be used within TelecallerDataProvider.')
  return context
}

/** Clone imported Phase 3 leads when a Telecaller workspace is first mounted. @returns {Array} */
function cloneInitialLeads() { return initialLeads.map(cloneRecord) }
/** Clone imported Phase 3 follow-ups when a Telecaller workspace is first mounted. @returns {Array} */
function cloneInitialFollowups() { return initialFollowups.map(cloneRecord) }
/** Shallow-clone one JSON record so Telecaller changes never mutate imported fixtures. @param {object} record @returns {object} */
function cloneRecord(record) { return { ...record } }
/** Find a lead by ID in the current Telecaller state. @param {Array} records @param {string} leadId @returns {object|null} */
function findLead(records, leadId) {
  for (const lead of records) if (lead.leadId === leadId) return lead
  return null
}
/** Find a staff member by ID in the Phase 3 user collection. @param {string} userId @returns {object|null} */
function findUser(userId) {
  for (const user of users) if (user.userId === userId) return user
  return null
}
/** Format a local date for imported lead createdDate fields. @param {Date} date @returns {string} */
function localDate(date) {
  const pad = (value) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}
