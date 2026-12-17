export default function Button({ children, variant = 'ghost', className = '', ...props }) {
  const styles = variant === 'primary' ? 'bg-indigo-700 text-white hover:bg-indigo-800' : 'text-slate-600 hover:bg-slate-100'
  return <button className={`inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${styles} ${className}`} {...props}>{children}</button>
}
