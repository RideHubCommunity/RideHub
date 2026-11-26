import { Suspense } from "react"
import PageLoading from "@/components/common/PageLoading"
import { Outlet } from "react-router-dom"
import PublicHeader from "@/components/layout/PublicHeader"
import PublicFooter from "@/components/layout/PublicFooter"

export default function PublicLayout({ padded = false }) {
  return (
    <div className="flex min-h-screen flex-col bg-[#090909] text-[#e8e5dc]">
      {/* Let keyboard users jump past the navigation. */}
      <a
        href="#main-content"
        className="sr-only fixed left-4 top-4 z-50 bg-[#e8e5dc] px-4 py-3 text-black focus:not-sr-only"
      >
        Skip to content
      </a>

      <PublicHeader />

      <main id="main-content" tabIndex={-1} className={padded ? "flex-1 px-5 py-12 lg:px-8" : "flex-1"}>
        <Suspense fallback={<PageLoading />}>
          <Outlet />
        </Suspense>
      </main>

      <PublicFooter />
    </div>
  )
}