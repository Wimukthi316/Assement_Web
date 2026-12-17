import { Sun, Moon } from 'lucide-react'
import { useTheme } from '../context/ThemeContext.jsx'

export default function ThemeToggle({ className = '' }) {
  const { darkMode, toggleDarkMode } = useTheme()

  return (
    <button
      type="button"
      onClick={toggleDarkMode}
      className={`w-9 h-9 rounded-lg flex items-center justify-center border border-[var(--color-line)] text-[var(--color-mute)] hover:text-[var(--color-ink)] hover:bg-[color-mix(in_oklab,var(--color-ink)_4%,transparent)] transition-colors ${className}`}
      title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
      aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
    >
      {darkMode ? <Sun size={16} /> : <Moon size={16} />}
    </button>
  )
}
