import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"

// A labelled input in RideHub's dark form style


// htmlFor links the label to the input, and aria-described by links the hint, so screen readers announce both
export default function FormField({ id, label, hint, className, ...inputProps }) {
  const hintId = hint ? `${id}-hint` : undefined

  return (
    <div className={cn("grid gap-2", className)}>
      <Label htmlFor={id} className="text-xs font-medium text-[#b8b7b2]">
        {label}
      </Label>
      <Input
        id={id}
        aria-describedby={hintId}
        className="h-12 rounded-none border-white/10 bg-[#0b0b0b] px-4 text-[#e8e5dc] placeholder:text-[#6f6f6f] focus-visible:border-[#a5444c] focus-visible:ring-[#a5444c]/30"
        {...inputProps}
      />
      {hint && (
        <p id={hintId} className="text-xs text-[#8a8a8a]">
          {hint}
        </p>
      )}
    </div>
  )
}