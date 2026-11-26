import { initialsOf } from "@/lib/names"

// The round initials badge next to a person's name. The name is already written beside it, so screen readers skip the badge.
export default function Initials({ name, className = "" }) {
    return (
        <span
            aria-hidden="true"
            className={`grid size-11 shrink-0 place-items-center rounded-full bg-white/10 text-sm font-semibold ${className}`}
        >
            {initialsOf(name)}
        </span>
    )
}