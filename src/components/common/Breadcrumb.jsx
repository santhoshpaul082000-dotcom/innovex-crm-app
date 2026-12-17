import { Link, useLocation } from 'react-router-dom'
const labels = { dashboard: 'Dashboard', telecaller: 'Telecaller', inbound: 'Inbound', outbound: 'Outbound', 'follow-up': 'Follow-up', leads: 'All Leads', pipeline: 'Pipeline' }
export default function Breadcrumb() {
  const { pathname } = useLocation()
  const parts = pathname.split('/').filter(Boolean)
  return <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm text-slate-500"><Link to="/dashboard" className="hover:text-indigo-700">Home</Link>{parts.map((part, index) => { const path = `/${parts.slice(0, index + 1).join('/')}`; const isLast = index === parts.length - 1; return <span key={path} className="flex items-center gap-2"><span className="text-slate-300">/</span>{isLast ? <span className="font-medium text-slate-700">{labels[part] || part}</span> : <Link to={path} className="hover:text-indigo-700">{labels[part] || part}</Link>}</span> })}</nav>
}
