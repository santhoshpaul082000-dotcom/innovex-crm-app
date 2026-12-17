import { createContext, useContext, useEffect, useState } from 'react'
import { logError } from '../utils/logger.js'

const ThemeContext = createContext(null)

/** Provide the persisted application theme, defaulting to dark mode for new sessions. @param {{children: import('react').ReactNode}} props @returns {JSX.Element} */
export function ThemeProvider({ children }) {
  const [isDark, setIsDark] = useState(readInitialTheme)
  useEffect(applyThemeToDocument, [isDark])
  return <ThemeContext.Provider value={{ isDark, toggleTheme }}>{children}</ThemeContext.Provider>

  /** Toggle the selected theme while keeping its value in the React provider. @returns {void} */
  function toggleTheme() { setIsDark(!isDark) }
  /** Apply current theme to the document and persist the user preference. @returns {void} */
  function applyThemeToDocument() {
    document.documentElement.dataset.theme = isDark ? 'dark' : 'light'
    document.documentElement.classList.toggle('dark', isDark)
    try { window.localStorage.setItem('innovex-theme', isDark ? 'dark' : 'light') }
    catch (error) { logError(error, { filename: 'ThemeContext.jsx', functionName: 'applyThemeToDocument', context: 'Persisting theme preference' }) }
  }
}

/** Read saved theme preference or default to dark when this is a first visit. @returns {boolean} */
function readInitialTheme() {
  if (typeof window === 'undefined') return true
  try { return window.localStorage.getItem('innovex-theme') !== 'light' }
  catch { return true }
}

/** Access current theme and toggle action from settings controls. @returns {{isDark: boolean, toggleTheme: Function}} */
// Keep this hook alongside ThemeProvider; it is consumed by the Navbar settings dialog.
// eslint-disable-next-line react-refresh/only-export-components
export function useTheme() {
  const context = useContext(ThemeContext)
  if (!context) throw new Error('useTheme must be used within ThemeProvider.')
  return context
}
