"use client"

import ProtectedRoute from "@/auth/ProtectedRoute"

// Shop pages: a rider account is sent back to its own home page.
export default function Layout({ children }) {
    return <ProtectedRoute role="shop">{children}</ProtectedRoute>
}
