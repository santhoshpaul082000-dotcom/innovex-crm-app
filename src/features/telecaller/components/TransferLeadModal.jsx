import { useState } from 'react'
import Button from '../../../components/common/Button.jsx'
import Modal from '../../../components/common/Modal.jsx'
import { displayLeadStatus } from '../../../utils/leadStatus.js'

/** Confirm a lead transfer to an active next-stage staff member and show workflow errors. @param {{lead: object|null, counsellors?: Array, recipients?: Array, destinationRole?: string, nextStatus?: string, error: string, onClose: Function, onConfirm: Function}} props @returns {JSX.Element|null} */
export default function TransferLeadModal({ lead, counsellors = [], recipients = counsellors, destinationRole = 'Counsellor', nextStatus = 'Walked-in', error, onClose, onConfirm }) {
  const [destinationUserId, setDestinationUserId] = useState(recipients[0]?.userId || '')

  /** Update the selected destination staff member. @param {Event} event @returns {void} */
  function handleRecipientChange(event) { setDestinationUserId(event.target.value) }
  /** Confirm the chosen recipient with the parent transfer operation. @returns {void} */
  function handleConfirm() { if (destinationUserId) onConfirm(destinationUserId) }
  /** Render an active staff recipient in the destination selector. @param {object} recipient @returns {JSX.Element} */
  function renderRecipient(recipient) { return <option key={recipient.userId} value={recipient.userId}>{recipient.fullName}</option> }
  if (!lead) return null

  return <Modal open onClose={onClose} title={`Transfer lead to ${destinationRole}`}>
    <p className="-mt-2 text-sm text-slate-600">Transfer <strong className="font-semibold text-slate-800">{lead.fullName}</strong> ({lead.leadId}) to the next workflow role.</p>
    <div className="mt-4 grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-3 text-sm"><div><p className="text-xs text-slate-400">Current status</p><p className="mt-1 font-medium text-slate-700">{displayLeadStatus(lead.leadStatus)}</p></div><div><p className="text-xs text-slate-400">After transfer</p><p className="mt-1 font-medium text-indigo-700">{displayLeadStatus(nextStatus)}</p></div></div>
    <label className="mt-4 block text-sm font-medium text-slate-700">Receiving {destinationRole}<select value={destinationUserId} onChange={handleRecipientChange} className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">{recipients.map(renderRecipient)}</select></label>
    {error && <p role="alert" className="mt-3 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
    <div className="mt-6 flex justify-end gap-2"><Button onClick={onClose}>Cancel</Button><Button variant="primary" disabled={!destinationUserId} onClick={handleConfirm}>Confirm transfer</Button></div>
  </Modal>
}
