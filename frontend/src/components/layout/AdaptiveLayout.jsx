import { useAuth } from "@/auth/authContext"
import MemberLayout from "@/components/layout/MemberLayout"
import PublicLayout from "@/components/layout/PublicLayout"

// Community, Find a Mechanic and Marketplace are open to everyone

// Visitors see them with the public header

// logged-in members see them inside their sidebar layout

// Both layouts show the page itself (children) inside their own frame.
export default function AdaptiveLayout({ children }) {
    const { user, status } = useAuth()

    if (status === "checking") {
        return (
            <p role="status" className="min-h-screen bg-[#090909] px-5 py-20 text-center text-[#a1a1a1]">
                Checking your session…
            </p>
        )
    }

    return user ? <MemberLayout>{children}</MemberLayout> : <PublicLayout padded>{children}</PublicLayout>
}