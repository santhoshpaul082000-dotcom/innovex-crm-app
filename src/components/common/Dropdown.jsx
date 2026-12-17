export default function Dropdown({ children, className = '' }) {
  return <div className={`absolute right-0 top-full z-30 mt-2 min-w-44 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg ${className}`}>{children}</div>
}
