import React from 'react'
import { Play } from 'lucide-react'
import { Header } from '../shared/sinema/Header'
import { Footer } from '../shared/sinema/Footer'
import { MovieCarousel } from '../shared/sinema/MovieCarousel'
import { CONTINUE, type Nav } from '../shared/sinema/data'
import { useCatalog, catalog, homeRows } from '../shared/sinema/catalog'
import { HeroBanner } from './components/HeroBanner'

type Props = Partial<typeof args> & { onNav?: Nav; watchlist?: string[]; onToggleWatchlist?: (id: string) => void }

export default function Home(props: Props) {
  const { state, signedIn, isAdmin, onNav, watchlist = [], onToggleWatchlist } = { ...args, ...props }
  const movies = useCatalog()
  const rows = homeRows(movies)
  return (
    <div className="min-h-full bg-ink text-white">
      <Header active="home" signedIn={signedIn} isAdmin={isAdmin} onNav={onNav} />
      <HeroBanner loading={state === 'loading'} onNav={onNav} watchlist={watchlist} onToggleWatchlist={onToggleWatchlist} />

      <main className="relative z-10 mt-6 space-y-10 sm:mt-8">
        {signedIn && state !== 'loading' && (
          <section className="px-4 sm:px-6 lg:px-10">
            <h2 className="mb-3 flex items-center gap-3 text-lg font-bold sm:text-2xl">
              <span className="h-6 w-1 rounded-full bg-red" /> Continue Watching
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {CONTINUE.map((c) => {
                const m = catalog.byId(c.id)
                return (
                  <button key={c.id} onClick={() => onNav?.({ to: 'watch', id: m.id })} className="group flex items-center gap-4 overflow-hidden rounded-xl bg-coal p-2 pr-4 text-left ring-1 ring-white/5 hover:ring-white/20">
                    <div className="relative aspect-video w-36 shrink-0 overflow-hidden rounded-lg">
                      <img src={m.backdrop} alt="" className="h-full w-full object-cover" />
                      <span className="absolute inset-0 grid place-items-center bg-black/30 opacity-0 transition-opacity duration-150 group-hover:opacity-100">
                        <Play className="h-7 w-7 fill-white" />
                      </span>
                      <span className="absolute inset-x-0 bottom-0 h-1 bg-white/20"><span className="block h-full bg-red" style={{ width: `${c.progress * 100}%` }} /></span>
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{m.title}</p>
                      <p className="mt-1 text-xs text-dim">{c.left}</p>
                    </div>
                  </button>
                )
              })}
            </div>
          </section>
        )}

        {state === 'loading'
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
