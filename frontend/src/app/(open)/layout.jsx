"use client"

import AdaptiveLayout from "@/components/layout/AdaptiveLayout"

// Community, Find a Mechanic and Marketplace are open to everyone:
// visitors get the public header, logged-in members get their sidebar.
export default function Layout({ children }) {
    return <AdaptiveLayout>{children}</AdaptiveLayout>
}
