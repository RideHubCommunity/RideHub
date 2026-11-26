import { Menu } from "lucide-react"
import { Suspense, useEffect, useState } from "react"
import { Outlet, useLocation } from "react-router-dom"
import { fetchAllPages } from "@/api/fetchAllPages"
import PageLoading from "@/components/common/PageLoading"
import { MESSAGES_READ_EVENT } from "@/lib/messages"
import { api } from "@/api/client"
import { useAuth } from "@/auth/authContext"
import MemberSidebar from "@/components/layout/MemberSidebar"
import { pageTitleFor } from "@/components/layout/memberNavigation"
import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"

// Each account type keeps its name in a different profile
const PROFILE_ENDPOINTS = { rider: "/riders/me", shop: "/shops/me" }

export default function MemberLayout() {
  const { user } = useAuth()
  const location = useLocation()
  const [profileName, setProfileName] = useState(null)

  // Same pattern as the public header: any navigation closes 
  const [menuOpenedAt, setMenuOpenedAt] = useState(null)
  const menuOpen = menuOpenedAt === location.key
  const handleMenuChange = (open) => setMenuOpenedAt(open ? location.key : null)
  const closeMenu = () => setMenuOpenedAt(null)

  // Show the rider's display name or the shop's business name instead of the email
  useEffect(() => {
    let cancelled = false

    api
      .get(PROFILE_ENDPOINTS[user.role])
      .then((response) => {
        if (!cancelled) {
          setProfileName(response.data.display_name ?? response.data.business_name)
        }
      })
      .catch(() => {
        // Not critical: the sidebar falls back to the email address
      })

    return () => {
      cancelled = true
    }
  }, [user.role])

    // The number on "Messages" in the sidebar. It counts again every 30 seconds,
  // and straight away when the Messages page marks a conversation as read.
  const [unreadCount, setUnreadCount] = useState(0)
  const [unreadCheck, setUnreadCheck] = useState(0)

  useEffect(() => {
    const countAgain = () => setUnreadCheck((current) => current + 1)
    const timer = setInterval(countAgain, 30 * 1000)
    window.addEventListener(MESSAGES_READ_EVENT, countAgain)

    return () => {
      clearInterval(timer)
      window.removeEventListener(MESSAGES_READ_EVENT, countAgain)
    }
  }, [])

  useEffect(() => {
    let cancelled = false

    fetchAllPages("/messages")
      .then((messages) => {
        const unread = messages.filter((message) => message.recipient_id === user.id && !message.is_read)
        if (!cancelled) setUnreadCount(unread.length)
      })
      .catch(() => {
        // Not critical: the badge keeps its last number.
      })

    return () => {
      cancelled = true
    }
  }, [user.id, unreadCheck])

  return (
    <div className="min-h-screen bg-[#090909] text-[#e8e5dc] lg:grid lg:grid-cols-[248px_1fr]">
      <a
        href="#main-content"
        className="sr-only fixed left-4 top-4 z-50 bg-[#e8e5dc] px-4 py-3 text-black focus:not-sr-only"
      >
        Skip to content
      </a>

      {/* Wide screens: the sidebar is always visible and stays put while the page scrolls. */}
      <aside className="hidden border-r border-white/10 bg-[#0d0d0d] lg:sticky lg:top-0 lg:block lg:h-screen lg:overflow-y-auto">
      <MemberSidebar profileName={profileName} unreadCount={unreadCount} />
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex h-20 items-center gap-4 border-b border-white/10 bg-[#090909] px-5 lg:px-10">
          {/* Small screens: the same sidebar opens as a drawer from the left. */}
          <Sheet open={menuOpen} onOpenChange={handleMenuChange}>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="rounded-none hover:bg-white/10 hover:text-white lg:hidden"
                aria-label="Open member menu"
              >
                <Menu aria-hidden="true" className="size-6" />
              </Button>
            </SheetTrigger>
            <SheetContent
              side="left"
              className="w-[min(85vw,300px)] overflow-y-auto border-white/10 bg-[#0d0d0d] p-0 text-[#e8e5dc]"
            >
              {/* Hidden visually, but screen readers still announce the drawer's name */}
              <SheetHeader className="sr-only">
                <SheetTitle>Member menu</SheetTitle>
                <SheetDescription>Pages for your RideHub account.</SheetDescription>
              </SheetHeader>
              <MemberSidebar profileName={profileName} unreadCount={unreadCount} onNavigate={closeMenu} />
            </SheetContent>
          </Sheet>

          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-[#8a8a8a]">
              {user.role === "shop" ? "Workshop" : "RideHub member"}
            </p>
            <p className="text-lg font-semibold uppercase italic tracking-tight">
              {pageTitleFor(location.pathname)}
            </p>
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className="px-5 py-8 lg:px-10 lg:py-10">
                    {/* Pages load the first time they're opened; this shows while one arrives. */}
                    <Suspense fallback={<PageLoading />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  )
}