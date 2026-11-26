import { Bike, Plus } from "lucide-react"
import { useEffect, useState } from "react"

import { api, getErrorMessage } from "@/api/client"
import MotorcycleFormDialog from "@/components/garage/MotorcycleFormDialog"
import MotorcycleCard from "@/components/garage/MotorcycleCard"
import { Button } from "@/components/ui/button"

const redButtonClass = "h-11 rounded-none bg-[#842830] px-5 text-white hover:bg-[#9b303a]"

export default function GaragePage() {
    const [motorcycles, setMotorcycles] = useState([])
    const [status, setStatus] = useState("loading") // "loading" | "ready" | "error"
    const [loadError, setLoadError] = useState("")
    const [reloadKey, setReloadKey] = useState(0)
    const [dialogOpen, setDialogOpen] = useState(false)
    const [notice, setNotice] = useState("")

    // Load the rider's motorcycles from the database. Changing reloadKey runs it again
    useEffect(() => {
        let cancelled = false

        api.get("/motorcycles")
            .then((response) => {
                if (cancelled) return
                setMotorcycles(response.data)
                setStatus("ready")
            })
            .catch((error) => {
                if (cancelled) return
                setLoadError(getErrorMessage(error))
                setStatus("error")
            })

        return () => {
            cancelled = true
        }
    }, [reloadKey])

    function retry() {
        setStatus("loading")
        setReloadKey((key) => key + 1)
    }

    // The backend returns the saved motorcycle, so add it to the list without reloading
    function handleAdded(motorcycle) {
        setMotorcycles((current) => [...current, motorcycle])
        setNotice(`${motorcycle.year} ${motorcycle.make} ${motorcycle.model} was added to your garage.`)
    }

    return (
        <section aria-labelledby="garage-title">
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-[#a1a1a1]">
                        Your motorcycles
                    </p>
                    <h1
                        id="garage-title"
                        className="mt-2 text-3xl font-semibold uppercase italic tracking-tight sm:text-4xl"
                    >
                        My Garage
                    </h1>
                </div>

                <Button onClick={() => setDialogOpen(true)} className={redButtonClass}>
                    <Plus aria-hidden="true" />
                    Add Motorcycle
                </Button>
            </div>

            {/* Screen readers announce this */}
            <p role="status" className="mt-6 text-sm text-[#b8b7b2] empty:hidden">
                {notice}
            </p>

            <div className="mt-6">
                {status === "loading" && (
                    <p role="status" className="text-[#a1a1a1]">
                        Loading your motorcycles…
                    </p>
                )}

                {status === "error" && (
                    <div role="alert" className="border border-[#a5444c]/40 bg-[#a5444c]/10 p-6">
                        <p>{loadError}</p>
                        <Button onClick={retry} variant="outline" className="mt-4 rounded-none">
                            Try again
                        </Button>
                    </div>
                )}

                {status === "ready" && motorcycles.length === 0 && (
                    <div className="grid place-items-center gap-4 border border-dashed border-white/15 px-6 py-16 text-center">
                        <Bike aria-hidden="true" className="size-10 text-[#6f6f6f]" />
                        <p className="text-[#b8b7b2]">Your garage is empty. Add your first motorcycle.</p>
                        <Button onClick={() => setDialogOpen(true)} className={redButtonClass}>
                            <Plus aria-hidden="true" />
                            Add Motorcycle
                        </Button>
                    </div>
                )}

                {status === "ready" && motorcycles.length > 0 && (
                    <ul className="grid gap-6 xl:grid-cols-2">
                        {motorcycles.map((motorcycle) => (
                            <li key={motorcycle.id}>
                                <MotorcycleCard motorcycle={motorcycle} />
                            </li>
                        ))}
                    </ul>
                )}
            </div>

            <MotorcycleFormDialog open={dialogOpen} onOpenChange={setDialogOpen} onSaved={handleAdded} />            
        </section>
    )
}