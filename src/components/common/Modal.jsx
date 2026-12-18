export default function Modal({ open, onClose, title, children, contentClassName = '' }) {
  if (!open) return null
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4" onMouseDown={onClose}><section role="dialog" aria-modal="true" aria-label={title} className={`w-full max-w-lg rounded-xl bg-white p-6 shadow-xl ${contentClassName}`} onMouseDown={(event) => event.stopPropagation()}><h2 className="mb-4 text-lg font-semibold">{title}</h2>{children}</section></div>
}
