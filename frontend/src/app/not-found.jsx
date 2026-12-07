"use client"

import PublicLayout from "@/components/layout/PublicLayout"
import { Link } from "@/lib/router"

// Shown for any address that isn't a RideHub page.
export default function NotFound() {
    return (
        <PublicLayout>
            <section className="mx-auto max-w-6xl px-5 py-20">
                <h1 className="text-3xl font-bold">Page not found</h1>
                <p className="mt-4 text-[#a1a1a1]">
                    Check the address or return to the home page.
                </p>
                <Link to="/" className="mt-6 inline-block underline underline-offset-4">
                    Back to RideHub
                </Link>
            </section>
        </PublicLayout>
    )
}