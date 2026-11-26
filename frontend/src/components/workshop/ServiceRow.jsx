import { Wrench } from "lucide-react"

import { Button } from "@/components/ui/button"
import { formatServicePrice } from "@/lib/shops"

// One service the shop offers: name, short description, price, and Edit.
export default function ServiceRow({ service, onEdit }) {
    return (
        <li className="flex flex-wrap items-center gap-4 border border-white/10 bg-[#151515] px-5 py-4">
            <Wrench aria-hidden="true" className="size-5 shrink-0 text-[#a1a1a1]" />

            <div className="min-w-0 flex-1">
                <h3 className="font-semibold">{service.name}</h3>
                {service.description && <p className="mt-0.5 text-xs text-[#8a8a8a]">{service.description}</p>}
            </div>

            <p className="shrink-0 text-sm font-semibold">{formatServicePrice(service)}</p>
            <Button
                variant="outline"
                onClick={() => onEdit(service)}
                className="h-9 rounded-none border-white/20 bg-transparent px-4 hover:bg-white/10 hover:text-white"
            >
                Edit
                <span className="sr-only"> {service.name}</span>
            </Button>
        </li>
    )
}