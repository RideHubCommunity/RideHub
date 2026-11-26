import { Link } from "react-router-dom"
import { Button } from "@/components/ui/button"

export default function HomePage() {
  return (
    <section className="mx-auto flex min-h-[70vh] max-w-[1440px] flex-col justify-center px-5 py-20 lg:px-8">
      <p className="mb-6 text-xs font-semibold uppercase tracking-[0.25em] text-[#a1a1a1]">
        Built for the whole ride
      </p>

      <h1 className="max-w-4xl text-4xl font-bold uppercase leading-tight tracking-tight sm:text-5xl lg:text-6xl">
        For the people who ride.
        <span className="mt-3 block text-[#929595]">
          And the people who keep them moving.
        </span>
      </h1>

      <p className="mt-8 max-w-2xl text-lg leading-relaxed text-[#b8b7b2]">
        RideHub brings riders, mechanics, motorcycles, rides, maintenance,
        and parts together in one connected platform.
      </p>

      {/* These links work now; the account forms come in the authentication step. */}
      <div className="mt-10 flex flex-wrap gap-4">
        <Button
          asChild
          className="h-12 rounded-none bg-[#842830] px-7 text-white hover:bg-[#9b303a]"
        >
          <Link to="/register">Join RideHub</Link>
        </Button>

        <Button
          asChild
          variant="outline"
          className="h-12 rounded-none border-white/25 bg-transparent px-7 text-[#e8e5dc] hover:bg-white/10 hover:text-white"
        >
          <Link to="/community">Explore RideHub</Link>
        </Button>
      </div>
    </section>
  )
}