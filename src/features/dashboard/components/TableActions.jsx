import { Eye, Pencil, Phone } from 'lucide-react'

/** Render view, edit, and phone actions for one follow-up record. @param {{row: object, onView: Function, onEdit: Function}} props @returns {JSX.Element} */
export default function TableActions({ row, onView, onEdit }) {
  /** Open the lead details for this row. @returns {void} */
  function handleView() { onView(row) }
  /** Open the follow-up editor for this row. @returns {void} */
  function handleEdit() { onEdit(row) }

  return <div className="flex items-center gap-1.5 whitespace-nowrap">
    <button type="button" onClick={handleView} aria-label={`View ${row.lead.fullName}`} className="rounded-lg p-2 text-slate-500 transition hover:bg-indigo-50 hover:text-indigo-700"><Eye size={16} /></button>
    <button type="button" onClick={handleEdit} aria-label={`Edit follow-up for ${row.lead.fullName}`} className="rounded-lg p-2 text-slate-500 transition hover:bg-indigo-50 hover:text-indigo-700"><Pencil size={16} /></button>
    <a href={`tel:${row.lead.phone.replace(/[^+\d]/g, '')}`} aria-label={`Call ${row.lead.fullName}`} className="rounded-lg p-2 text-slate-500 transition hover:bg-emerald-50 hover:text-emerald-700"><Phone size={16} /></a>
  </div>
}
