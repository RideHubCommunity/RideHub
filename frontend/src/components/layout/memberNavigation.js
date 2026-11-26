import {
    Bike,
    BookOpen,
    Bookmark,
    CalendarDays,
    CircleCheck,
    ClipboardList,
    Cog,
    Inbox,
    LayoutDashboard,
    MessageSquare,
    Settings,
    Star,
    Store,
    Tag,
    UserRound,
    Users,
    Wrench,
  } from "lucide-react"
  
  // One list of member links, used by the sidebar, the drawer, the page title and the routes in App.jsx, so they can't drift apart.
  
  // Public browsing pages, linked from both account types
  export const EXPLORE_LINKS = [
    { label: "Community Feed", to: "/community", Icon: Users },
    { label: "Find a Mechanic", to: "/mechanics", Icon: Wrench },
    { label: "Marketplace", to: "/marketplace", Icon: Store },
  ]
  
  export const RIDER_LINKS = [
    { label: "Overview", to: "/rider", Icon: LayoutDashboard, end: true },    
    { label: "My Garage", to: "/rider/garage", Icon: Bike },
    { label: "Riding Journal", to: "/rider/journal", Icon: BookOpen },
    { label: "Maintenance", to: "/rider/maintenance", Icon: Cog },
    { label: "Appointments", to: "/rider/appointments", Icon: CalendarDays },
  ]
  
  export const SHOP_LINKS = [
    { label: "Overview", to: "/workshop", Icon: LayoutDashboard, end: true },    
    { label: "Booking Requests", to: "/workshop/bookings", Icon: Inbox },
    { label: "Schedule", to: "/workshop/schedule", Icon: CalendarDays },
    { label: "Services & Availability", to: "/workshop/services", Icon: ClipboardList },
    { label: "Completed Jobs", to: "/workshop/completed", Icon: CircleCheck },
    { label: "Shop Profile & Reviews", to: "/workshop/profile", Icon: Star },
  ]
  
  // Pages every logged-in account has
  // Pages every logged-in account has. The Figma shows them for riders and mechanics alike.
  export const SHARED_LINKS = [
    { label: "Messages", to: "/messages", Icon: MessageSquare },
    { label: "Saved Items", to: "/saved", Icon: Bookmark },
    { label: "My Listings", to: "/my-listings", Icon: Tag },
  ]
  
  export const SETTINGS_LINK = { label: "Settings", to: "/settings", Icon: Settings }
  // The rider's own profile. It opens from the name at the bottom of the sidebar, like the Figma.
  export const PROFILE_LINK = { label: "Profile", to: "/rider/profile", Icon: UserRound }
  
  // The sidebar section that depends on the account type
  export function memberSectionFor(role) {
    return role === "shop"
      ? { title: "Workshop", links: [...SHOP_LINKS, ...SHARED_LINKS] }
      : { title: "Personal", links: [...RIDER_LINKS, ...SHARED_LINKS] }
  }
  
  // Pages that aren't in the sidebar but still need a title in the top bar.
const DETAIL_PAGE_TITLES = [{ pattern: /^\/rider\/garage\/[^/]+$/, title: "Motorcycle Details" }]

// The top bar shows the name of the member page at the current address.
export function pageTitleFor(pathname) {
    const allLinks = [...EXPLORE_LINKS, ...RIDER_LINKS, ...SHOP_LINKS, ...SHARED_LINKS, SETTINGS_LINK, PROFILE_LINK]
  const link = allLinks.find((item) => item.to === pathname)
  if (link) return link.label

  return DETAIL_PAGE_TITLES.find(({ pattern }) => pattern.test(pathname))?.title ?? "RideHub"
}