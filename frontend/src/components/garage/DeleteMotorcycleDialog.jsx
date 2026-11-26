import { useState } from "react"

import { api, getErrorMessage } from "@/api/client"
import {
    AlertDialog,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"

// An alert dialog (not a normal one) because deleting can't be undone


// screen readers announce it as an alert 
export default function DeleteMotorcycleDialog({ open, onOpenChange, motorcycle, onDeleted }) {
    const [error, setError] = useState("")
    const [deleting, setDeleting] = useState(false)
    const name = `${motorcycle.year} ${motorcycle.make} ${motorcycle.model}`

    function handleOpenChange(nextOpen) {
        if (!nextOpen) setError("")
        onOpenChange(nextOpen)
    }

    async function handleDelete() {
        setError("")
        setDeleting(true)

        try {
            await api.delete(`/motorcycles/${motorcycle.id}`)
            onDeleted()
        } catch (err) {
            // The backend refuses (409) while the bike has pending or confirmed appointments.
            setError(getErrorMessage(err))
            setDeleting(false)
        }
    }

    return (
        <AlertDialog open={open} onOpenChange={handleOpenChange}>
            <AlertDialogContent className="rounded-none bg-[#141414] text-[#e8e5dc] ring-white/10">
                <AlertDialogHeader>
                    <AlertDialogTitle>Delete {name}?</AlertDialogTitle>
                    <AlertDialogDescription className="text-[#a1a1a1]">
                        This also deletes its maintenance history, reminders, ride logs and past
                        appointments. This can't be undone.
                    </AlertDialogDescription>
                </AlertDialogHeader>

                {error && (
                    <p role="alert" className="text-sm text-[#e0787f]">
                        {error}
                    </p>
                )}

                <AlertDialogFooter>
                    <AlertDialogCancel className="rounded-none">Cancel</AlertDialogCancel>
                    {/* A plain button, not AlertDialogAction, so the dialog stays open if deleting fails. */}
                    <Button
                        onClick={handleDelete}
                        disabled={deleting}
                        className="rounded-none bg-[#842830] text-white hover:bg-[#9b303a]"
                    >
                        {deleting ? "Deleting…" : "Delete motorcycle"}
                    </Button>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    )
}