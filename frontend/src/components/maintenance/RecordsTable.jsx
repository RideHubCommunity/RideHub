import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table"
import { formatDate, formatKm, formatMoney } from "@/lib/format"
import { isWorkshopRecord } from "@/lib/maintenance"

const COLUMNS = ["Date", "Motorcycle", "Work completed", "Mileage", "Recorded by", "Cost"]
const actionClass = "text-xs text-[#a1a1a1] underline-offset-4 hover:text-[#e8e5dc] hover:underline"

// Maintenance history as a table. On narrow screens the table scrolls sideways (shadcn's Table already wraps it in a scrolling box) instead of squashing the columns
export default function RecordsTable({ records, bikesById, onEdit, onDelete }) {
    return (
        <div className="border border-white/10 bg-[#111111]">
            <Table className="min-w-[48rem]">
                <TableHeader>
                    <TableRow className="border-white/10 hover:bg-transparent">
                        {COLUMNS.map((column) => (
                            <TableHead
                                key={column}
                                className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#8a8a8a]"
                            >
                                {column}
                            </TableHead>
                        ))}
                        <TableHead>
                            <span className="sr-only">Actions</span>
                        </TableHead>
                    </TableRow>
                </TableHeader>

                <TableBody>
                    {records.map((record) => {
                        const bike = bikesById.get(record.motorcycle_id)
                        const byWorkshop = isWorkshopRecord(record)

                        return (
                            <TableRow key={record.id} className="border-white/10 hover:bg-white/5">
                                <TableCell>{formatDate(record.service_date)}</TableCell>
                                <TableCell>{bike ? `${bike.make} ${bike.model}` : "—"}</TableCell>
                                <TableCell className="whitespace-normal">{record.service_type}</TableCell>
                                <TableCell>{record.mileage != null ? formatKm(record.mileage) : "—"}</TableCell>
                                <TableCell>
                                    <span className="inline-flex items-center gap-2">
                                        <span
                                            aria-hidden="true"
                                            className={`size-1.5 rounded-full ${
                                                byWorkshop ? "bg-[#d9b26f]" : "bg-[#8a8a8a]"
                                            }`}
                                        />
                                        {byWorkshop ? "Workshop" : "Owner"}
                                    </span>
                                </TableCell>
                                <TableCell>{record.cost != null ? formatMoney(record.cost) : "—"}</TableCell>
                                <TableCell className="text-right">
                                    {/* Records the shop made from an appointment stay as the shop recorded them. */}
                                    {!byWorkshop && (
                                        <div className="flex justify-end gap-3">
                                            <button type="button" onClick={() => onEdit(record)} className={actionClass}>
                                                Edit<span className="sr-only"> {record.service_type}</span>
                                            </button>
                                            <button type="button" onClick={() => onDelete(record)} className={actionClass}>
                                                Delete<span className="sr-only"> {record.service_type}</span>
                                            </button>
                                        </div>
                                    )}
                                </TableCell>
                            </TableRow>
                        )
                    })}
                </TableBody>
            </Table>
        </div>
    )
}