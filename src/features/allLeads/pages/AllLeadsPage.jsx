import { useState } from 'react'
import { users } from '../../../utils/mockData.js'
import Card from '../../../components/common/Card.jsx'
import PageHeader from '../../../components/common/PageHeader.jsx'
import DeleteLeadModal from '../../telecaller/components/DeleteLeadModal.jsx'
import LeadTable from '../../telecaller/components/LeadTable.jsx'
import TransferLeadModal from '../../telecaller/components/TransferLeadModal.jsx'
import { createLeadTransfer, formatTelecallerDate } from '../../telecaller/utils/telecallerData.js'
import { logError } from '../../../utils/logger.js'
import AllLeadDetailsModal from '../components/AllLeadDetailsModal.jsx'
import AllLeadEditModal from '../components/AllLeadEditModal.jsx'
import { useAllLeadsData } from '../AllLeadsDataContext.jsx'
import { buildAllLeadRows, buildLeadTimeline, createLeadActivity, createLeadComment, getAllowedLeadStatuses, getLeadPermissions, removeLeadReferences, sortLeadComments } from '../utils/leadManagement.js'

const CURRENT_USER_ID = 'U007'

/** Render all lead records with role-aware edit, comment, transfer, and delete workflows in local state. @returns {JSX.Element} */
export default function AllLeadsPage() {
  const { leads, setLeads, followups, setFollowups, comments, setComments, assignments, setAssignments, transfers: transferHistory, setTransfers: setTransferHistory, activity, setActivity } = useAllLeadsData()
  const [selectedView, setSelectedView] = useState(null)
  const [selectedEdit, setSelectedEdit] = useState(null)
  const [selectedDelete, setSelectedDelete] = useState(null)
  const [selectedTransfer, setSelectedTransfer] = useState(null)
  const [transferError, setTransferError] = useState('')
  const [pageError, setPageError] = useState('')
  const [notice, setNotice] = useState('')
  const currentUser = findUser(CURRENT_USER_ID)
  const permissions = getLeadPermissions(currentUser.role)
  let tableRows = []
  let dataError = ''

  try {
    tableRows = buildAllLeadRows(leads, users)
  } catch (error) {
    logError(error, { filename: 'AllLeadsPage.jsx', functionName: 'buildAllLeadRows', context: 'Preparing All Leads table' })
    dataError = 'Lead data could not be prepared. Refresh and try again.'
  }

  /** Open lead details for the chosen table row. @param {object} row @returns {void} */
  function handleView(row) { setSelectedView(row) }
  /** Open the editor for a lead when the active role permits edits. @param {object} row @returns {void} */
  function handleEdit(row) { if (permissions.editAllFields || permissions.editStatus) setSelectedEdit(row.lead) }
  /** Open the delete confirmation when the active role permits deletion. @param {object} row @returns {void} */
  function handleDelete(row) { if (permissions.deleteLead) setSelectedDelete(row.lead) }
  /** Open the separate transfer confirmation for the selected lead. @param {object} lead @returns {void} */
  function handleTransfer(lead) { setTransferError(''); setSelectedTransfer(lead) }
  /** Save validated, role-permitted lead changes and record status/assignment/schedule events. @param {string} leadId @param {object} changes @returns {void} */
  function handleSaveLead(leadId, changes) {
    try {
      const oldLead = findLead(leads, leadId)
      if (!oldLead) throw new Error(`Lead ${leadId} is no longer available.`)
      const allowed = { ...changes }
      if (!permissions.editAllFields) {
        for (const field of ['fullName', 'phone', 'email', 'priority', 'interestedProgram', 'location', 'notes', 'followUpDate', 'followUpTime']) delete allowed[field]
      }
      if (!permissions.editSource) delete allowed.leadSource
      if (!permissions.editAssignment) delete allowed.assignedSalespersonId
      if (!permissions.editStatus) delete allowed.leadStatus
      if (allowed.leadStatus && allowed.leadStatus !== oldLead.leadStatus && !getAllowedLeadStatuses(currentUser.role).includes(allowed.leadStatus)) throw new Error('That status is not available for your role.')
      const nextLead = { ...oldLead, ...allowed }
      setLeads(updateLeadRecord(leads, leadId, nextLead))
      const today = formatTelecallerDate(new Date())
      const auditEntries = []
      if (oldLead.leadStatus !== nextLead.leadStatus) auditEntries.push(createLeadActivity({ leadId, title: 'Status changed', details: `${oldLead.leadStatus} → ${nextLead.leadStatus}`, user: currentUser }))
      if (oldLead.assignedSalespersonId !== nextLead.assignedSalespersonId) {
        const assignment = createAssignment({ leadId, fromUserId: oldLead.assignedSalespersonId, toUserId: nextLead.assignedSalespersonId, currentUser, date: today, assignments })
        setAssignments((current) => [...current, assignment])
        auditEntries.push(createLeadActivity({ leadId, title: 'Lead reassigned', details: `Assigned to ${findUser(nextLead.assignedSalespersonId).fullName}.`, user: currentUser }))
      }
      if (oldLead.followUpDate !== nextLead.followUpDate || oldLead.followUpTime !== nextLead.followUpTime) {
        setFollowups(updateFollowupSchedule(followups, nextLead, currentUser))
        auditEntries.push(createLeadActivity({ leadId, title: 'Follow-up rescheduled', details: nextLead.followUpDate ? `Scheduled for ${nextLead.followUpDate}${nextLead.followUpTime ? ` at ${nextLead.followUpTime}` : ''}.` : 'Follow-up schedule cleared.', user: currentUser }))
      }
      if (oldLead.fullName !== nextLead.fullName || oldLead.phone !== nextLead.phone || oldLead.email !== nextLead.email || oldLead.leadSource !== nextLead.leadSource || oldLead.priority !== nextLead.priority || oldLead.notes !== nextLead.notes) auditEntries.push(createLeadActivity({ leadId, title: 'Lead details updated', details: 'Contact or lead details were updated.', user: currentUser }))
      if (auditEntries.length) setActivity((current) => [...current, ...auditEntries])
      setSelectedEdit(null)
      setNotice('Lead changes saved for this session.')
    } catch (error) {
      logError(error, { filename: 'AllLeadsPage.jsx', functionName: 'handleSaveLead', context: 'Saving All Leads changes' })
      setPageError('The lead could not be saved. Check its details and try again.')
    }
  }
  /** Delete a lead and prune all dependent in-memory records to preserve referential consistency. @param {object} lead @returns {void} */
  function handleConfirmDelete(lead) {
    try {
      const remaining = removeLeadReferences({ leads, followups, comments, assignments, transfers: transferHistory, activity }, lead.leadId)
      setLeads(remaining.leads)
      setFollowups(remaining.followups)
      setComments(remaining.comments)
      setAssignments(remaining.assignments)
      setTransferHistory(remaining.transfers)
      setActivity(remaining.activity)
      setSelectedDelete(null)
      setSelectedView(null)
      setNotice(`${lead.fullName} and its related session records were removed.`)
    } catch (error) {
      logError(error, { filename: 'AllLeadsPage.jsx', functionName: 'handleConfirmDelete', context: 'Deleting lead and related records' })
      setPageError('The lead could not be removed. Please try again.')
    }
  }
  /** Transfer an eligible lead to an active Counsellor and record immutable audit history. @param {string} destinationUserId @returns {void} */
  function handleConfirmTransfer(destinationUserId) {
    try {
      const lead = findLead(leads, selectedTransfer.leadId)
      const result = createLeadTransfer({ lead, destinationUser: findUser(destinationUserId), users, transferHistory })
      const transferEntry = { ...result.transfer, transferredByUserId: currentUser.userId }
      setLeads(updateLeadRecord(leads, lead.leadId, result.lead))
      setFollowups(reassignOpenFollowups(followups, lead.leadId, destinationUserId))
      setTransferHistory((current) => [...current, transferEntry])
      setSelectedTransfer(null)
      setNotice(`Lead transferred to ${findUser(destinationUserId).fullName} and marked Walked-in.`)
    } catch (error) {
      logError(error, { filename: 'AllLeadsPage.jsx', functionName: 'handleConfirmTransfer', context: 'Transferring All Leads record' })
      setTransferError(error instanceof Error ? error.message : 'The transfer could not be completed.')
    }
  }
  /** Add a validated comment under the active staff identity and include it in recent activity. @param {string} leadId @param {string} text @returns {{valid: boolean, error: string}} */
  function handleAddComment(leadId, text) {
    try {
      if (!permissions.addComment) return { valid: false, error: 'Your role cannot add comments.' }
      const result = createLeadComment({ leadId, text, user: currentUser, comments })
      if (!result.valid) return { valid: false, error: result.error }
      setComments((current) => [...current, result.comment])
      setActivity((current) => [...current, { ...createLeadActivity({ leadId, title: 'Comment added', details: result.comment.commentText, user: currentUser }), eventId: result.comment.commentId, eventDate: result.comment.createdDate, eventTime: result.comment.createdTime }])
      return { valid: true, error: '' }
    } catch (error) {
      logError(error, { filename: 'AllLeadsPage.jsx', functionName: 'handleAddComment', context: 'Adding lead comment' })
      return { valid: false, error: 'The comment could not be added. Please try again.' }
    }
  }
  /** Dismiss the temporary operation notice. @returns {void} */
  function dismissNotice() { setNotice('') }
  /** Close the selected view dialog. @returns {void} */
  function closeView() { setSelectedView(null) }
  /** Close the selected edit dialog. @returns {void} */
  function closeEdit() { setSelectedEdit(null) }
  /** Close the delete confirmation. @returns {void} */
  function closeDelete() { setSelectedDelete(null) }
  /** Close transfer confirmation and discard its prior inline error. @returns {void} */
  function closeTransfer() { setSelectedTransfer(null); setTransferError('') }
  /** Move from lead details to its editor. @returns {void} */
  function editViewedLead() { if (selectedView) setSelectedEdit(findRow(selectedView.lead.leadId, tableRows)?.lead || selectedView.lead); setSelectedView(null) }
  /** Resolve a row by lead ID for the selected details context. @param {string} leadId @param {Array} rows @returns {object|null} */
  function findRow(leadId, rows) { for (const row of rows) if (row.lead.leadId === leadId) return row; return null }
  /** Build author and role details for one lead's chronologically ordered comments. @param {object|null} row @returns {Array} */
  function commentsForLead(row) {
    if (!row) return []
    const selected = []
    for (const comment of comments) if (comment.leadId === row.lead.leadId) selected.push({ ...comment, authorName: findUser(comment.userId)?.fullName || 'Innovex staff', authorRole: findUser(comment.userId)?.role || 'Staff' })
    return sortLeadComments(selected)
  }
  /** Build timeline details for the selected lead from existing and session records. @param {object|null} row @returns {Array} */
  function timelineForLead(row) {
    if (!row) return []
    return buildLeadTimeline({ lead: row.lead, users, comments, followups, assignments, transfers: transferHistory, activity })
  }
  /** Identify active Counsellor users that can receive an eligible transfer. @param {object} user @returns {boolean} */
  function isActiveCounsellor(user) { return user.role === 'Counsellor' && user.active }
  const counsellors = users.filter(isActiveCounsellor)
  const selectedViewRow = selectedView ? findRow(selectedView.lead.leadId, tableRows) : null

  return <>
    <PageHeader title="All Leads" />
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-slate-500">Search and manage the complete Innovex lead register.</p><span className="rounded-full bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-700">Viewing as {currentUser.fullName} · {currentUser.role}</span></div>
    {notice && <div role="status" className="mb-4 flex items-center justify-between rounded-lg border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><span>{notice}</span><button type="button" onClick={dismissNotice} aria-label="Dismiss notice">×</button></div>}
    {(pageError || dataError) && <Card className="mb-4 p-4"><p role="alert" className="text-sm text-rose-700">{pageError || dataError}</p></Card>}
    <LeadTable mode="all" rows={tableRows} users={users} transferHistory={transferHistory} permissions={{ canEdit: permissions.editAllFields || permissions.editStatus, canDelete: permissions.deleteLead, canTransfer: permissions.transferLead }} onView={handleView} onEdit={handleEdit} onDelete={handleDelete} onTransfer={handleTransfer} />
    <AllLeadDetailsModal lead={selectedViewRow?.lead || null} user={selectedViewRow?.user || null} comments={commentsForLead(selectedViewRow)} timeline={timelineForLead(selectedViewRow)} permissions={{ ...permissions, canEdit: permissions.editAllFields || permissions.editStatus }} onClose={closeView} onEdit={editViewedLead} onAddComment={handleAddComment} />
    <AllLeadEditModal key={selectedEdit?.leadId || 'closed'} lead={selectedEdit} leads={leads} users={users} permissions={permissions} onClose={closeEdit} onSave={handleSaveLead} />
    <DeleteLeadModal lead={permissions.deleteLead ? selectedDelete : null} onClose={closeDelete} onConfirm={handleConfirmDelete} />
    <TransferLeadModal lead={selectedTransfer} counsellors={counsellors} error={transferError} onClose={closeTransfer} onConfirm={handleConfirmTransfer} />
  </>
}

/** Find one staff member by ID. @param {string} userId @returns {object|null} */
function findUser(userId) { for (const user of users) if (user.userId === userId) return user; return null }
/** Find the selected lead by ID. @param {Array} records @param {string} leadId @returns {object|null} */
function findLead(records, leadId) { for (const lead of records) if (lead.leadId === leadId) return lead; return null }
/** Return a copied leads array with the selected record replaced. @param {Array} records @param {string} leadId @param {object} nextLead @returns {Array} */
function updateLeadRecord(records, leadId, nextLead) {
  /** Replace only the requested lead in a copied collection. @param {object} lead @returns {object} */
  function replaceLead(lead) { return lead.leadId === leadId ? nextLead : lead }
  return records.map(replaceLead)
}
/** Create the next unique assignment history row with the current actor and date. @param {object} options @returns {object} */
function createAssignment({ leadId, fromUserId, toUserId, currentUser, date, assignments }) {
  let highest = 0
  for (const item of assignments) { const match = /^A-LOCAL-(\d+)$/.exec(item.assignmentId); if (match) highest = Math.max(highest, Number(match[1])) }
  return { assignmentId: `A-LOCAL-${String(highest + 1).padStart(4, '0')}`, leadId, assignedFromUserId: fromUserId, assignedToUserId: toUserId, assignedByUserId: currentUser.userId, assignmentDate: date, reason: 'Reassigned from All Leads.' }
}
/** Synchronize the lead schedule into an unfinished follow-up or add one when newly scheduled. @param {Array} records @param {object} lead @param {object} currentUser @returns {Array} */
function updateFollowupSchedule(records, lead, currentUser) {
  let updated = false
  const next = []
  for (const item of records) {
    if (item.leadId === lead.leadId && item.status !== 'Completed' && !updated && lead.followUpDate) {
      next.push({ ...item, followUpDate: lead.followUpDate, followUpTime: lead.followUpTime || '', assignedUserId: lead.assignedSalespersonId, status: 'Pending' }); updated = true
    } else if (!(item.leadId === lead.leadId && item.status !== 'Completed' && !lead.followUpDate)) next.push(item)
  }
  if (lead.followUpDate && !updated) next.push({ followUpId: `F-LOCAL-${lead.leadId}`, leadId: lead.leadId, assignedUserId: lead.assignedSalespersonId || currentUser.userId, followUpDate: lead.followUpDate, followUpTime: lead.followUpTime || '', status: 'Pending', notes: 'Scheduled from All Leads.' })
  return next
}

/** Reassign unfinished follow-ups to the Counsellor who received the lead. @param {Array} records @param {string} leadId @param {string} destinationUserId @returns {Array} */
function reassignOpenFollowups(records, leadId, destinationUserId) {
  /** Keep completed records and unrelated schedules unchanged while moving active work. @param {object} item @returns {object} */
  function reassignFollowup(item) {
    return item.leadId === leadId && item.status !== 'Completed' ? { ...item, assignedUserId: destinationUserId } : item
  }
  return records.map(reassignFollowup)
}
