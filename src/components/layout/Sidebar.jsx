import { useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { Activity, ChevronDown, ChevronLeft, ChevronRight, LayoutDashboard, Layers3, UsersRound, GraduationCap, Building2, X } from 'lucide-react'

const APP_NAME = import.meta.env.VITE_APP_NAME || 'Innovex'
const APP_FULL_NAME = import.meta.env.VITE_APP_FULL_NAME || 'Innovex CRM'
const APP_LOGO_LETTER = import.meta.env.VITE_APP_LOGO_LETTER || 'I'

const linkStyle = ({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${isActive ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'}`

export default function Sidebar({ collapsed, setCollapsed, mobileOpen, setMobileOpen }) {
  const { pathname } = useLocation()
  const [telecallerOpen, setTelecallerOpen] = useState(pathname.startsWith('/telecaller'))
  return <>
    {mobileOpen && <button aria-label="Close navigation" onClick={() => setMobileOpen(false)} className="fixed inset-0 z-40 bg-slate-950/40 lg:hidden" />}
    <aside className={`fixed inset-y-0 left-0 z-50 flex w-64 shrink-0 flex-col border-r border-slate-200 bg-white transition-all duration-200 lg:static lg:z-auto ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'} ${collapsed ? 'lg:w-20' : 'lg:w-64'}`}>
      <div className={`flex h-16 items-center border-b border-slate-100 ${collapsed ? 'justify-between px-2.5' : 'justify-between px-5'}`}><NavLink to="/dashboard" className="flex items-center gap-3 overflow-hidden"><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-indigo-700 text-sm font-bold text-white">{APP_LOGO_LETTER}</span>{!collapsed && <span className="text-lg font-bold tracking-tight text-slate-900">{APP_NAME}</span>}</NavLink><button className="text-slate-400 lg:hidden" onClick={() => setMobileOpen(false)} aria-label="Close menu"><X size={18} /></button><button className="hidden shrink-0 rounded-md p-1 text-slate-400 hover:bg-slate-100 lg:block" onClick={() => setCollapsed(!collapsed)} aria-label="Toggle sidebar">{collapsed ? <ChevronRight size={17} /> : <ChevronLeft size={17} />}</button></div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-5">
        <NavLink to="/pipeline" className={linkStyle} onClick={() => setMobileOpen(false)}><Layers3 size={18} />{!collapsed && 'Pipeline'}</NavLink>
        <NavLink to="/dashboard" className={linkStyle} onClick={() => setMobileOpen(false)}><LayoutDashboard size={18} />{!collapsed && 'Dashboard'}</NavLink>
        <button onClick={() => setTelecallerOpen(!telecallerOpen)} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${pathname.startsWith('/telecaller') ? 'text-indigo-700' : 'text-slate-600 hover:bg-slate-100'}`}><UsersRound size={18} />{!collapsed && <><span className="flex-1 text-left">Telecaller</span><ChevronDown size={15} className={`transition ${telecallerOpen ? 'rotate-180' : ''}`} /></>}</button>
        {!collapsed && telecallerOpen && <div className="ml-5 space-y-1 border-l border-slate-200 pl-3">{[['Inbound','/telecaller/inbound'],['Outbound','/telecaller/outbound'],['Follow-up','/telecaller/follow-up']].map(([label,path]) => <NavLink key={path} to={path} onClick={() => setMobileOpen(false)} className={linkStyle}>{label}</NavLink>)}</div>}
        <NavLink to="/counsellor" className={linkStyle} onClick={() => setMobileOpen(false)}><GraduationCap size={18} />{!collapsed && 'Counsellor'}</NavLink>
        <NavLink to="/coordinator" className={linkStyle} onClick={() => setMobileOpen(false)}><Building2 size={18} />{!collapsed && 'Center Coordinator'}</NavLink>
         <NavLink to="/leads" className={linkStyle} onClick={() => setMobileOpen(false)}><Activity size={18} />{!collapsed && 'All Leads'}</NavLink>

      </nav>
      {!collapsed && <div className="border-t border-slate-100 px-5 py-4 text-xs text-slate-400">{APP_FULL_NAME}</div>}
    </aside>
  </>
}
