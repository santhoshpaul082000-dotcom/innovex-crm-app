import { useState } from 'react'
import Button from '../../../components/common/Button.jsx'
import Input from '../../../components/common/Input.jsx'
import Modal from '../../../components/common/Modal.jsx'
import { getCounsellingOutcomes, validateCounsellingDraft } from '../utils/counsellorData.js'

/** Build an editable counselling draft without changing the source lead record. @param {object|null} lead @returns {object|null} */
function createCounsellingDraft(lead) {
  if (!lead) return null
  return {
    interestedProgram: lead.interestedProgram || '', counsellingRemarks: lead.counsellingRemarks || '',
    studentRequirements: lead.studentRequirements || '', counsellingOutcome: lead.counsellingOutcome || 'In progress',
    followUpDate: lead.followUpDate || '', followUpTime: lead.followUpTime || '',
  }
}

/** Edit counselling course, remarks, requirements, outcome, and follow-up schedule. @param {{lead: object|null, leads: Array, onClose: Function, onSave: Function}} props @returns {JSX.Element|null} */
export default function CounsellingEditModal({ lead, leads, onClose, onSave }) {
  /** Initialize the controlled draft from the selected Walked-in lead. @returns {object|null} */
  function initializeDraft() { return createCounsellingDraft(lead) }
  const [draft, setDraft] = useState(initializeDraft)
  const [errors, setErrors] = useState([])
  const outcomes = getCounsellingOutcomes()

  /** Update a counselling field and clear stale validation errors. @param {string} field @param {string} value @returns {void} */
  function changeField(field, value) { setDraft({ ...draft, [field]: value }); setErrors([]) }
  /** Validate and submit permitted Counsellor updates to the parent state workflow. @param {SubmitEvent} event @returns {void} */
  function handleSubmit(event) {
    event.preventDefault()
    if (!lead || !draft) return
    const validation = validateCounsellingDraft(draft, lead, leads)
    if (!validation.valid) { setErrors(validation.errors); return }
    onSave(lead.leadId, { ...draft, interestedProgram: draft.interestedProgram.trim(), counsellingRemarks: draft.counsellingRemarks.trim(), studentRequirements: draft.studentRequirements.trim() })
  }
  /** Read the course or program field. @param {Event} event @returns {void} */
  function handleCourseChange(event) { changeField('interestedProgram', event.target.value) }
  /** Read counselling remarks. @param {Event} event @returns {void} */
  function handleRemarksChange(event) { changeField('counsellingRemarks', event.target.value) }
  /** Read student requirements. @param {Event} event @returns {void} */
  function handleRequirementsChange(event) { changeField('studentRequirements', event.target.value) }
  /** Read the counselling outcome selection. @param {Event} event @returns {void} */
  function handleOutcomeChange(event) { changeField('counsellingOutcome', event.target.value) }
  /** Read the follow-up date. @param {Event} event @returns {void} */
  function handleDateChange(event) { changeField('followUpDate', event.target.value) }
  /** Read the optional follow-up time. @param {Event} event @returns {void} */
  function handleTimeChange(event) { changeField('followUpTime', event.target.value) }
  /** Render one controlled outcome option. @param {string} outcome @returns {JSX.Element} */
  function renderOutcome(outcome) { return <option key={outcome} value={outcome}>{outcome}</option> }
  /** Render one concise validation error. @param {string} error @returns {JSX.Element} */
  function renderError(error) { return <li key={error}>{error}</li> }
  if (!lead || !draft) return null

  return <Modal open onClose={onClose} title="Update counselling details">
    <p className="-mt-2 mb-4 font-mono text-xs text-slate-500">{lead.leadId} | {lead.fullName}</p>
    <form noValidate onSubmit={handleSubmit} className="max-h-[70vh] space-y-4 overflow-y-auto pr-1">
      <label className="block text-sm font-medium text-slate-700">Interested course or program<Input required maxLength={120} value={draft.interestedProgram} onChange={handleCourseChange} className="mt-1.5" /></label>
      <label className="block text-sm font-medium text-slate-700">Student requirements<textarea maxLength={2000} value={draft.studentRequirements} onChange={handleRequirementsChange} rows={3} placeholder="Schedule, prerequisites, goals, or other requirements" className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" /></label>
      <label className="block text-sm font-medium text-slate-700">Counselling remarks<textarea maxLength={2000} value={draft.counsellingRemarks} onChange={handleRemarksChange} rows={4} placeholder="Record counselling notes and advice shared" className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" /></label>
      <label className="block text-sm font-medium text-slate-700">Outcome<select value={draft.counsellingOutcome} onChange={handleOutcomeChange} className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">{outcomes.map(renderOutcome)}</select></label>
      <div className="grid gap-4 sm:grid-cols-2"><label className="text-sm font-medium text-slate-700">Follow-up date<Input type="date" value={draft.followUpDate} onChange={handleDateChange} className="mt-1.5" /></label><label className="text-sm font-medium text-slate-700">Follow-up time (optional)<Input type="time" value={draft.followUpTime} onChange={handleTimeChange} className="mt-1.5" /></label></div>
      {errors.length > 0 && <ul role="alert" className="space-y-1 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{errors.map(renderError)}</ul>}
      <div className="flex justify-end gap-2"><Button type="button" onClick={onClose}>Cancel</Button><Button type="submit" variant="primary">Save counselling details</Button></div>
    </form>
  </Modal>
}
