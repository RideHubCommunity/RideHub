"use client"

import { useSyncExternalStore } from "react"

import AuthProvider from "@/auth/AuthProvider"

const subscribe = () => () => {}

// RideHub keeps the login in the browser (localStorage), which doesn't exist on the server.
// So the server sends the page frame, and the pages themselves are drawn in the browser.
export default function Providers({ children }) {
    const inBrowser = useSyncExternalStore(subscribe, () => true, () => false)

    if (!inBrowser) return null

    return <AuthProvider>{children}</AuthProvider>
}