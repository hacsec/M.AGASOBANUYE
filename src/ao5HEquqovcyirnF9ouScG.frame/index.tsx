import React, { useEffect, useMemo, useState } from 'react'
import { SearchX, SlidersHorizontal, X } from 'lucide-react'
import { Header } from '../shared/sinema/Header'
import { Footer } from '../shared/sinema/Footer'
import { MovieCard } from '../shared/sinema/MovieCard'
import { CATEGORY_LABEL, type Nav } from '../shared/sinema/data'
import { catalog, useCatalog, useCatalogStatus, moviesInCategory } from '../shared/sinema/catalog'

type Props = Partial<typeof args> & { onNav?: Nav }

export default function Browse(props: Props) {
  const { category, query, genre, signedIn, isAdmin, onNav } = { ...args, ...props }
  const [cat, setCat] = useState(category)
  const [g, setG] = useState(genre)
  const [sort, setSort] = useState('popular')
  const [year, setYear] = useState('any')
  const [page, setPage] = useState(1)
  const [showFilters, setShowFilters] = useState(false)
  const movies = useCatalog()
  const catalogStatus = useCatalogStatus()

  useEffect(() => { setCat(category); setG(genre); setPage(1) }, [category, genre, query])
  useEffect(() => {
    void catalog.refreshPublic({
      q: query,
      genre: g || undefined,
      year: year !== 'any' ? Number(year) : undefined,
      category: cat,
      sort: sort === 'newest' ? 'newest' : sort === 'rating' ? 'rating' : 'popular',
    })
  }, [cat, g, year, query, sort])

  const results = useMemo(() => {
    let list = moviesInCategory(movies, cat)
    return [...list].sort((a, b) => (sort === 'rating' ? b.rating - a.rating : sort === 'newest' ? b.year - a.year : b.views - a.views))
  }, [movies, cat, sort])

  const PER = 12
  const pages = Math.max(1, Math.ceil(results.length / PER))
  const shown = results.slice((page - 1) * PER, page * PER)
  const heading = query ? `Results for “${query}”` : g ? `${g} · ${CATEGORY_LABEL[cat]}` : CATEGORY_LABEL[cat]
  const active = query ? '' : cat === 'all' ? 'movie' : cat

  return (
    <div className="min-h-full bg-ink text-white">
      <Header active={active} signedIn={signedIn} isAdmin={isAdmin} onNav={onNav} initialQuery={query} />
      <main className="mx-auto max-w-[1600px] px-4 pt-8 sm:px-6 lg:px-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold sm:text-4xl">{heading}</h1>
            <p className="mt-1 text-sm text-dim">{results.length} {results.length === 1 ? 'title' : 'titles'}</p>
          </div>
          <div className="flex items-center gap-2">
            <select value={sort} onChange={(e) => setSort(e.target.value)} className="rounded-lg border border-line bg-coal px-3 py-2 text-sm">
              <option value="popular">Most watched</option>
              <option value="rating">Top rated</option>
              <option value="newest">Newest</option>
            </select>
            <button onClick={() => setShowFilters((s) => !s)} className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm ${showFilters ? 'border-red text-white' : 'border-line text-muted'} md:hidden`}>
              <SlidersHorizontal className="h-4 w-4" /> Filters
            </button>
          </div>
        </div>

        <div className="no-scrollbar mt-6 flex gap-2 overflow-x-auto">
          {['all', 'movie', 'series', 'african', 'agasobanuye'].map((c) => (
            <button key={c} onClick={() => { setCat(c); setPage(1) }} className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition-colors duration-150 ${cat === c ? 'bg-white text-black' : 'bg-coal text-muted hover:text-white'}`}>
              {CATEGORY_LABEL[c]}
            </button>
          ))}
        </div>

        <div className={`${showFilters ? 'flex' : 'hidden'} mt-4 flex-wrap items-center gap-2 border-b border-line pb-5 md:flex`}>
          <span className="mr-1 text-sm text-dim">Genre</span>
          {GENRES.map((x) => (
            <button key={x} onClick={() => { setG(g === x ? '' : x); setPage(1) }} className={`rounded-md border px-3 py-1.5 text-xs font-medium ${g === x ? 'border-red bg-red/15 text-white' : 'border-line text-muted hover:border-white/30'}`}>
              {x}
            </button>
          ))}
          <span className="ml-3 mr-1 text-sm text-dim">Year</span>
          <select value={year} onChange={(e) => { setYear(e.target.value); setPage(1) }} className="rounded-md border border-line bg-coal px-2 py-1.5 text-xs">
            <option value="any">Any</option>
            {[2025, 2024, 2023].map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
          {(g || year !== 'any') && (
            <button onClick={() => { setG(''); setYear('any') }} className="ml-2 flex items-center gap-1 text-xs text-red hover:text-white"><X className="h-3.5 w-3.5" /> Clear</button>
          )}
        </div>

        {catalogStatus.loading ? (
          <p role="status" className="py-24 text-center text-sm text-dim">Loading movies…</p>
        ) : catalogStatus.error ? (
          <div className="grid place-items-center py-24 text-center">
            <p role="alert" className="text-sm text-red">{catalogStatus.error}</p>
            <button onClick={() => void catalog.refreshPublic()} className="mt-4 rounded-full bg-red px-6 py-2.5 text-sm font-semibold">Try again</button>
          </div>
        ) : shown.length === 0 ? (
          <div className="grid place-items-center py-24 text-center">
            <SearchX className="h-12 w-12 text-dim" />
            <p className="mt-4 text-xl font-semibold">No titles match</p>
            <p className="mt-2 max-w-sm text-sm text-dim">Try a different spelling, a narrator’s name, or clear the filters to see everything in {CATEGORY_LABEL[cat]}.</p>
            <button onClick={() => { setG(''); setYear('any'); setCat('all'); onNav?.({ to: 'browse', category: 'all' }) }} className="mt-6 rounded-full bg-red px-6 py-2.5 text-sm font-semibold hover:bg-red-deep">Show all titles</button>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {shown.map((m) => <MovieCard key={m.id} movie={m} onNav={onNav} />)}
          </div>
        )}

        {pages > 1 && (
          <div className="mt-10 flex justify-center gap-2">
            {Array.from({ length: pages }).map((_, n) => (
              <button key={n} onClick={() => setPage(n + 1)} className={`h-10 w-10 rounded-lg text-sm font-semibold ${page === n + 1 ? 'bg-red' : 'bg-coal text-muted hover:text-white'}`}>{n + 1}</button>
            ))}
          </div>
        )}
      </main>
      <Footer onNav={onNav} />
    </div>
  )
}

export const args = {
  category: 'all',
  query: '',
  genre: '',
  signedIn: false,
  isAdmin: false,
}

export const argTypes = {
  category: { control: 'select', options: ['all', 'movie', 'series', 'african', 'agasobanuye'] },
  query: { control: 'text' },
  genre: { control: 'select', options: ['', 'Action', 'Drama', 'Comedy', 'Thriller', 'Sci-Fi'] },
}

const GENRES = ['Action', 'Drama', 'Comedy', 'Thriller', 'Sci-Fi', 'Crime', 'Adventure', 'History', 'Family', 'Horror', 'Romance']
