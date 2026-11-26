import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"

// A labelled input in RideHub's dark form style


// htmlFor links the label to the input, and aria-describedby links the hint, so screen readers announce both.
export default function FormField({ id, label, hint, className, multiline = false, ...inputProps }) {
  const hintId = hint ? `${id}-hint` : undefined

  // Long text (notes, posts) uses a textarea. everything else is a normal input.
  const Control = multiline ? Textarea : Input

  return (
    <div className={cn("grid gap-2", className)}>
      <Label htmlFor={id} className="text-xs font-medium text-[#b8b7b2]">
        {label}
      </Label>
      <Control
        id={id}
        aria-describedby={hintId}
        className={cn(
          "rounded-none border-white/10 bg-[#0b0b0b] px-4 text-[#e8e5dc] placeholder:text-[#6f6f6f] focus-visible:border-[#a5444c] focus-visible:ring-[#a5444c]/30",
          multiline ? "min-h-28 py-3" : "h-12"
        )}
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