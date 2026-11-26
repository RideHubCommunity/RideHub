import { Wrench } from "lucide-react"

import Initials from "@/components/common/Initials"

// Shops get the red wrench badge from the Figma; riders get their initials.
export default function PersonAvatar({ person }) {
    if (person.role === "shop") {
        return (
            <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full bg-[#842830]">
                <Wrench className="size-4" />
            </span>
        )
    }
    return <Initials name={person.display_name} />
}