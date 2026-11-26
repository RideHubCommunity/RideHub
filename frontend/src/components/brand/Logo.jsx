// text logo


// The parent link supplies the accessible name ("RideHub home")
export default function Logo({ size = "md" }) {
    const small = size === "sm"
  
    return (
      <span className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className={`grid place-items-center bg-[#e8e5dc] font-black italic text-[#090909] ${
            small ? "size-8 text-base" : "size-10 text-xl"
          }`}
        >
          R
        </span>
        <span className={`font-black italic tracking-tight ${small ? "text-xl" : "text-2xl"}`}>
          RideHub<span className="text-[#a5444c]">.</span>
        </span>
      </span>
    )
  }