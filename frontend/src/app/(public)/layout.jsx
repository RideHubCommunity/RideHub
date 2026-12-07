"use client"

import PublicLayout from "@/components/layout/PublicLayout"

// Landing page, login and register: the public header and footer.
export default function Layout({ children }) {
    return <PublicLayout>{children}</PublicLayout>
}
