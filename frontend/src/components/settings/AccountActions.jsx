import { useState } from "react"
import { useNavigate } from "react-router-dom"

import { api } from "@/api/client"
import { useAuth } from "@/auth/authContext"
import ConfirmDialog from "@/components/common/ConfirmDialog"
import { Button } from "@/components/ui/button"

const outlineButtonClass = "h-11 rounded-none border-white/20 bg-transparent px-5 hover:bg-white/10 hover:text-white"

// "Account actions": log out, or delete the account for good.
export default function AccountActions({ role }) {
    const { logout } = useAuth()
    const navigate = useNavigate()
    const [confirming, setConfirming] = useState(false)

    // Leave the member pages first, so they don't flash the login redirect.
    async function logOut() {
        navigate("/", { replace: true })
        await logout()
    }

    async function deleteAccount() {
        await api.delete("/users/me")
        // The account is gone, so drop the saved login too.
        navigate("/", { replace: true })
        await logout()
    }

    const whatGoes =
        role === "shop"
            ? "your shop profile, services, open times, appointments and reviews"
            : "your motorcycles, rides, maintenance records, appointments, posts and listings"

    return (
        <div className="grid gap-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <p className="text-sm text-[#b8b7b2]">Log out of RideHub on this browser.</p>
                <Button variant="outline" onClick={logOut} className={outlineButtonClass}>
                    Log out
                </Button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-5">
                <p className="max-w-md text-sm text-[#b8b7b2]">
                    Delete your account and everything in it. This can't be undone.
                </p>
                <Button
                    variant="outline"
                    onClick={() => setConfirming(true)}
                    className={`${outlineButtonClass} text-[#e0787f] hover:text-[#e0787f]`}
                >
                    Delete account
                </Button>
            </div>

            <ConfirmDialog
                open={confirming}
                onOpenChange={setConfirming}
                title="Delete your RideHub account?"
                description={`This removes your login and ${whatGoes}. Messages you sent stay with the people you sent them to. This can't be undone.`}
                cancelLabel="Keep my account"
                confirmLabel="Delete account"
                busyLabel="Deleting…"
                onConfirm={deleteAccount}
            />
        </div>
    )
}