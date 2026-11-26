import { Link } from "react-router-dom"
import { homePathFor, useAuth } from "@/auth/authContext"

import Logo from "@/components/brand/Logo"
import { EXPLORE_LINKS } from "@/components/layout/memberNavigation"

// The footer under every public page: logo, tagline and the three public sections.
export default function PublicFooter() {
    const { user } = useAuth()
    return (
        <footer className="border-t border-white/10 bg-[#090909]">
            <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-6 px-5 py-8 lg:px-8">
                <div className="flex flex-wrap items-center gap-4">
                    <Link to={user ? homePathFor(user) : "/"} aria-label="RideHub home" className="inline-flex">
                        <Logo size="sm" />
                    </Link>
                    <p className="text-sm text-[#8a8a8a]">Keep it two wheels down.</p>
                </div>

                <nav aria-label="Explore RideHub">
                    <ul className="flex flex-wrap gap-6 text-sm text-[#a1a1a1]">
                        {EXPLORE_LINKS.map((link) => (
                            <li key={link.to}>
                                <Link to={link.to} className="hover:text-[#e8e5dc]">
                                    {link.label}
                                </Link>
                            </li>
                        ))}
                    </ul>
                </nav>

                <p className="w-full text-xs text-[#6f6f6f]">© {new Date().getFullYear()} RideHub</p>
            </div>
        </footer>
    )
}