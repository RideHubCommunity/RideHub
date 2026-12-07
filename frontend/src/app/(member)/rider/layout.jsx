"use client"

import ProtectedRoute from "@/auth/ProtectedRoute"

// Rider pages: a shop account is sent back to its own home page.
export default function Layout({ children }) {
    return <ProtectedRoute role="rider">{children}</ProtectedRoute>
}
