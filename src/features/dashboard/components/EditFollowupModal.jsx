import { useState } from 'react'
import Button from '../../../components/common/Button.jsx'
import Input from '../../../components/common/Input.jsx'
import Modal from '../../../components/common/Modal.jsx'

/** Create the initial editor draft from the row selected by the dashboard. @param {object|null} row @returns {object|null} */
function createFollowupDraft(row) {
  return row ? { followUpDate: row.followUpDate, followUpTime: row.followUpTime, assignedUserId: row.assignedUserId } : null
}

/** Edit a follow-up's local date, time, and telecaller assignment without changing mock JSON. @param {{row: object|null, users: Array, onClose: Function, onSave: Function}} props @returns {JSX.Element|null} */
export default function EditFollowupModal({ row, users, onClose, onSave }) {
  /** Lazily initialize this editor instance from its selected row. @returns {object|null} */
  function initializeDraft() { return createFollowupDraft(row) }
  const [draft, setDraft] = useState(initializeDraft)

  /** Update one field in the edit form draft. @param {string} key @param {string} value @returns {void} */
  function handleChange(key, value) {
    setDraft({ ...draft, [key]: value })
  }
  /** Update the scheduled date from its form input. @param {Event} event @returns {void} */
  function handleDateChange(event) { handleChange('followUpDate', event.target.value) }
  /** Update the scheduled time from its form input. @param {Event} event @returns {void} */
  function handleTimeChange(event) { handleChange('followUpTime', event.target.value) }
  /** Update the assigned telecaller from the select control. @param {Event} event @returns {void} */
  function handleAssigneeChange(event) { handleChange('assignedUserId', event.target.value) }
  /** Save the validated draft through the parent page's in-memory override handler. @param {SubmitEvent} event @returns {void} */
  function handleSubmit(event) {
    event.preventDefault()
    if (!row || !draft?.followUpDate || !draft?.followUpTime || !draft?.assignedUserId) return
    onSave(row, draft)
  }

  if (!row || !draft) return null
  /** Keep only active telecallers available for assignment. @param {object} user @returns {boolean} */
  function isActiveTelecaller(user) { return user.role === 'Telecaller' && user.active }
  const telecallers = users.filter(isActiveTelecaller)
  /** Render one active telecaller option in the assignment selector. @param {object} user @returns {JSX.Element} */
  function renderTelecaller(user) {
    return <option key={user.userId} value={user.userId}>{user.fullName}</option>
  }

  return <Modal open onClose={onClose} title="Edit follow-up">
    <p className="-mt-2 mb-5 text-sm text-slate-500">{row.lead.fullName} <span className="font-mono text-xs">({row.lead.leadId})</span></p>
    <form onSubmit={handleSubmit} className="space-y-4">
      <label className="block text-sm font-medium text-slate-700">Follow-up date<Input required type="date" value={draft.followUpDate} onChange={handleDateChange} className="mt-1.5" /></label>
      <label className="block text-sm font-medium text-slate-700">Follow-up time<Input required type="time" value={draft.followUpTime} onChange={handleTimeChange} className="mt-1.5" /></label>
      <label className="block text-sm font-medium text-slate-700">Assigned salesperson<select required value={draft.assignedUserId} onChange={handleAssigneeChange} className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100">{telecallers.map(renderTelecaller)}</select></label>
      <div className="flex justify-end gap-2 pt-2"><Button type="button" onClick={onClose}>Cancel</Button><Button type="submit" variant="primary">Save changes</Button></div>
    </form>
  </Modal>
}
