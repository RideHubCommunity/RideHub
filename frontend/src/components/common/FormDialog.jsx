import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog"

// The shared frame for RideHub's form pop-ups: eyebrow, title, description, then the form passed in as children


// Radix only renders the content while the dialog is open, so the form inside is created fresh each time it opens. That is what resets it between uses
export default function FormDialog({
    open,
    onOpenChange,
    eyebrow,
    title,
    description,
    wide = true,
    children,
}) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent
                className={`max-h-[90vh] overflow-y-auto rounded-none bg-[#141414] p-6 text-[#e8e5dc] ring-white/10 sm:p-8 ${
                    wide ? "sm:max-w-2xl" : "sm:max-w-md"
                }`}
            >
                <DialogHeader>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-[#a1a1a1]">
                        {eyebrow}
                    </p>
                    <DialogTitle className="text-3xl font-semibold uppercase italic tracking-tight">
                        {title}
                    </DialogTitle>
                    <DialogDescription className="text-[#a1a1a1]">{description}</DialogDescription>
                </DialogHeader>
                {children}
            </DialogContent>
        </Dialog>
    )
}