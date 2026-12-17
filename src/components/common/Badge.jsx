export default function Badge({ children, className = '' }) {
  return <span className={`inline-flex rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 ${className}`}>{children}</span>
}
