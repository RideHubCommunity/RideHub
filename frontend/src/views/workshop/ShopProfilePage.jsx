import { Plus, Wrench } from "lucide-react"
import { useEffect, useState } from "react"

import { api, getErrorMessage } from "@/api/client"
import ConfirmDialog from "@/components/common/ConfirmDialog"
import Initials from "@/components/common/Initials"
import Panel from "@/components/common/Panel"
import RemotePhoto from "@/components/common/RemotePhoto"
import Rating from "@/components/mechanics/Rating"
import MechanicDialog from "@/components/workshop/MechanicDialog"
import ReviewList from "@/components/workshop/ReviewList"
import ShopProfileDialog from "@/components/workshop/ShopProfileDialog"
import { Button } from "@/components/ui/button"
import { splitList } from "@/lib/shops"

const outlineButtonClass = "rounded-none border-white/20 bg-transparent hover:bg-white/10 hover:text-white"

async function loadProfile() {
    const shop = (await api.get("/shops/me")).data
    const mechanics = await api.get(`/shops/${shop.id}/mechanics`)
    return { shop, mechanics: mechanics.data }
}

function yearsLabel(years) {
    return `${years} year${years === 1 ? "" : "s"} of experience`
}

export default function ShopProfilePage() {
    const [state, setState] = useState({ status: "loading" })
    const [reloadKey, setReloadKey] = useState(0)
    const [notice, setNotice] = useState("")

    // Which pop-up is showing ("profile", "mechanic" or "remove-mechanic") and for which mechanic.
    const [dialog, setDialog] = useState({ type: null, open: false })

    useEffect(() => {
        let cancelled = false

        loadProfile()
            .then((data) => {
                if (!cancelled) setState({ status: "ready", ...data })
            })
            .catch((error) => {
                if (!cancelled) setState({ status: "error", message: getErrorMessage(error) })
            })

        return () => {
            cancelled = true
        }
    }, [reloadKey])

    function retry() {
        setState({ status: "loading" })
        setReloadKey((key) => key + 1)
    }

    function openDialog(type, mechanic) {
        setDialog({ type, open: true, mechanic })
    }

    function closeDialog() {
        setDialog((current) => ({ ...current, open: false }))
    }

    function dialogProps(type) {
        return {
            open: dialog.open && dialog.type === type,
            onOpenChange: (open) => {
                if (!open) closeDialog()
            },
        }
    }

    function handleProfileSaved(shop) {
        const renamed = shop.business_name !== state.shop.business_name
        setState((current) => ({ ...current, shop }))
        closeDialog()
        // The sidebar loads the name once, when you log in or refresh.
        setNotice(renamed ? "Profile saved. The sidebar shows the new name after a refresh." : "Profile saved.")
    }

    function handleMechanicSaved(saved) {
        const isEdit = Boolean(dialog.mechanic)
        setState((current) => ({
            ...current,
            mechanics: isEdit
                ? current.mechanics.map((item) => (item.id === saved.id ? saved : item))
                : [...current.mechanics, saved],
        }))
        closeDialog()
        setNotice(isEdit ? `${saved.display_name}'s details were updated.` : `${saved.display_name} joined your team.`)
    }

    async function removeMechanic() {
        const { mechanic } = dialog
        await api.delete(`/shops/me/mechanics/${mechanic.id}`)

        setState((current) => ({ ...current, mechanics: current.mechanics.filter((item) => item.id !== mechanic.id) }))
        closeDialog()
        setNotice(`${mechanic.display_name} was removed from your team.`)
    }

    if (state.status === "loading") {
        return (
            <p role="status" className="text-[#a1a1a1]">
                Loading your shop profile…
            </p>
        )
    }

    if (state.status === "error") {
        return (
            <div role="alert" className="border border-[#a5444c]/40 bg-[#a5444c]/10 p-6">
                <p>{state.message}</p>
                <Button onClick={retry} variant="outline" className="mt-4 rounded-none">
                    Try again
                </Button>
            </div>
        )
    }

    const { shop, mechanics } = state
    const brands = splitList(shop.supported_brands)
    const summary = [shop.location, brands.length > 0 && `${brands.join(", ")} specialists`].filter(Boolean).join(" · ")

    return (
        <div className="grid gap-8">
            <section className="grid border border-white/10 bg-[#111111] md:grid-cols-[3fr_2fr]">
                <RemotePhoto
                    src={shop.image_url}
                    alt={`${shop.business_name} workshop`}
                    Fallback={Wrench}
                    className="aspect-[4/3] md:aspect-auto md:min-h-80"
                />

                <div className="grid content-center gap-4 p-6 sm:p-10">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-[#a1a1a1]">
                        {shop.is_verified ? "Verified professional profile" : "Professional profile"}
                    </p>
                    <h1 className="text-3xl font-semibold uppercase italic tracking-tight sm:text-4xl">
                        {shop.business_name}
                    </h1>
                    <p className="text-sm text-[#a1a1a1]">{summary}</p>
                    <Rating value={shop.average_rating} count={shop.review_count} />

                    {shop.description && <p className="whitespace-pre-line text-sm text-[#b8b7b2]">{shop.description}</p>}

                    {(shop.phone || shop.business_hours) && (
                        <dl className="grid gap-2 text-sm">
                            {shop.phone && (
                                <div className="flex gap-2">
                                    <dt className="text-[#8a8a8a]">Phone:</dt>
                                    <dd>{shop.phone}</dd>
                                </div>
                            )}
                            {shop.business_hours && (
                                <div className="flex gap-2">
                                    <dt className="text-[#8a8a8a]">Hours:</dt>
                                    <dd>{shop.business_hours}</dd>
                                </div>
                            )}
                        </dl>
                    )}

                    <Button
                        variant="outline"
                        onClick={() => openDialog("profile")}
                        className={`h-11 justify-self-start px-5 ${outlineButtonClass}`}
                    >
                        Edit Shop Profile
                    </Button>
                </div>
            </section>

            <p role="status" className="text-sm text-[#b8b7b2] empty:hidden">
                {notice}
            </p>

            <Panel
                title="Team"
                action={
                    <Button
                        onClick={() => openDialog("mechanic")}
                        className="h-10 rounded-none bg-[#842830] px-4 text-white hover:bg-[#9b303a]"
                    >
                        <Plus aria-hidden="true" />
                        Add mechanic
                    </Button>
                }
            >
                {mechanics.length === 0 ? (
                    <p className="text-sm text-[#8a8a8a]">
                        No mechanics listed yet. Add your team so you can name who did each job.
                    </p>
                ) : (
                    <ul className="divide-y divide-white/10">
                        {mechanics.map((mechanic) => (
                            <li key={mechanic.id} className="flex flex-wrap items-center gap-4 py-3">
                                <Initials name={mechanic.display_name} />
                                <div className="min-w-0 flex-1">
                                    <p className="text-sm font-semibold">{mechanic.display_name}</p>
                                    {mechanic.years_experience != null && (
                                        <p className="text-xs text-[#a1a1a1]">{yearsLabel(mechanic.years_experience)}</p>
                                    )}
                                    {mechanic.bio && <p className="mt-1 text-xs text-[#8a8a8a]">{mechanic.bio}</p>}
                                </div>
                                <div className="flex gap-2">
                                    <Button
                                        variant="outline"
                                        onClick={() => openDialog("mechanic", mechanic)}
                                        className={`h-9 px-3 ${outlineButtonClass}`}
                                    >
                                        Edit
                                        <span className="sr-only"> {mechanic.display_name}</span>
                                    </Button>
                                    <Button
                                        variant="outline"
                                        onClick={() => openDialog("remove-mechanic", mechanic)}
                                        className={`h-9 px-3 ${outlineButtonClass}`}
                                    >
                                        Remove
                                        <span className="sr-only"> {mechanic.display_name}</span>
                                    </Button>
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
            </Panel>

            <Panel title="Recent reviews">
                <ReviewList shopId={shop.id} />
            </Panel>

            <ShopProfileDialog {...dialogProps("profile")} shop={shop} onSaved={handleProfileSaved} />
            <MechanicDialog {...dialogProps("mechanic")} mechanic={dialog.mechanic} onSaved={handleMechanicSaved} />
            <ConfirmDialog
                {...dialogProps("remove-mechanic")}
                title={`Remove ${dialog.mechanic?.display_name} from your team?`}
                description="Their past jobs stay in your records, just without a mechanic's name."
                cancelLabel="Keep them"
                confirmLabel="Remove"
                busyLabel="Removing…"
                onConfirm={removeMechanic}
            />
        </div>
    )
}