import { useState } from 'react'
import Button from '../../../components/common/Button.jsx'
import Modal from '../../../components/common/Modal.jsx'

/** Confirm a lead transfer to an active counsellor and show any workflow errors. @param {{lead: object|null, counsellors: Array, error: string, onClose: Function, onConfirm: Function}} props @returns {JSX.Element|null} */
export default function TransferLeadModal({ lead, counsellors, error, onClose, onConfirm }) {
  const [destinationUserId, setDestinationUserId] = useState(counsellors[0]?.userId || '')

  /** Update the selected counsellor recipient. @param {Event} event @returns {void} */
  function handleRecipientChange(event) { setDestinationUserId(event.target.value) }
  /** Confirm the chosen counsellor with the parent transfer operation. @returns {void} */
  function handleConfirm() { if (destinationUserId) onConfirm(destinationUserId) }
  /** Render an active counsellor in the destination selector. @param {object} counsellor @returns {JSX.Element} */
  function renderCounsellor(counsellor) { return <option key={counsellor.userId} value={counsellor.userId}>{counsellor.fullName}</option> }
  if (!lead) return null

  return <Modal open onClose={onClose} title="Transfer lead to Counsellor">
    <p className="-mt-2 text-sm text-slate-600">Transfer <strong className="font-semibold text-slate-800">{lead.fullName}</strong> ({lead.leadId}) from its assigned telecaller to counselling.</p>
    <div className="mt-4 grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-3 text-sm"><div><p className="text-xs text-slate-400">Current status</p><p className="mt-1 font-medium text-slate-700">{lead.leadStatus}</p></div><div><p className="text-xs text-slate-400">After transfer</p><p className="mt-1 font-medium text-indigo-700">Walked-in</p></div></div>
    <label className="mt-4 block text-sm font-medium text-slate-700">Receiving counsellor<select value={destinationUserId} onChange={handleRecipientChange} className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">{counsellors.map(renderCounsellor)}</select></label>
    {error && <p role="alert" className="mt-3 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
    <div className="mt-6 flex justify-end gap-2"><Button onClick={onClose}>Cancel</Button><Button variant="primary" disabled={!destinationUserId} onClick={handleConfirm}>Confirm transfer</Button></div>
  </Modal>
}
