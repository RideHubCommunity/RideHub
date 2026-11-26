import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"

// A labelled dropdown in RideHub's form style. 

// It uses the browser's own <select>, which works with the keyboard, screen readers and phone pickers

// Pass the <option> elements as children.
export default function SelectField({ id, label, hint, className, children, ...selectProps }) {
    const hintId = hint ? `${id}-hint` : undefined

    return (
        <div className={cn("grid gap-2", className)}>
            <Label htmlFor={id} className="text-xs font-medium text-[#b8b7b2]">
                {label}
            </Label>
            <select
                id={id}
                aria-describedby={hintId}
                className="h-12 rounded-none border border-white/10 bg-[#0b0b0b] px-3 text-sm text-[#e8e5dc] outline-none focus-visible:border-[#a5444c] focus-visible:ring-3 focus-visible:ring-[#a5444c]/30"
                {...selectProps}
            >
                {children}
            </select>
            {hint && (
                <p id={hintId} className="text-xs text-[#8a8a8a]">
                    {hint}
                </p>
            )}
        </div>
    )
}