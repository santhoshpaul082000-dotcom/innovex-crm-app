import { useState } from 'react'
import { Upload } from 'lucide-react'
import Button from '../../../components/common/Button.jsx'
import Card from '../../../components/common/Card.jsx'
import PageHeader from '../../../components/common/PageHeader.jsx'
import { logError } from '../../../utils/logger.js'
import { comments as allComments, users as staff } from '../../../utils/mockData.js'
import LeadDetailsModal from '../../dashboard/components/LeadDetailsModal.jsx'
import DeleteLeadModal from '../components/DeleteLeadModal.jsx'
import ImportOutboundModal from '../components/ImportOutboundModal.jsx'
import LeadEditModal from '../components/LeadEditModal.jsx'
import LeadTable from '../components/LeadTable.jsx'
import TransferLeadModal from '../components/TransferLeadModal.jsx'
import { useTelecallerData } from '../TelecallerDataContext.jsx'
import { buildFollowupRows, buildLeadRows, formatTelecallerDate } from '../utils/telecallerData.js'

const PAGE_DETAILS = {
  inbound: { title: 'Inbound Leads', description: 'Review and manage incoming lead enquiries.' },
  outbound: { title: 'Outbound Leads', description: 'Manage outbound prospects and import a prepared contact list.' },
  'follow-up': { title: 'Follow-up Leads', description: 'Review scheduled, completed, and overdue follow-up activity.' },
}

/** Build the mode-specific table records from current frontend state and mock staff data. @param {{mode: string, leads: Array, followups: Array}} options @returns {Array} */
function buildRowsForMode({ mode, leads, followups }) {
  try {
    const today = formatTelecallerDate(new Date())
    if (mode === 'follow-up') {
      const allRows = buildFollowupRows(followups, leads, staff, today)
      /** Keep follow-ups assigned to telecallers in the Telecaller workspace. @param {object} row @returns {boolean} */
      function isTelecallerFollowup(row) { return row.user.role === 'Telecaller' }
      return { rows: allRows.filter(isTelecallerFollowup), error: '' }
    }
    const source = mode === 'inbound' ? 'Inbound' : 'Outbound'
    const selectedLeads = []
    for (const lead of leads) if (lead.leadSource === source) selectedLeads.push(lead)
    return { rows: buildLeadRows(selectedLeads, staff), error: '' }
  } catch (error) {
    logError(error, { filename: 'LeadManagementPage.jsx', functionName: 'buildRowsForMode', context: `Preparing ${mode} lead table` })
    return { rows: [], error: 'Lead data could not be prepared. Refresh and try again.' }
  }
}

/** Find a staff display name from its stable user ID. @param {string} userId @returns {string} */
function findStaffName(userId) {
  for (const user of staff) if (user.userId === userId) return user.fullName
  return 'Innovex staff'
}

/** Render a mode-specific Telecaller page with local actions, history, and import tools. @param {{mode: 'inbound'|'outbound'|'follow-up'}} props @returns {JSX.Element} */
export default function LeadManagementPage({ mode }) {
  const { leads, followups, transferHistory, updateLead, deleteLead, addOutboundLeads, transferLead } = useTelecallerData()
  const [selectedView, setSelectedView] = useState(null)
  const [selectedEdit, setSelectedEdit] = useState(null)
  const [selectedDelete, setSelectedDelete] = useState(null)
  const [selectedTransfer, setSelectedTransfer] = useState(null)
  const [importOpen, setImportOpen] = useState(false)
  const [transferError, setTransferError] = useState('')
  const [pageError, setPageError] = useState('')
  const [notice, setNotice] = useState('')
  const details = PAGE_DETAILS[mode]
  const pageData = buildRowsForMode({ mode, leads, followups })
  const rows = pageData.rows

  /** Open the shared lead details modal for the chosen table row. @param {object} row @returns {void} */
  function handleView(row) { setSelectedView(row) }
  /** Open the permitted lead editor for the chosen table row. @param {object} row @returns {void} */
  function handleEdit(row) {
    const leadDraft = row.followup ? { ...row.lead, followUpDate: row.followup.followUpDate, followUpTime: row.followup.followUpTime } : row.lead
    setSelectedEdit(leadDraft)
  }
  /** Open a confirmation dialog for deleting the selected lead. @param {object} row @returns {void} */
  function handleDelete(row) { setSelectedDelete(row.lead) }
  /** Open a separate transfer confirmation for an eligible lead. @param {object} lead @returns {void} */
  function handleOpenTransfer(lead) { setTransferError(''); setSelectedTransfer(lead) }
  /** Save validated lead values through frontend state and log unexpected failures. @param {string} leadId @param {object} changes @returns {void} */
  function handleSaveLead(leadId, changes) {
    try { updateLead(leadId, changes); setSelectedEdit(null); setNotice('Lead details saved for this session.') }
    catch (error) { logError(error, { filename: 'LeadManagementPage.jsx', functionName: 'handleSaveLead', context: 'Saving telecaller lead details' }); setPageError('The lead could not be saved. Please try again.') }
  }
  /** Delete the confirmed lead and associated follow-up rows from this in-memory session. @param {object} lead @returns {void} */
  function handleConfirmDelete(lead) {
    try { deleteLead(lead.leadId); setSelectedDelete(null); setNotice(`${lead.fullName} was removed from this session.`) }
    catch (error) { logError(error, { filename: 'LeadManagementPage.jsx', functionName: 'handleConfirmDelete', context: 'Deleting telecaller lead' }); setPageError('The lead could not be deleted. Please try again.') }
  }
  /** Run the validated counsellor transfer and announce success or retain a helpful modal error. @param {string} destinationUserId @returns {void} */
  function handleConfirmTransfer(destinationUserId) {
    try {
      const historyEntry = transferLead(selectedTransfer.leadId, destinationUserId)
      setSelectedTransfer(null)
      setTransferError('')
      setNotice(`Lead transferred to ${findStaffName(historyEntry.destinationUserId)} and marked Walked-in.`)
    } catch (error) {
      logError(error, { filename: 'LeadManagementPage.jsx', functionName: 'handleConfirmTransfer', context: 'Transferring telecaller lead to counsellor' })
      setTransferError(error instanceof Error ? error.message : 'The transfer could not be completed.')
    }
  }
  /** Add valid outbound imports to the shared in-memory leads collection. @param {Array<object>} records @returns {number} */
  function handleImportLeads(records) {
    const count = addOutboundLeads(records)
    setNotice(`${count} outbound ${count === 1 ? 'lead was' : 'leads were'} imported for this session.`)
    return count
  }
  /** Close the selected lead details modal. @returns {void} */
  function closeView() { setSelectedView(null) }
  /** Close the lead edit modal. @returns {void} */
  function closeEdit() { setSelectedEdit(null) }
  /** Close the lead delete confirmation. @returns {void} */
  function closeDelete() { setSelectedDelete(null) }
  /** Close the transfer confirmation and clear its previous error. @returns {void} */
  function closeTransfer() { setSelectedTransfer(null); setTransferError('') }
  /** Find comments for the selected lead and attach their author display names. @param {object|null} row @returns {Array} */
  function commentsForRow(row) {
    if (!row) return []
    const matches = []
    for (const comment of allComments) if (comment.leadId === row.lead.leadId) matches.push({ ...comment, authorName: findStaffName(comment.userId) })
    return matches
  }
  /** Find follow-up history for the selected lead from current in-memory state. @param {object|null} row @returns {Array} */
  function historyForRow(row) {
    if (!row) return []
    const matches = []
    for (const item of followups) if (item.leadId === row.lead.leadId) matches.push(item)
    return matches
  }
  /** Attach source/destination staff names to a lead's transfer history. @param {object|null} row @returns {Array} */
  function transfersForRow(row) {
    if (!row) return []
    const matches = []
    for (const item of transferHistory) {
      if (item.leadId === row.lead.leadId) matches.push({ ...item, sourceUserName: findStaffName(item.sourceUserId), destinationUserName: findStaffName(item.destinationUserId) })
    }
    return matches
  }
  /** Keep active recipients with the Counsellor role. @param {object} user @returns {boolean} */
  function isActiveCounsellor(user) { return user.role === 'Counsellor' && user.active }
  const counsellors = staff.filter(isActiveCounsellor)

  return <>
    <PageHeader title={details.title} />
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-slate-500">{details.description}</p>{mode === 'outbound' && <Button variant="primary" onClick={openImport}><Upload size={16} />Import CSV / Excel</Button>}</div>
    {notice && <div role="status" className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900 shadow-xs dark:border-emerald-700/60 dark:bg-emerald-900/40 dark:text-white"><span>{notice}</span><button type="button" onClick={dismissNotice} aria-label="Dismiss notice" className="rounded-md px-1.5 py-0.5 text-base leading-none opacity-75 transition hover:bg-emerald-200/50 hover:opacity-100 dark:hover:bg-emerald-800/60">×</button></div>}
    {(pageError || pageData.error) && <Card className="mb-4 p-4"><p role="alert" className="text-sm text-rose-700">{pageError || pageData.error}</p></Card>}
    <LeadTable mode={mode} rows={rows} users={staff} transferHistory={transferHistory} pendingFollowups={followups} onView={handleView} onEdit={handleEdit} onDelete={handleDelete} onTransfer={handleOpenTransfer} />
    <LeadDetailsModal lead={selectedView?.lead || null} user={selectedView?.user || null} followups={historyForRow(selectedView)} comments={commentsForRow(selectedView)} transferHistory={transfersForRow(selectedView)} onClose={closeView} />
    <LeadEditModal key={selectedEdit?.leadId || 'closed'} lead={selectedEdit} leads={leads} onClose={closeEdit} onSave={handleSaveLead} />
    <DeleteLeadModal lead={selectedDelete} onClose={closeDelete} onConfirm={handleConfirmDelete} />
    <TransferLeadModal lead={selectedTransfer} counsellors={counsellors} error={transferError} onClose={closeTransfer} onConfirm={handleConfirmTransfer} />
    {mode === 'outbound' && <ImportOutboundModal open={importOpen} existingLeads={leads} onClose={closeImport} onImport={handleImportLeads} />}
  </>

  /** Open the local import preview dialog. @returns {void} */
  function openImport() { setImportOpen(true) }
  /** Close the import preview dialog. @returns {void} */
  function closeImport() { setImportOpen(false) }
  /** Dismiss a workflow success message. @returns {void} */
  function dismissNotice() { setNotice('') }
}
