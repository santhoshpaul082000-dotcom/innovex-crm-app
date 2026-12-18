import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, ChevronDown, LogOut, Menu, Moon, Search, Settings, Sun } from 'lucide-react'
import Input from '../common/Input.jsx'
import Dropdown from '../common/Dropdown.jsx'
import SettingsModal from '../common/SettingsModal.jsx'
import { useAllLeadsData } from '../../features/allLeads/AllLeadsDataContext.jsx'
import { useTheme } from '../../context/ThemeContext.jsx'

const SIDEBAR_TABS = [
  { label: 'Dashboard', path: '/dashboard' },
  { label: 'Telecaller - Inbound', path: '/telecaller/inbound' },
  { label: 'Telecaller - Outbound', path: '/telecaller/outbound' },
  { label: 'Telecaller - Follow-up', path: '/telecaller/follow-up' },
  { label: 'Counsellor', path: '/counsellor' },
  { label: 'Center Coordinator', path: '/coordinator' },
  { label: 'Pipeline', path: '/pipeline' },
  { label: 'All Leads', path: '/leads' },
]

export default function Navbar({ onMenuClick }) {
  const [profileOpen, setProfileOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const searchRef = useRef(null)
  const navigate = useNavigate()
  const { leads } = useAllLeadsData()
  const { isDark, toggleTheme } = useTheme()

  const trimmed = query.trim().toLowerCase()
  const tabMatches = useMemo(() => {
    if (!trimmed) return SIDEBAR_TABS
    return SIDEBAR_TABS.filter((tab) => tab.label.toLowerCase().includes(trimmed))
  }, [trimmed])

  const leadMatches = useMemo(() => {
    if (!trimmed) return []
    return leads
      .filter((lead) =>
        [lead.fullName, lead.phone, lead.leadId].some((val) => String(val || '').toLowerCase().includes(trimmed))
      )
      .slice(0, 5)
  }, [leads, trimmed])

  useEffect(() => {
    // Ctrl/Cmd+K gives keyboard access to the global search from any page.
    const handleShortcut = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        searchRef.current?.focus()
        setSearchOpen(true)
      }
      if (event.key === 'Escape') setSearchOpen(false)
    }
    window.addEventListener('keydown', handleShortcut)
    return () => window.removeEventListener('keydown', handleShortcut)
  }, [])
  /** Open Settings from the profile dropdown. @returns {void} */
  function openSettings() { setProfileOpen(false); setSettingsOpen(true) }
  /** Close the Settings dialog. @returns {void} */
  function closeSettings() { setSettingsOpen(false) }
  /** Navigate to a selected route and close the search dropdown. @param {string} path @returns {void} */
  function handleSelectRoute(path) { setSearchOpen(false); setQuery(''); navigate(path) }

  return <><header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 sm:px-6 lg:px-8"><button onClick={onMenuClick} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden" aria-label="Open navigation"><Menu size={20} /></button><div className="relative w-full max-w-xl"><Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><Input ref={searchRef} value={query} onFocus={() => setSearchOpen(true)} onBlur={() => setTimeout(() => setSearchOpen(false), 150)} onChange={(e) => { setQuery(e.target.value); setSearchOpen(true) }} aria-label="Search" placeholder="Search leads or jump to a tab..." className="h-10 border-transparent bg-slate-50 pl-10 pr-16 focus:border-indigo-300 focus:bg-white" /><kbd className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] text-slate-400">Ctrl K</kbd>{searchOpen && (tabMatches.length > 0 || leadMatches.length > 0) && <div className="absolute left-0 right-0 top-12 z-50 max-h-80 overflow-y-auto rounded-xl border border-slate-200 bg-white p-2 shadow-lg dark:border-slate-700 dark:bg-slate-900">{tabMatches.length > 0 && <div className="mb-1"><p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">Pages</p>{tabMatches.map((tab) => <button key={tab.path} type="button" onMouseDown={() => handleSelectRoute(tab.path)} className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"><span>{tab.label}</span><span className="text-xs text-slate-400">{tab.path}</span></button>)}</div>}{leadMatches.length > 0 && <div><p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">Leads</p>{leadMatches.map((lead) => <button key={lead.leadId} type="button" onMouseDown={() => handleSelectRoute('/leads')} className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"><span>{lead.fullName} <span className="font-mono text-xs text-slate-400">({lead.leadId})</span></span><span className="text-xs text-slate-400">{lead.phone}</span></button>)}</div>}</div>}</div><div className="ml-auto flex items-center gap-2"><button type="button" onClick={toggleTheme} aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'} title={isDark ? 'Switch to light mode' : 'Switch to dark mode'} className="rounded-lg p-2.5 transition hover:bg-slate-100 dark:hover:bg-slate-800">{isDark ? <Sun size={19} className="text-amber-400" /> : <Moon size={19} className="text-indigo-600" />}</button><button aria-label="Notifications" className="relative rounded-lg p-2.5 text-slate-500 transition hover:bg-slate-100"><Bell size={19} /><span className="absolute right-2 top-2 size-1.5 rounded-full bg-violet-600" /></button><div className="relative"><button onClick={() => setProfileOpen(!profileOpen)} className="flex items-center gap-2 rounded-lg p-1.5 transition hover:bg-slate-100" aria-expanded={profileOpen}><span className="grid size-8 place-items-center rounded-full bg-violet-100 text-xs font-bold text-violet-700">AD</span><span className="hidden text-left sm:block"><span className="block text-sm font-semibold text-slate-800">Alex Davis</span><span className="block text-xs text-slate-500">Administrator</span></span><ChevronDown size={15} className="hidden text-slate-400 sm:block" /></button>{profileOpen && <Dropdown><button onClick={openSettings} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-50"><Settings size={16} />Settings</button><button onClick={() => setProfileOpen(false)} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-50"><LogOut size={16} />Logout</button></Dropdown>}</div></div></header><SettingsModal open={settingsOpen} onClose={closeSettings} /></>
}
