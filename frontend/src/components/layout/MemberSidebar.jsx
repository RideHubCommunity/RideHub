import { LogOut } from "lucide-react"
import { Link, NavLink, useNavigate } from "react-router-dom"

import { homePathFor, useAuth } from "@/auth/authContext"
import Logo from "@/components/brand/Logo"
import {
  EXPLORE_LINKS,
  SETTINGS_LINK,
  memberSectionFor,
  PROFILE_LINK,
} from "@/components/layout/memberNavigation"

import { initialsOf } from "@/lib/names"

const linkClass = ({ isActive }) =>
  `flex items-center gap-3 border-l-2 px-4 py-2.5 text-sm transition-colors ${
    isActive
      ? "border-[#a5444c] bg-white/5 text-[#e8e5dc]"
      : "border-transparent text-[#a1a1a1] hover:bg-white/5 hover:text-[#e8e5dc]"
  }`

  function NavSection({ title, links, badges = {}, onNavigate }) {
  return (
    <div>
      <p className="px-4 pb-2 text-[10px] font-semibold uppercase tracking-[0.25em] text-[#6f6f6f]">
        {title}
      </p>
      <ul className="grid gap-0.5">
      {links.map(({ label, to, Icon, end }) => (
          <li key={to}>
            {/* Only Overview sets `end`, so it doesn't light up on every page below it.
                My Garage stays lit on a motorcycle's details page. */}
            <NavLink to={to} end={end} onClick={onNavigate} className={linkClass}>
              <Icon aria-hidden="true" className="size-4 shrink-0" />
              {label}
              {/* A red count, e.g. unread messages, pushed to the right edge. */}
              {badges[to] > 0 && (
                <span className="ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-[#842830] px-1.5 text-[10px] font-semibold text-white">
                  {badges[to]}
                  <span className="sr-only"> unread</span>
                </span>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </div>
  )
}

// The sidebar content. MemberLayout shows it as a fixed column on wide screens and inside a drawer on small ones. onNavigate closes the drawer.
export default function MemberSidebar({ profileName, unreadCount = 0, onNavigate }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const section = memberSectionFor(user.role)
  const name = profileName ?? user.email

  async function handleLogout() {
    onNavigate?.()
    // Leave member pages first, so they don't redirect to /login on the way out
    navigate("/")
    await logout()
  }

  return (
    <div className="flex min-h-full flex-col gap-8 py-6">
      <Link
        to={homePathFor(user)}
        aria-label="RideHub home"
        onClick={onNavigate}
        className="mx-4 inline-flex focus-visible:outline-2 focus-visible:outline-offset-4"
      >
        <Logo size="sm" />
      </Link>

      <nav aria-label="Member navigation" className="grid gap-8">
        <NavSection title="Explore" links={EXPLORE_LINKS} onNavigate={onNavigate} />
        <NavSection
          title={section.title}
          links={section.links}
          badges={{ "/messages": unreadCount }}
          onNavigate={onNavigate}
        />
      </nav>

      <div className="mt-auto grid gap-1 border-t border-white/10 pt-4">
        {/* The name opens your profile: the rider profile, or the shop's page for shops. */}
        <Link
          to={user.role === "shop" ? "/workshop/profile" : PROFILE_LINK.to}
          onClick={onNavigate}
          className="flex items-center gap-3 px-4 py-2 transition-colors hover:bg-white/5"
        >
          <span
            aria-hidden="true"
            className="grid size-9 shrink-0 place-items-center rounded-full bg-white/10 text-xs font-semibold"
          >
            {initialsOf(name)}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">
              <span className="sr-only">Your profile: </span>
              {name}
            </p>
            <p className="truncate text-xs text-[#8a8a8a]">
              {user.role === "shop" ? "Mechanic shop" : "Rider"}
            </p>
          </div>
        </Link>

        <NavLink to={SETTINGS_LINK.to} end onClick={onNavigate} className={linkClass}>
          <SETTINGS_LINK.Icon aria-hidden="true" className="size-4 shrink-0" />
          {SETTINGS_LINK.label}
        </NavLink>

        <button
          type="button"
          onClick={handleLogout}
          className="flex items-center gap-3 border-l-2 border-transparent px-4 py-2.5 text-left text-sm text-[#a1a1a1] transition-colors hover:bg-white/5 hover:text-[#e8e5dc]"
        >
          <LogOut aria-hidden="true" className="size-4 shrink-0" />
          Log out
        </button>
      </div>
    </div>
  )
}