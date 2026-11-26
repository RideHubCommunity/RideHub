// One number in a row of summary numbers. Put several inside a <dl>


// the label is the <dt> and the number is the <dd>, so screen readers read them as pairs
export default function StatTile({ label, value, detail }) {
    return (
        <div className="bg-[#111111] p-5">
            <dt className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#8a8a8a]">
                {label}
            </dt>
            <dd className="mt-2 text-2xl font-semibold">{value}</dd>
            {detail && <dd className="mt-1 truncate text-xs text-[#8a8a8a]">{detail}</dd>}
        </div>
    )
}