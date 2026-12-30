import React, { useEffect } from 'react'
import { Header } from '../shared/sinema/Header'
import { Footer } from '../shared/sinema/Footer'
import { MovieCarousel } from '../shared/sinema/MovieCarousel'
import type { Nav } from '../shared/sinema/data'
import { catalog, homeRows, useCatalog, useCatalogStatus } from '../shared/sinema/catalog'
import { HeroBanner } from './components/HeroBanner'

type Props = Partial<typeof args> & { onNav?: Nav; watchlist?: string[]; onToggleWatchlist?: (id: string) => void }

export default function Home(props: Props) {
  const { state, signedIn, isAdmin, onNav, watchlist = [], onToggleWatchlist } = { ...args, ...props }
  const movies = useCatalog()
  const catalogStatus = useCatalogStatus()
  const rows = homeRows(movies)

  useEffect(() => {
    void catalog.refreshPublic()
  }, [])
  return (
    <div className="min-h-full bg-ink text-white">
      <Header active="home" signedIn={signedIn} isAdmin={isAdmin} onNav={onNav} />
      <HeroBanner
        loading={state === 'loading' || catalogStatus.loading}
        error={catalogStatus.error}
        onRetry={() => void catalog.refreshPublic()}
        onNav={onNav}
        watchlist={watchlist}
        onToggleWatchlist={onToggleWatchlist}
      />

      <main className="relative z-10 mt-6 space-y-10 sm:mt-8">
        {state === 'loading' || catalogStatus.loading
          ? [0, 1].map((i) => (
              <div key={i} className="px-4 sm:px-6 lg:px-10">
                <div className="mb-3 h-6 w-48 animate-pulse rounded bg-panel" />
                <div className="flex gap-4 overflow-hidden">
                  {Array.from({ length: 8 }).map((_, j) => (
                    <div key={j} className="aspect-[2/3] w-[38%] shrink-0 animate-pulse rounded-xl bg-panel sm:w-[24%] md:w-[19%] lg:w-[15%] xl:w-[12.5%]" />
                  ))}
                </div>
              </div>
            ))
          : rows.filter((r) => r.movies.length > 0).map((r) => (
              <MovieCarousel
                key={r.key}
                title={r.title}
                movies={r.movies}
                onNav={onNav}
                onSeeAll={() => onNav?.({ to: 'browse', category: r.category ?? 'all', genre: r.key === 'action' ? 'Action' : r.key === 'comedy' ? 'Comedy' : undefined })}
              />
            ))}
      </main>
      <Footer onNav={onNav} />
    </div>
  )
}

export const args = {
  state: 'default',
  signedIn: false,
  isAdmin: false,
}

export const argTypes = {
  state: { control: 'radio', options: ['default', 'loading'] },
  signedIn: { control: 'boolean' },
  isAdmin: { control: 'boolean' },
}
