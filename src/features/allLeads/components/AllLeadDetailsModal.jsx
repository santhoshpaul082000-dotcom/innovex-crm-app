import { useState } from 'react'
import { Phone, Pencil, X } from 'lucide-react'
import Button from '../../../components/common/Button.jsx'
import Modal from '../../../components/common/Modal.jsx'
import { displayLeadStatus } from '../../../utils/leadStatus.js'

const PIPELINE = ['New Lead', 'Walked-in', 'Registration', 'Closed']

/** Show detailed lead context, pipeline progress, comments, audit activity, and quick actions. @param {{lead: object|null, user: object|null, comments: Array, timeline: Array, permissions: object, onClose: Function, onEdit: Function, onAddComment: Function}} props @returns {JSX.Element|null} */
export default function AllLeadDetailsModal({ lead, user, comments, timeline, permissions, onClose, onEdit, onAddComment, counselling = false }) {
  const [commentText, setCommentText] = useState('')
  const [commentError, setCommentError] = useState('')
  const [commentNotice, setCommentNotice] = useState('')
  const stageIndex = lead ? PIPELINE.indexOf(displayLeadStatus(lead.leadStatus)) : -1
  const currentStage = displayLeadStatus(lead?.leadStatus) === 'Follow-up' ? 0 : stageIndex
  /** Submit a comment through the page's validated state operation. @param {SubmitEvent} event @returns {void} */
  function handleCommentSubmit(event) {
    event.preventDefault()
    const result = onAddComment(lead.leadId, commentText)
    if (!result.valid) { setCommentError(result.error); return }
    setCommentText('')
    setCommentError('')
    setCommentNotice('Comment added.')
  }
  /** Read the comment text field. @param {Event} event @returns {void} */
  function handleCommentChange(event) { setCommentText(event.target.value); setCommentError(''); setCommentNotice('') }
  /** Render one pipeline step and its progress state. @param {string} stage @param {number} index @returns {JSX.Element} */
  function renderPipelineStage(stage, index) {
    const reached = currentStage >= index
    return <li key={stage} className="flex min-w-0 flex-1 items-center gap-2"><span className={`grid size-7 shrink-0 place-items-center rounded-full text-xs font-semibold ${reached ? 'bg-indigo-700 text-white' : 'bg-slate-100 text-slate-400'}`}>{index + 1}</span><span className={`text-xs ${reached ? 'font-semibold text-indigo-800' : 'text-slate-400'}`}>{stage}</span></li>
  }
  /** Render a chronological comment with author role and local timestamp. @param {object} comment @returns {JSX.Element} */
  function renderComment(comment) {
    return <li key={comment.commentId} className="rounded-lg bg-slate-50 p-3"><div className="flex flex-wrap justify-between gap-2 text-xs"><span className="font-semibold text-slate-700">{comment.authorName} <span className="font-normal text-slate-400">· {comment.authorRole}</span></span><time className="text-slate-400">{comment.createdDate} {comment.createdTime}</time></div><p className="mt-1.5 text-sm text-slate-600">{comment.commentText}</p></li>
  }
  /** Render one audit event with staff, event detail, and timestamp. @param {object} event @returns {JSX.Element} */
  function renderTimelineEvent(event) {
    return <li key={event.eventId} title={event.historyId || event.eventId} className="relative border-l border-indigo-100 pb-4 pl-4 last:border-transparent"><span className="absolute -left-1 top-1 size-2 rounded-full bg-indigo-400" /><p className="text-sm font-medium text-slate-700">{event.title}</p><p className="mt-0.5 text-xs leading-5 text-slate-500">{event.details}</p><p className="mt-1 text-[11px] text-slate-400">{event.userName}{event.userRole ? ` · ${event.userRole}` : ''}{event.performedByUserId ? ` (${event.performedByUserId})` : ''} · {event.eventDate} {event.eventTime}</p></li>
  }
  if (!lead) return null

  return <Modal open onClose={onClose} title="Lead details" contentClassName="max-w-3xl max-h-[90vh] overflow-y-auto">
    <div className="-mt-2 mb-5 flex items-start justify-between"><div><p className="font-mono text-xs text-slate-500">{lead.leadId}</p><h3 className="mt-1 text-xl font-semibold text-slate-900">{lead.fullName}</h3></div><button type="button" onClick={onClose} aria-label="Close lead details" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><X size={18} /></button></div>
    <dl className="grid grid-cols-1 gap-4 border-y border-slate-100 py-5 sm:grid-cols-2">{[["Phone", lead.phone], ["Email", lead.email], ["Source", lead.leadSource], ["Status", displayLeadStatus(lead.leadStatus)], ["Priority", lead.priority], ["Assigned salesperson", user?.fullName], ["Created", lead.createdDate], ["Follow-up", `${lead.followUpDate || 'Not scheduled'}${lead.followUpTime ? ` · ${lead.followUpTime}` : ''}`], ["Program", lead.interestedProgram], ["Location", lead.location]].map(renderDetail)}</dl>
    <section className="mt-5"><h4 className="text-sm font-semibold text-slate-700">Pipeline progress</h4><ol className="mt-3 flex flex-wrap gap-y-3">{PIPELINE.map(renderPipelineStage)}</ol></section>
    <p className="mt-4 text-sm leading-6 text-slate-600">{lead.notes || 'No additional notes.'}</p>
    {counselling && <section className="mt-5 rounded-xl border border-indigo-100 bg-indigo-50/60 p-4"><h4 className="text-sm font-semibold text-indigo-900">Counselling record</h4><dl className="mt-3 grid gap-3 sm:grid-cols-2"><div><dt className="text-xs font-medium text-indigo-700">Outcome</dt><dd className="mt-1 text-sm text-slate-700">{lead.counsellingOutcome || 'In progress'}</dd></div><div><dt className="text-xs font-medium text-indigo-700">Counselling remarks</dt><dd className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{lead.counsellingRemarks || 'No counselling remarks recorded.'}</dd></div><div className="sm:col-span-2"><dt className="text-xs font-medium text-indigo-700">Student requirements</dt><dd className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{lead.studentRequirements || 'No student requirements recorded.'}</dd></div></dl></section>}
    <section className="mt-5"><h4 className="text-sm font-semibold text-slate-700">Comments</h4>{comments.length ? <ol className="mt-2 max-h-48 space-y-2 overflow-y-auto">{comments.map(renderComment)}</ol> : <p className="mt-2 text-sm text-slate-400">No comments yet.</p>}
      {permissions.addComment && <form onSubmit={handleCommentSubmit} className="mt-3 space-y-2"><label htmlFor="lead-comment" className="sr-only">Add a comment</label><textarea id="lead-comment" maxLength={1000} value={commentText} onChange={handleCommentChange} rows={2} placeholder="Add a comment..." className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100" />{commentError && <p role="alert" className="text-xs text-rose-700">{commentError}</p>}{commentNotice && <p role="status" className="text-xs text-emerald-700">{commentNotice}</p>}<div className="flex justify-end"><Button type="submit" variant="primary">Add comment</Button></div></form>}
    </section>
    <section className="mt-5"><h4 className="text-sm font-semibold text-slate-700">Recent activity</h4>{timeline.length ? <ol className="mt-3 max-h-56 overflow-y-auto pl-1">{timeline.map(renderTimelineEvent)}</ol> : <p className="mt-2 text-sm text-slate-400">No activity recorded.</p>}</section>
    <div className="mt-5 flex flex-wrap justify-end gap-2"><a href={`tel:${lead.phone.replace(/[^+\d]/g, '')}`} className="inline-flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-700 hover:bg-emerald-100"><Phone size={15} />Call</a>{permissions.canEdit && <Button onClick={onEdit}><Pencil size={15} />Edit lead</Button>}<Button onClick={onClose}>Close</Button></div>
  </Modal>

  /** Render one lead detail field. @param {string[]} detail @returns {JSX.Element} */
  function renderDetail([label, value]) { return <div key={label}><dt className="text-xs font-medium uppercase tracking-wide text-slate-400">{label}</dt><dd className="mt-1 text-sm text-slate-700">{value || 'Not provided'}</dd></div> }
}
