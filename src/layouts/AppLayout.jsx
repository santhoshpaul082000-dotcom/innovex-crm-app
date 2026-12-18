import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Outlet } from 'react-router-dom'
import Sidebar from '../components/layout/Sidebar.jsx'
import Navbar from '../components/layout/Navbar.jsx'
import AiChatbot from '../components/common/AiChatbot.jsx'

export default function AppLayout() {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const { pathname } = useLocation()
  const isPipeline = pathname === '/pipeline'
  return <div className="h-dvh w-full overflow-hidden bg-slate-50 text-slate-800 dark:bg-slate-950 dark:text-slate-100"><div className="flex h-full w-full min-w-0"><Sidebar collapsed={collapsed} setCollapsed={setCollapsed} mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} /><div className="flex min-w-0 flex-1 flex-col overflow-hidden"><Navbar onMenuClick={() => setMobileOpen(true)} /><main className="w-full min-w-0 min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-4 py-6 sm:px-6 lg:px-8"><div key={pathname} className={`page-enter mx-auto w-full min-w-0 ${isPipeline ? 'max-w-none' : 'max-w-7xl'}`}><Outlet /></div></main></div></div><AiChatbot /></div>
}
