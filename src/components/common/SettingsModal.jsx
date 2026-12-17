import { Moon, Sun } from 'lucide-react'
import Button from './Button.jsx'
import Modal from './Modal.jsx'
import { useTheme } from '../../context/ThemeContext.jsx'

/** Expose the global theme preference through the shared Settings dialog. @param {{open: boolean, onClose: Function}} props @returns {JSX.Element|null} */
export default function SettingsModal({ open, onClose }) {
  const { isDark, toggleTheme } = useTheme()
  /** Toggle the global dark or light application theme. @returns {void} */
  function handleThemeToggle() { toggleTheme() }
  if (!open) return null
  return <Modal open={open} onClose={onClose} title="Settings">
    <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 p-4">
      <div><p className="text-sm font-semibold text-slate-800">Appearance</p><p className="mt-1 text-sm text-slate-500">Choose a theme for all Innovex CRM pages.</p></div>
      <Button type="button" variant="primary" role="switch" aria-checked={isDark} aria-label="Dark mode" onClick={handleThemeToggle}>{isDark ? <Moon size={16} /> : <Sun size={16} />}{isDark ? 'Dark' : 'Light'}</Button>
    </div>
    <div className="mt-5 flex justify-end"><Button type="button" onClick={onClose}>Done</Button></div>
  </Modal>
}
