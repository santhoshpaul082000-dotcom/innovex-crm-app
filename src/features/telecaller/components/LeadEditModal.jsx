import { useState } from 'react'
import Button from '../../../components/common/Button.jsx'
import Input from '../../../components/common/Input.jsx'
import Modal from '../../../components/common/Modal.jsx'
import { normalizePhoneNumber, validateLeadDraft } from '../utils/telecallerData.js'
import { displayLeadStatus } from '../../../utils/leadStatus.js'

/** Build a controlled form draft from a lead's editable CRM fields. @param {object|null} lead @returns {object|null} */
function createLeadDraft(lead) {
  if (!lead) return null
  return {
    fullName: lead.fullName || '', phone: lead.phone || '', email: lead.email || '', priority: lead.priority || 'Medium',
    interestedProgram: lead.interestedProgram || '', location: lead.location || '', notes: lead.notes || '',
    followUpDate: lead.followUpDate || '', followUpTime: lead.followUpTime || '',
  }
}

/** Edit permitted lead details and follow-up schedule with validation and duplicate-phone checks. @param {{lead: object|null, leads: Array, onClose: Function, onSave: Function}} props @returns {JSX.Element|null} */
export default function LeadEditModal({ lead, leads, onClose, onSave }) {
  /** Initialize this keyed editor instance from the selected lead. @returns {object|null} */
  function initializeDraft() { return createLeadDraft(lead) }
  const [draft, setDraft] = useState(initializeDraft)
  const [errors, setErrors] = useState([])

  /** Update one controlled lead field and clear stale validation messages. @param {string} key @param {string} value @returns {void} */
  function handleChange(key, value) {
    setDraft({ ...draft, [key]: value })
    setErrors([])
  }
  /** Save valid fields and normalize the phone before updating local application state. @param {SubmitEvent} event @returns {void} */
  function handleSubmit(event) {
    event.preventDefault()
    if (!lead || !draft) return
    const validation = validateLeadDraft(draft, lead, leads)
    if (!validation.valid) { setErrors(validation.errors); return }
    onSave(lead.leadId, { ...draft, fullName: draft.fullName.trim(), phone: normalizePhoneNumber(draft.phone), email: draft.email.trim() })
  }
  /** Update the lead name from its text field. @param {Event} event @returns {void} */
  function handleNameChange(event) { handleChange('fullName', event.target.value) }
  /** Update the lead phone from its tel field. @param {Event} event @returns {void} */
  function handlePhoneChange(event) { handleChange('phone', event.target.value) }
  /** Update the lead email from its email field. @param {Event} event @returns {void} */
  function handleEmailChange(event) { handleChange('email', event.target.value) }
  /** Update the selected priority. @param {Event} event @returns {void} */
  function handlePriorityChange(event) { handleChange('priority', event.target.value) }
  /** Update the interested program. @param {Event} event @returns {void} */
  function handleProgramChange(event) { handleChange('interestedProgram', event.target.value) }
  /** Update the lead location. @param {Event} event @returns {void} */
  function handleLocationChange(event) { handleChange('location', event.target.value) }
  /** Update lead notes. @param {Event} event @returns {void} */
  function handleNotesChange(event) { handleChange('notes', event.target.value) }
  /** Update the follow-up date field. @param {Event} event @returns {void} */
  function handleFollowupDateChange(event) { handleChange('followUpDate', event.target.value) }
  /** Update the optional follow-up time field. @param {Event} event @returns {void} */
  function handleFollowupTimeChange(event) { handleChange('followUpTime', event.target.value) }
  if (!lead || !draft) return null

  /** Render one priority option in the edit form. @param {string} priority @returns {JSX.Element} */
  function renderPriority(priority) { return <option key={priority} value={priority}>{priority}</option> }

  return <Modal open onClose={onClose} title="Edit lead">
    <p className="-mt-2 mb-5 font-mono text-xs text-slate-500">{lead.leadId} <span className="font-sans text-slate-400">· Status: {displayLeadStatus(lead.leadStatus)}</span></p>
    <form noValidate onSubmit={handleSubmit} className="max-h-[70vh] space-y-4 overflow-y-auto pr-1">
      <label className="block text-sm font-medium text-slate-700">Lead name<Input required value={draft.fullName} onChange={handleNameChange} className="mt-1.5" /></label>
      <label className="block text-sm font-medium text-slate-700">Phone number<Input required type="tel" value={draft.phone} onChange={handlePhoneChange} className="mt-1.5" /></label>
      <label className="block text-sm font-medium text-slate-700">Email<Input type="email" value={draft.email} onChange={handleEmailChange} className="mt-1.5" /></label>
      <label className="block text-sm font-medium text-slate-700">Priority<select value={draft.priority} onChange={handlePriorityChange} className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"><option value="">Select priority</option>{['High','Medium','Low'].map(renderPriority)}</select></label>
      <label className="block text-sm font-medium text-slate-700">Interested program<Input value={draft.interestedProgram} onChange={handleProgramChange} className="mt-1.5" /></label>
      <label className="block text-sm font-medium text-slate-700">Location<Input value={draft.location} onChange={handleLocationChange} className="mt-1.5" /></label>
      <div className="grid gap-4 sm:grid-cols-2"><label className="block text-sm font-medium text-slate-700">Follow-up date<Input type="date" value={draft.followUpDate} onChange={handleFollowupDateChange} className="mt-1.5" /></label><label className="block text-sm font-medium text-slate-700">Follow-up time (optional)<Input type="time" value={draft.followUpTime} onChange={handleFollowupTimeChange} className="mt-1.5" /></label></div>
      <label className="block text-sm font-medium text-slate-700">Notes<textarea value={draft.notes} onChange={handleNotesChange} rows={3} className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100" /></label>
      {errors.length > 0 && <ul role="alert" className="space-y-1 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{errors.map(renderError)}</ul>}
      <div className="flex justify-end gap-2 pt-2"><Button type="button" onClick={onClose}>Cancel</Button><Button type="submit" variant="primary">Save lead</Button></div>
    </form>
  </Modal>

  /** Render one field validation error. @param {string} error @returns {JSX.Element} */
  function renderError(error) { return <li key={error}>{error}</li> }
}
