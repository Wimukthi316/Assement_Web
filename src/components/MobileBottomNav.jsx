import { Link, useLocation } from 'react-router-dom'
import {
  LayoutDashboard,
  Layers,
  Users,
  UsersRound,
  Wallet,
  BarChart3,
} from 'lucide-react'

export const APP_NAV = [
  { to: '/', label: 'Board', Icon: LayoutDashboard },
  { to: '/modules', label: 'Modules', Icon: Layers },
  { to: '/clients', label: 'Clients', Icon: Users },
  { to: '/payouts', label: 'Payouts', Icon: Wallet },
  { to: '/groups', label: 'Groups', Icon: UsersRound },
  { to: '/analytics', label: 'Analytics', Icon: BarChart3 },
]

/** Phone bottom bar — keep to 5; Modules stays reachable from desktop header + Board links. */
const MOBILE_NAV = APP_NAV.filter((item) => item.to !== '/modules')

/**
 * Fixed bottom nav for phones. Desktop keeps Header links.
 * Hide on print routes.
 */
export default function MobileBottomNav() {
  const { pathname } = useLocation()
  if (pathname.startsWith('/print') || pathname.startsWith('/login')) return null

  return (
    <nav
      className="sm:hidden fixed bottom-0 inset-x-0 z-50 border-t border-[var(--color-line)] bg-[color-mix(in_oklab,var(--color-bg-elevated)_92%,transparent)] backdrop-blur-md"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      aria-label="Primary"
    >
      <ul className="grid grid-cols-5 max-w-screen-2xl mx-auto">
        {MOBILE_NAV.map(({ to, label, Icon }) => {
          const active = to === '/' ? pathname === '/' : pathname.startsWith(to)
          return (
            <li key={to}>
              <Link
                to={to}
                className={`flex flex-col items-center justify-center gap-0.5 min-h-[3.25rem] px-1 pt-1.5 text-[10px] font-bold tracking-wide ${
                  active
                    ? 'text-[var(--color-ink)]'
                    : 'text-[var(--color-mute)]'
                }`}
              >
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-lg ${
                    active
                      ? 'bg-[color-mix(in_oklab,var(--color-ink)_10%,transparent)]'
                      : ''
                  }`}
                >
                  <Icon size={17} strokeWidth={active ? 2.4 : 2} />
                </span>
                <span className="truncate max-w-full">{label}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
