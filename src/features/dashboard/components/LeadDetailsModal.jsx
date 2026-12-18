import { Phone, X } from 'lucide-react'
import Button from '../../../components/common/Button.jsx'
import Modal from '../../../components/common/Modal.jsx'
import { displayLeadStatus } from '../../../utils/leadStatus.js'

/** Render one label/value pair in the lead detail definition list. @param {{label: string, value: string}} props @returns {JSX.Element} */
function LeadDetail({ label, value }) {
  return <div><dt className="text-xs font-medium uppercase tracking-wide text-slate-400">{label}</dt><dd className="mt-1 text-sm text-slate-700">{value || 'Not provided'}</dd></div>
}

/** Show lead contact, assignment, comments, and follow-up/transfer history in a details dialog. @param {{lead: object|null, user: object|null, followups?: Array, comments?: Array, transferHistory?: Array, onClose: Function}} props @returns {JSX.Element|null} */
export default function LeadDetailsModal({ lead, user, followups = [], comments = [], transferHistory = [], onClose }) {
  if (!lead) return null

  /** Render a compact line from the lead's follow-up history. @param {object} followup @returns {JSX.Element} */
  function renderFollowup(followup) {
    return <li key={followup.followUpId} className="flex justify-between gap-3 text-xs text-slate-600"><span>{followup.followUpDate} at {followup.followUpTime}</span><span className="font-medium">{followup.status}</span></li>
  }
  /** Render one timestamped lead comment with its author. @param {object} comment @returns {JSX.Element} */
  function renderComment(comment) {
    return <li key={comment.commentId} className="rounded-lg bg-slate-50 p-3"><div className="flex flex-wrap justify-between gap-2 text-xs"><span className="font-semibold text-slate-700">{comment.authorName || 'Innovex staff'}</span><time className="text-slate-400">{comment.createdDate} {comment.createdTime}</time></div><p className="mt-1.5 text-sm leading-5 text-slate-600">{comment.commentText}</p></li>
  }
  /** Render one counselor transfer with source, destination, and local time. @param {object} transfer @returns {JSX.Element} */
  function renderTransfer(transfer) {
    return <li key={transfer.transferId} className="flex flex-wrap justify-between gap-2 text-xs text-slate-600"><span>{transfer.sourceUserName || 'Telecaller'} to {transfer.destinationUserName || transfer.destinationRole}</span><time>{transfer.transferDate} {transfer.transferTime}</time></li>
  }

  return <Modal open onClose={onClose} title="Lead details" contentClassName="max-w-3xl max-h-[90vh] overflow-y-auto">
    <div className="-mt-2 mb-5 flex items-start justify-between"><div><p className="font-mono text-xs text-slate-500">{lead.leadId}</p><h3 className="mt-1 text-xl font-semibold text-slate-900">{lead.fullName}</h3></div><button type="button" onClick={onClose} aria-label="Close lead details" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><X size={18} /></button></div>
    <dl className="grid grid-cols-1 gap-4 border-y border-slate-100 py-5 sm:grid-cols-2"><LeadDetail label="Phone" value={lead.phone} /><LeadDetail label="Email" value={lead.email} /><LeadDetail label="Status" value={displayLeadStatus(lead.leadStatus)} /><LeadDetail label="Priority" value={lead.priority} /><LeadDetail label="Interested program" value={lead.interestedProgram} /><LeadDetail label="Location" value={lead.location} /><LeadDetail label="Lead source" value={lead.leadSource} /><LeadDetail label="Assigned salesperson" value={user?.fullName || 'Unassigned'} /></dl>
    <div className="mt-4"><p className="text-xs font-medium uppercase tracking-wide text-slate-400">Notes</p><p className="mt-1 text-sm leading-6 text-slate-600">{lead.notes || 'No notes have been added.'}</p></div>
    {comments.length > 0 && <section className="mt-5"><h4 className="text-sm font-semibold text-slate-700">Comments</h4><ul className="mt-2 space-y-2">{comments.map(renderComment)}</ul></section>}
    <div className="mt-5 rounded-lg bg-slate-50 p-3"><p className="text-sm font-semibold text-slate-700">Follow-up history <span className="ml-1 text-slate-400">({followups.length})</span></p>{followups.length ? <ul className="mt-2 space-y-1.5">{followups.map(renderFollowup)}</ul> : <p className="mt-1 text-xs text-slate-500">No follow-ups recorded.</p>}</div>
    {transferHistory.length > 0 && <section className="mt-4"><h4 className="text-sm font-semibold text-slate-700">Transfer history</h4><ul className="mt-2 space-y-2">{transferHistory.map(renderTransfer)}</ul></section>}
    <div className="mt-5 flex justify-end gap-2"><a href={`tel:${lead.phone.replace(/[^+\d]/g, '')}`} className="inline-flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-700 hover:bg-emerald-100"><Phone size={15} />Call lead</a><Button onClick={onClose}>Close</Button></div>
  </Modal>
}
