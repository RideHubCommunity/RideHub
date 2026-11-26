import { Link } from "react-router-dom"

import Logo from "@/components/brand/Logo"

// Shared frame for the login and signup screens


// They are real pages, so /login and /register work as direct links
export default function AuthPanel({ eyebrow, title, children }) {
  return (
    <section className="flex min-h-[calc(100vh-5rem)] items-center justify-center px-5 py-12">
      <div className="w-full max-w-md border border-white/10 bg-[#141414] px-6 py-10 sm:px-10">
        <Link
          to="/"
          aria-label="RideHub home"
          className="inline-flex focus-visible:outline-2 focus-visible:outline-offset-4"
        >
          <Logo size="sm" />
        </Link>

        <p className="mt-8 text-[11px] font-semibold uppercase tracking-[0.25em] text-[#a1a1a1]">
          {eyebrow}
        </p>
        <h1 className="mt-2 text-3xl font-semibold uppercase italic tracking-tight sm:text-4xl">
          {title}
        </h1>

        <div className="mt-8">{children}</div>
      </div>
    </section>
  )
}