import { useState } from 'react'
import Button from '../../../components/common/Button.jsx'
import Input from '../../../components/common/Input.jsx'
import Modal from '../../../components/common/Modal.jsx'
import { normalizePhoneNumber, validateLeadDraft } from '../../telecaller/utils/telecallerData.js'
import { getAllowedLeadStatuses } from '../utils/leadManagement.js'
import { canTransitionLeadStatus } from '../utils/leadWorkflows.js'
import { displayLeadStatus } from '../../../utils/leadStatus.js'

const SOURCES = ['Inbound', 'Outbound', 'Meta', 'Website', 'Referral']
const STATUSES = ['New Lead', 'Follow-up', 'Walked-in', 'Registration', 'Closed']

/** Build a controlled edit draft from the permitted lead fields. @param {object|null} lead @returns {object|null} */
function createDraft(lead) {
  if (!lead) return null
  return {
    fullName: lead.fullName || '', phone: lead.phone || '', email: lead.email || '', priority: lead.priority || 'Medium',
    interestedProgram: lead.interestedProgram || '', location: lead.location || '', notes: lead.notes || '',
    followUpDate: lead.followUpDate || '', followUpTime: lead.followUpTime || '', leadSource: lead.leadSource,
    assignedSalespersonId: lead.assignedSalespersonId, leadStatus: displayLeadStatus(lead.leadStatus),
  }
}

/** Edit an All Leads record while disabling fields outside the current role's permissions. @param {{lead: object|null, leads: Array, users: Array, permissions: object, onClose: Function, onSave: Function}} props @returns {JSX.Element|null} */
export default function AllLeadEditModal({ lead, leads, users, permissions, onClose, onSave }) {
  /** Initialize form values for the keyed lead editor. @returns {object|null} */
  function initializeDraft() { return createDraft(lead) }
  const [draft, setDraft] = useState(initializeDraft)
  const [errors, setErrors] = useState([])
  const allowedStatuses = getAllowedLeadStatuses(permissions.role)
  const currentStatus = lead ? displayLeadStatus(lead.leadStatus) : ''
  const statusOptions = lead && allowedStatuses.includes(currentStatus) ? allowedStatuses : lead ? [currentStatus, ...allowedStatuses] : allowedStatuses

  /** Update a form field and clear stale validation errors. @param {string} key @param {string} value @returns {void} */
  function changeField(key, value) { setDraft({ ...draft, [key]: value }); setErrors([]) }
  /** Save permitted lead data after validating contact, schedule, and option values. @param {SubmitEvent} event @returns {void} */
  function handleSubmit(event) {
    event.preventDefault()
    if (!lead || !draft) return
    const validation = validateLeadDraft(draft, lead, leads)
    const nextErrors = [...validation.errors]
    if (!SOURCES.includes(draft.leadSource)) nextErrors.push('Choose a valid lead source.')
    if (!STATUSES.includes(draft.leadStatus) || !canTransitionLeadStatus({ role: permissions.role, previousStatus: lead.leadStatus, nextStatus: draft.leadStatus })) nextErrors.push('Choose a status permitted for your role.')
    if (!users.some(isSelectedAssignee)) nextErrors.push('Choose an active salesperson.')
    if (nextErrors.length) { setErrors(nextErrors); return }
    onSave(lead.leadId, { ...draft, fullName: draft.fullName.trim(), phone: normalizePhoneNumber(draft.phone), email: draft.email.trim() })
  }
  /** Confirm the selected assignee exists in the staff list. @param {object} user @returns {boolean} */
  function isSelectedAssignee(user) { return user.userId === draft.assignedSalespersonId && user.active && (['Telecaller', 'Counsellor'].includes(user.role) || user.userId === lead?.assignedSalespersonId) }
  /** Render one dropdown option. @param {string} value @returns {JSX.Element} */
  function renderOption(value) { return <option key={value} value={value} disabled={value === currentStatus && !allowedStatuses.includes(value)}>{value}</option> }
  /** Keep active staff members in assignment options. @param {object} user @returns {boolean} */
  function isActiveUser(user) { return user.active && ['Telecaller', 'Counsellor'].includes(user.role) }
  /** Keep an unchanged current Coordinator assignment available while reassignment targets remain restricted. @param {object} user @returns {boolean} */
  function isAssignableCurrentUser(user) { return user.userId === lead?.assignedSalespersonId && user.active && !['Telecaller', 'Counsellor'].includes(user.role) }
  /** Render one staff option. @param {object} user @returns {JSX.Element} */
  function renderUserOption(user) { return <option key={user.userId} value={user.userId}>{user.fullName} · {user.role}</option> }
  /** Render one field-level validation error. @param {string} error @returns {JSX.Element} */
  function renderError(error) { return <li key={error}>{error}</li> }
  if (!lead || !draft) return null

  return <Modal open onClose={onClose} title="Edit lead">
    <p className="-mt-2 mb-5 font-mono text-xs text-slate-500">{lead.leadId}</p>
    <form noValidate onSubmit={handleSubmit} className="max-h-[70vh] space-y-4 overflow-y-auto pr-1">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-medium text-slate-700">Name<Input required disabled={!permissions.editAllFields} value={draft.fullName} onChange={handleNameChange} className="mt-1.5" /></label>
        <label className="text-sm font-medium text-slate-700">Phone<Input required disabled={!permissions.editAllFields} type="tel" value={draft.phone} onChange={handlePhoneChange} className="mt-1.5" /></label>
        <label className="text-sm font-medium text-slate-700">Email<Input disabled={!permissions.editAllFields} type="email" value={draft.email} onChange={handleEmailChange} className="mt-1.5" /></label>
        <label className="text-sm font-medium text-slate-700">Priority<select disabled={!permissions.editAllFields} value={draft.priority} onChange={handlePriorityChange} className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm disabled:bg-slate-100">{['High', 'Medium', 'Low'].map(renderOption)}</select></label>
        <label className="text-sm font-medium text-slate-700">Lead source<select disabled={!permissions.editSource} value={draft.leadSource} onChange={handleSourceChange} className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm disabled:bg-slate-100">{SOURCES.map(renderOption)}</select></label>
        <label className="text-sm font-medium text-slate-700">Status<select disabled={!permissions.editStatus} value={draft.leadStatus} onChange={handleStatusChange} className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm disabled:bg-slate-100">{statusOptions.map(renderOption)}</select></label>
        <label className="text-sm font-medium text-slate-700 sm:col-span-2">Assigned salesperson<select disabled={!permissions.editAssignment} value={draft.assignedSalespersonId} onChange={handleAssigneeChange} className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm disabled:bg-slate-100">{users.some(isAssignableCurrentUser) && <option value={lead.assignedSalespersonId} disabled>{users.find(isAssignableCurrentUser)?.fullName} (current assignment)</option>}{users.filter(isActiveUser).map(renderUserOption)}</select></label>
        <label className="text-sm font-medium text-slate-700">Interested program<Input disabled={!permissions.editAllFields} value={draft.interestedProgram} onChange={handleProgramChange} className="mt-1.5" /></label>
        <label className="text-sm font-medium text-slate-700">Location<Input disabled={!permissions.editAllFields} value={draft.location} onChange={handleLocationChange} className="mt-1.5" /></label>
      </div>
      <div className="grid gap-4 sm:grid-cols-2"><label className="text-sm font-medium text-slate-700">Follow-up date<Input disabled={!permissions.editAllFields} type="date" value={draft.followUpDate} onChange={handleDateChange} className="mt-1.5" /></label><label className="text-sm font-medium text-slate-700">Follow-up time (optional)<Input disabled={!permissions.editAllFields} type="time" value={draft.followUpTime} onChange={handleTimeChange} className="mt-1.5" /></label></div>
      <label className="block text-sm font-medium text-slate-700">Notes<textarea disabled={!permissions.editAllFields} value={draft.notes} onChange={handleNotesChange} rows={3} className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm disabled:bg-slate-100" /></label>
      {errors.length > 0 && <ul role="alert" className="space-y-1 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{errors.map(renderError)}</ul>}
      <div className="flex justify-end gap-2"><Button type="button" onClick={onClose}>Cancel</Button><Button type="submit" variant="primary">Save changes</Button></div>
    </form>
  </Modal>

  /** Update lead name input. @param {Event} event @returns {void} */
  function handleNameChange(event) { changeField('fullName', event.target.value) }
  /** Update lead phone input. @param {Event} event @returns {void} */
  function handlePhoneChange(event) { changeField('phone', event.target.value) }
  /** Update lead email input. @param {Event} event @returns {void} */
  function handleEmailChange(event) { changeField('email', event.target.value) }
  /** Update priority selection. @param {Event} event @returns {void} */
  function handlePriorityChange(event) { changeField('priority', event.target.value) }
  /** Update permitted source selection. @param {Event} event @returns {void} */
  function handleSourceChange(event) { changeField('leadSource', event.target.value) }
  /** Update permitted status selection. @param {Event} event @returns {void} */
  function handleStatusChange(event) { changeField('leadStatus', event.target.value) }
  /** Update permitted assigned user. @param {Event} event @returns {void} */
  function handleAssigneeChange(event) { changeField('assignedSalespersonId', event.target.value) }
  /** Update interested program. @param {Event} event @returns {void} */
  function handleProgramChange(event) { changeField('interestedProgram', event.target.value) }
  /** Update lead location. @param {Event} event @returns {void} */
  function handleLocationChange(event) { changeField('location', event.target.value) }
  /** Update follow-up date. @param {Event} event @returns {void} */
  function handleDateChange(event) { changeField('followUpDate', event.target.value) }
  /** Update optional follow-up time. @param {Event} event @returns {void} */
  function handleTimeChange(event) { changeField('followUpTime', event.target.value) }
  /** Update lead notes. @param {Event} event @returns {void} */
  function handleNotesChange(event) { changeField('notes', event.target.value) }
}
