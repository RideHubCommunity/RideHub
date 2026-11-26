import { Menu } from "lucide-react"
import { Link, NavLink, useLocation } from "react-router-dom"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"

// Keep the links in one place so both menus lead to the same pages.
const navigation = [
  { label: "The Community", to: "/community" },
  { label: "Find a Mechanic", to: "/mechanics" },
  { label: "Marketplace", to: "/marketplace" },
]

export default function PublicHeader() {
  const location = useLocation()

  // Remember which page the menu was opened on. Any navigation (a link,
  // Back or Forward) gives the location a new key, so the menu closes by itself.
  const [menuOpenedAt, setMenuOpenedAt] = useState(null)
  const menuOpen = menuOpenedAt === location.key
  const handleMenuChange = (open) => setMenuOpenedAt(open ? location.key : null)
  const closeMenu = () => setMenuOpenedAt(null)

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#090909] text-[#e8e5dc]">
      <div className="mx-auto flex h-20 max-w-[1440px] items-center justify-between gap-6 px-5 lg:px-8">
        {/* Use a text logo until we add the original exported artwork. */}
        <Link
          to="/"
          aria-label="RideHub home"
          onClick={closeMenu}
          className="flex shrink-0 items-center gap-3 focus-visible:outline-2 focus-visible:outline-offset-4"
        >
          <span
            aria-hidden="true"
            className="grid size-10 place-items-center bg-[#e8e5dc] text-xl font-black italic text-[#090909]"
          >
            R
          </span>
          <span className="text-2xl font-black italic tracking-tight">
            RideHub<span className="text-[#a5444c]">.</span>
          </span>
        </Link>

        <nav aria-label="Main navigation" className="hidden items-center gap-7 lg:flex">
          {navigation.map(({ label, to }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `text-sm font-semibold transition-colors hover:text-[#e8e5dc] ${
                  isActive ? "text-[#e8e5dc]" : "text-[#a1a1a1]"
                }`
              }
            >
              {label}
            </NavLink>
          ))}

          <Link to="/login" className="text-sm font-semibold hover:underline">
            Log in
          </Link>

          <Button
            asChild
            className="h-11 rounded-none bg-[#e8e5dc] px-6 text-black hover:bg-white"
          >
            <Link to="/register">Join RideHub</Link>
          </Button>
        </nav>

        <Sheet open={menuOpen} onOpenChange={handleMenuChange}>

          <SheetTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="rounded-none hover:bg-white/10 hover:text-white lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu aria-hidden="true" className="size-6" />
            </Button>
          </SheetTrigger>

          <SheetContent
            side="right"
            className="w-[min(85vw,360px)] border-white/10 bg-[#111111] text-[#e8e5dc]"
          >
            <SheetHeader>
              <SheetTitle className="text-[#e8e5dc]">RideHub</SheetTitle>
              <SheetDescription className="text-[#a1a1a1]">
                Your ride. Your records. Your people.
              </SheetDescription>
            </SheetHeader>

            <nav
              aria-label="Mobile navigation"
              className="flex flex-col gap-2 px-4 pb-6"
            >
              {navigation.map(({ label, to }) => (
                <NavLink
                  key={to}
                  to={to}
                  onClick={closeMenu}
                  className={({ isActive }) =>
                    `border-l-2 px-4 py-3 font-medium ${
                      isActive
                        ? "border-[#a5444c] bg-white/5 text-[#e8e5dc]"
                        : "border-transparent text-[#a1a1a1] hover:bg-white/5"
                    }`
                  }
                >
                  {label}
                </NavLink>
              ))}

              <Link
                to="/login"
                onClick={closeMenu}
                className="mt-4 px-4 py-3 font-semibold hover:underline"
              >
                Log in
              </Link>

              <Button
                asChild
                className="h-12 rounded-none bg-[#e8e5dc] text-black hover:bg-white"
              >
                <Link to="/register" onClick={closeMenu}>
                  Join RideHub
                </Link>
              </Button>
            </nav>
          </SheetContent>
        </Sheet>
      </div>
    </header>
  )
}