import React, { useEffect, useState } from 'react'
import { SearchX, SlidersHorizontal, X } from 'lucide-react'
import { Header } from '../shared/sinema/Header'
import { Footer } from '../shared/sinema/Footer'
import { MovieCard } from '../shared/sinema/MovieCard'
import { CATEGORY_LABEL, type Movie, type Nav } from '../shared/sinema/data'
import { getGenres, queryPublicMovies } from '../shared/sinema/api'

type Props = Partial<typeof args> & { onNav?: Nav }

const DEFAULT_GENRES = ['Action', 'Drama', 'Comedy', 'Thriller', 'Sci-Fi', 'Crime', 'Adventure', 'History', 'Family', 'Horror', 'Romance']
const CURRENT_YEAR = new Date().getFullYear()
const YEAR_OPTIONS = Array.from({ length: Math.max(10, CURRENT_YEAR - 2015 + 1) }, (_, idx) => CURRENT_YEAR - idx)

export default function Browse(props: Props) {
  const { category, query, genre, signedIn, isAdmin, onNav } = { ...args, ...props }
  const [cat, setCat] = useState(category)
  const [g, setG] = useState(genre)
  const [sort, setSort] = useState<'popular' | 'rating' | 'newest'>('popular')
  const [year, setYear] = useState('any')
  const [page, setPage] = useState(1)
  const [showFilters, setShowFilters] = useState(false)
  const [results, setResults] = useState<Movie[]>([])
  const [total, setTotal] = useState(0)
  const [pages, setPages] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [genres, setGenres] = useState<string[]>(DEFAULT_GENRES)
  const [reloadTick, setReloadTick] = useState(0)

  useEffect(() => {
    setCat(category)
    setG(genre)
    setPage(1)
  }, [category, genre, query])

  useEffect(() => {
    let active = true
    getGenres()
      .then((rows) => {
        if (active && rows.length) setGenres(rows.map((row) => row.name))
      })
      .catch(() => {
        // Fall back to default genre list when lookup fails
      })
    return () => { active = false }
  }, [])

  useEffect(() => {
    let active = true
    setLoading(true)
    setError(null)
    queryPublicMovies({
      q: query || undefined,
      genre: g || undefined,
      year: year !== 'any' ? Number(year) : undefined,
      category: cat,
      sort,
      page,
      limit: 24,
    })
      .then((res) => {
        if (!active) return
        setResults(res.movies)
        setTotal(res.total)
        setPages(Math.max(1, res.pages))
        setLoading(false)
      })
      .catch((err) => {
        if (!active) return
        setError(err instanceof Error ? err.message : 'Unable to load movies.')
        setLoading(false)
      })
    return () => { active = false }
  }, [cat, g, year, query, sort, page, reloadTick])

  const heading = query ? `Results for “${query}”` : g ? `${g} · ${CATEGORY_LABEL[cat] ?? 'All Movies'}` : CATEGORY_LABEL[cat] ?? 'All Movies'
  const active = query ? '' : cat === 'all' ? 'movie' : cat

  return (
    <div className="min-h-full bg-ink text-white">
      <Header active={active} signedIn={signedIn} isAdmin={isAdmin} onNav={onNav} initialQuery={query} />
      <main className="mx-auto max-w-[1600px] px-4 pt-8 sm:px-6 lg:px-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold sm:text-4xl">{heading}</h1>
            <p className="mt-1 text-sm text-dim">{total} {total === 1 ? 'title' : 'titles'}</p>
          </div>
          <div className="flex items-center gap-2">
            <select value={sort} onChange={(e) => { setSort(e.target.value as 'popular' | 'rating' | 'newest'); setPage(1) }} className="rounded-lg border border-line bg-coal px-3 py-2 text-sm">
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
          {genres.map((x) => (
            <button key={x} onClick={() => { setG(g === x ? '' : x); setPage(1) }} className={`rounded-md border px-3 py-1.5 text-xs font-medium ${g === x ? 'border-red bg-red/15 text-white' : 'border-line text-muted hover:border-white/30'}`}>
              {x}
            </button>
          ))}
          <span className="ml-3 mr-1 text-sm text-dim">Year</span>
          <select value={year} onChange={(e) => { setYear(e.target.value); setPage(1) }} className="rounded-md border border-line bg-coal px-2 py-1.5 text-xs">
            <option value="any">Any</option>
            {YEAR_OPTIONS.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
          {(g || year !== 'any') && (
            <button onClick={() => { setG(''); setYear('any'); setPage(1) }} className="ml-2 flex items-center gap-1 text-xs text-red hover:text-white"><X className="h-3.5 w-3.5" /> Clear</button>
          )}
        </div>

        {loading ? (
          <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {Array.from({ length: 12 }).map((_, idx) => (
              <div key={idx} className="aspect-[2/3] animate-pulse rounded-xl bg-panel" />
            ))}
          </div>
        ) : error ? (
          <div className="grid place-items-center py-24 text-center">
            <p role="alert" className="text-sm text-red">{error}</p>
            <button onClick={() => setReloadTick((n) => n + 1)} className="mt-4 rounded-full bg-red px-6 py-2.5 text-sm font-semibold">Try again</button>
          </div>
        ) : results.length === 0 ? (
          <div className="grid place-items-center py-24 text-center">
            <SearchX className="h-12 w-12 text-dim" />
            <p className="mt-4 text-xl font-semibold">No titles match</p>
            <p className="mt-2 max-w-sm text-sm text-dim">Try a different spelling, a narrator’s name, or clear the filters to see everything in {CATEGORY_LABEL[cat] ?? 'All Movies'}.</p>
            <button onClick={() => { setG(''); setYear('any'); setCat('all'); setPage(1); onNav?.({ to: 'browse', category: 'all' }) }} className="mt-6 rounded-full bg-red px-6 py-2.5 text-sm font-semibold hover:bg-red-deep">Show all titles</button>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {results.map((m) => <MovieCard key={m.id} movie={m} onNav={onNav} />)}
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
