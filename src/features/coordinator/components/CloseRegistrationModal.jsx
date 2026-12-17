import { AlertTriangle } from 'lucide-react'
import Button from '../../../components/common/Button.jsx'
import Modal from '../../../components/common/Modal.jsx'

/** Ask a Coordinator to confirm the irreversible session status change from Registration to Closed. @param {object} props @returns {JSX.Element|null} */
export default function CloseRegistrationModal({ lead, onClose, onConfirm }) {
  /** Confirm the selected lead closure request. @returns {void} */
  function handleConfirm() { onConfirm(lead) }
  if (!lead) return null
  return <Modal open onClose={onClose} title="Close registration">
    <div className="flex gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-full bg-rose-100 text-rose-700"><AlertTriangle size={19} /></span><div><p className="text-sm font-semibold text-slate-800">Close {lead.fullName}?</p><p className="mt-1 text-sm leading-6 text-slate-500">This will change {lead.leadId} from Registration to Closed and add an entry to its audit history.</p></div></div>
    <div className="mt-6 flex justify-end gap-2"><Button type="button" onClick={onClose}>Cancel</Button><Button type="button" variant="primary" className="bg-rose-700 hover:bg-rose-800" onClick={handleConfirm}>Confirm close</Button></div>
  </Modal>
}
