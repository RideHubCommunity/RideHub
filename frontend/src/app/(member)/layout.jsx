"use client"

import ProtectedRoute from "@/auth/ProtectedRoute"
import MemberLayout from "@/components/layout/MemberLayout"

// Every member page needs a login and shows the sidebar layout.
export default function Layout({ children }) {
    return (
        <ProtectedRoute>
            <MemberLayout>{children}</MemberLayout>
        </ProtectedRoute>
    )
}
