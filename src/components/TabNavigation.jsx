import { useEffect, useRef } from 'react'
import { ListTodo, Flame, CheckCircle2, History } from 'lucide-react'

const TABS = [
  { id: 'active', label: 'Active', shortLabel: 'Active', icon: ListTodo },
  { id: 'urgent', label: 'Urgent', shortLabel: 'Urgent', icon: Flame },
  { id: 'completed', label: 'Completed', shortLabel: 'Done', icon: CheckCircle2 },
  { id: 'history', label: 'History', shortLabel: 'History', icon: History },
]

export default function TabNavigation({ activeTab, onTabChange, counts }) {
  const tabRefs = useRef({})

  useEffect(() => {
    const el = tabRefs.current[activeTab]
    if (el?.scrollIntoView) {
      el.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })
    }
  }, [activeTab])

  return (
    <div className="border-b border-[var(--color-line)]">
      <div
        role="tablist"
        aria-label="Assignment views"
        className="scroll-x flex flex-nowrap gap-0"
      >
        {TABS.map(({ id, label, shortLabel, icon: Icon }) => {
          const isActive = activeTab === id
          const count = counts[id] ?? 0
          return (
            <button
              key={id}
              ref={(node) => {
                tabRefs.current[id] = node
              }}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onTabChange(id)}
              className={`flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-3 text-sm font-semibold whitespace-nowrap shrink-0 border-b-2 -mb-px transition-colors ${
                isActive
                  ? 'border-[var(--color-ink)] text-[var(--color-ink)]'
                  : 'border-transparent text-[var(--color-mute)] hover:text-[var(--color-ink-soft)]'
              }`}
            >
              <Icon size={15} className={isActive ? 'opacity-80' : 'opacity-50'} />
              <span className="sm:hidden">{shortLabel}</span>
              <span className="hidden sm:inline">{label}</span>
              <span
                className={`tabular-nums text-xs font-bold px-1.5 py-0.5 rounded ${
                  isActive
                    ? 'bg-[color-mix(in_oklab,var(--color-ink)_8%,transparent)]'
                    : 'bg-[color-mix(in_oklab,var(--color-mute)_12%,transparent)]'
                }`}
              >
                {count}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

export { TABS }
