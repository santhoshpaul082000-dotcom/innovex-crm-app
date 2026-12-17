import Button from '../../../components/common/Button.jsx'
import Modal from '../../../components/common/Modal.jsx'

/** Confirm removing a lead and its follow-up rows from in-memory Telecaller state. @param {{lead: object|null, onClose: Function, onConfirm: Function}} props @returns {JSX.Element|null} */
export default function DeleteLeadModal({ lead, onClose, onConfirm }) {
  if (!lead) return null
  /** Confirm deletion for the selected lead. @returns {void} */
  function handleConfirm() { onConfirm(lead) }

  return <Modal open onClose={onClose} title="Delete lead">
    <p className="text-sm leading-6 text-slate-600">Delete <strong className="font-semibold text-slate-800">{lead.fullName}</strong> ({lead.leadId}) from the current Telecaller workspace? This also removes its follow-ups from the current in-memory view.</p>
    <div className="mt-6 flex justify-end gap-2"><Button onClick={onClose}>Cancel</Button><Button onClick={handleConfirm} className="bg-rose-600 text-white hover:bg-rose-700">Delete lead</Button></div>
  </Modal>
}
