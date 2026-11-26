import { useState } from "react"

import { getErrorMessage } from "@/api/client"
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

// The buttons live in their own component so the error and the "busy" state start fresh each time the dialog opens (Radix removes closed content).
function ConfirmActions({ cancelLabel, confirmLabel, busyLabel, onConfirm }) {
    const [error, setError] = useState("")
    const [busy, setBusy] = useState(false)

    async function handleConfirm() {
        setError("")
        setBusy(true)

        try {
            await onConfirm()
        } catch (err) {
            setError(getErrorMessage(err))
            setBusy(false)
        }
    }

    return (
        <>
            {error && (
                <p role="alert" className="text-sm text-[#e0787f]">
                    {error}
                </p>
            )}

            <AlertDialogFooter>
            <AlertDialogCancel className="rounded-none">{cancelLabel}</AlertDialogCancel>
                {/* A plain button, not AlertDialogAction, so the dialog stays open if the action fails. */}
                <Button
                    onClick={handleConfirm}
                    disabled={busy}
                    className="rounded-none bg-[#842830] text-white hover:bg-[#9b303a]"
                >
                    {busy ? busyLabel : confirmLabel}
                </Button>
            </AlertDialogFooter>
        </>
    )
}

// An "are you sure?" pop-up for actions that can't be undone, like deleting.
export default function ConfirmDialog({
    open,
    onOpenChange,
    title,
    description,
    cancelLabel = "Cancel",
    confirmLabel,
    busyLabel = "Working…",
    onConfirm,
}) {
    return (
        <AlertDialog open={open} onOpenChange={onOpenChange}>
            <AlertDialogContent className="rounded-none bg-[#141414] text-[#e8e5dc] ring-white/10">
                <AlertDialogHeader>
                    <AlertDialogTitle>{title}</AlertDialogTitle>
                    <AlertDialogDescription className="text-[#a1a1a1]">{description}</AlertDialogDescription>
                </AlertDialogHeader>
                <ConfirmActions
                    cancelLabel={cancelLabel}
                    confirmLabel={confirmLabel}
                    busyLabel={busyLabel}
                    onConfirm={onConfirm}
                />
            </AlertDialogContent>
        </AlertDialog>
    )
}