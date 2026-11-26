import { useEffect, useState } from "react"
import { Link } from "react-router-dom"

import { api, getErrorMessage } from "@/api/client"
import { useAuth } from "@/auth/authContext"
import Panel from "@/components/common/Panel"
import AccountActions from "@/components/settings/AccountActions"
import AccountSecurity from "@/components/settings/AccountSecurity"
import RiderProfileForm from "@/components/settings/RiderProfileForm"
import { Button } from "@/components/ui/button"
import { localDateKey } from "@/lib/datetime"
import { formatDate } from "@/lib/format"

// The account (email, join date) for everyone, plus the rider profile for riders.
async function loadSettings(isRider) {
    const [account, rider] = await Promise.all([
        api.get("/users/me"),
        isRider ? api.get("/riders/me") : Promise.resolve(null),
    ])
    return { account: account.data, rider: rider?.data ?? null }
}

export default function SettingsPage() {
    const { user } = useAuth()
    const isRider = user.role === "rider"
    const [state, setState] = useState({ status: "loading" })
    const [reloadKey, setReloadKey] = useState(0)

    useEffect(() => {
        let cancelled = false

        loadSettings(isRider)
            .then((data) => {
                if (!cancelled) setState({ status: "ready", ...data })
            })
            .catch((error) => {
                if (!cancelled) setState({ status: "error", message: getErrorMessage(error) })
            })

        return () => {
            cancelled = true
        }
    }, [isRider, reloadKey])

    if (state.status === "loading") {
        return (
            <p role="status" className="text-[#a1a1a1]">
                Loading your settings…
            </p>
        )
    }

    if (state.status === "error") {
        return (
            <div role="alert" className="border border-[#a5444c]/40 bg-[#a5444c]/10 p-6">
                <p>{state.message}</p>
                <Button
                    onClick={() => {
                        setState({ status: "loading" })
                        setReloadKey((key) => key + 1)
                    }}
                    variant="outline"
                    className="mt-4 rounded-none"
                >
                    Try again
                </Button>
            </div>
        )
    }

    const { account, rider } = state
    const sections = [
        { id: "profile", label: isRider ? "Profile information" : "Shop profile" },
        { id: "security", label: "Account & security" },
        { id: "account", label: "Account actions" },
    ]

    return (
        <div className="grid gap-8">
            <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-[#a1a1a1]">Your account</p>
                <h1 className="mt-2 text-3xl font-semibold uppercase italic tracking-tight sm:text-4xl">Settings</h1>
                <p className="mt-2 text-sm text-[#8a8a8a]">
                    {account.email} · member since {formatDate(localDateKey(account.created_at))}
                </p>
            </div>

            <div className="grid items-start gap-8 lg:grid-cols-[13rem_minmax(0,1fr)]">
                {/* Links to the sections below; the browser scrolls to each one's id. */}
                <nav aria-label="Settings sections" className="lg:sticky lg:top-6">
                    <ul className="flex flex-wrap gap-1 lg:grid">
                        {sections.map((section) => (
                            <li key={section.id}>
                                <a
                                    href={`#${section.id}`}
                                    className="block border-l-2 border-transparent px-4 py-2.5 text-sm text-[#a1a1a1] hover:border-[#a5444c] hover:bg-white/5 hover:text-[#e8e5dc]"
                                >
                                    {section.label}
                                </a>
                            </li>
                        ))}
                    </ul>
                </nav>

                <div className="grid max-w-3xl gap-6">
                    <div id="profile" className="scroll-mt-6">
                        <Panel title={sections[0].label}>
                            {isRider ? (
                                <RiderProfileForm
                                    rider={rider}
                                    onSaved={(saved) => setState((current) => ({ ...current, rider: saved }))}
                                />
                            ) : (
                                <p className="text-sm text-[#b8b7b2]">
                                    Your shop's name, photo, hours and team are on{" "}
                                    <Link to="/workshop/profile" className="underline underline-offset-4">
                                        Shop Profile & Reviews
                                    </Link>
                                    .
                                </p>
                            )}
                        </Panel>
                    </div>

                    <div id="security" className="scroll-mt-6">
                        <Panel title="Account & security">
                            <AccountSecurity
                                account={account}
                                onAccountChanged={(saved) => setState((current) => ({ ...current, account: saved }))}
                            />
                        </Panel>
                    </div>

                    <div id="account" className="scroll-mt-6">
                        <Panel title="Account actions">
                            <AccountActions role={user.role} />
                        </Panel>
                    </div>

                    <p className="text-xs text-[#8a8a8a]">
                        Notification, privacy and role settings aren't available yet.
                    </p>
                </div>
            </div>
        </div>
    )
}