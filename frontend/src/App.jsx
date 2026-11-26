import { Button } from "@/components/ui/button"

export default function App() {
  return (
    // A temporary screen to check our styling before building the real pages.
    <main className="flex min-h-screen items-center justify-center bg-zinc-950 px-6 text-stone-100">
      <section className="w-full max-w-lg space-y-6">
        <p className="text-sm font-semibold uppercase tracking-widest text-red-500">
          RideHub
        </p>

        <h1 className="text-4xl font-bold tracking-tight">
          Your next ride starts here.
        </h1>

        <p className="text-stone-400">
          Our frontend setup is ready. Next, we’ll build the navigation
          and connect the pages.
        </p>

        {/* Disabled until we connect this button to the registration page. */}
        <Button
          disabled
          className="bg-red-600 text-white hover:bg-red-700"
        >
          Join RideHub
        </Button>
      </section>
    </main>
  )
}