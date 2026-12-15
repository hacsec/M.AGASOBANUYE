import { useSyncExternalStore } from 'react'
import { getMovies, type MovieCatalogFilters } from './api'
import { ROWS, isPublic, type Movie } from './data'

type CatalogStatus = { loading: boolean; error: string | null }

let state: Movie[] = []
let status: CatalogStatus = { loading: true, error: null }
let loadSequence = 0
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((listener) => listener())
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useCatalog() {
  return useSyncExternalStore(subscribe, () => state, () => state)
}

export function useCatalogStatus() {
  return useSyncExternalStore(subscribe, () => status, () => status)
}

async function refresh(admin: boolean, filters: MovieCatalogFilters = {}) {
  const sequence = ++loadSequence
  status = { loading: true, error: null }
  emit()
  try {
    const movies = await getMovies(admin, filters)
    if (sequence !== loadSequence) return
    const unique = new Map<string, Movie>()
    movies.forEach((movie) => unique.set(movie.id, movie))
    state = [...unique.values()]
    status = { loading: false, error: null }
  } catch (error) {
    if (sequence !== loadSequence) return
    status = { loading: false, error: error instanceof Error ? error.message : 'Unable to load movies.' }
  }
  emit()
}

export const catalog = {
  get: () => state,
  byId: (id: string) => state.find((movie) => movie.id === id),
  refreshPublic: (filters: MovieCatalogFilters = {}) => refresh(false, filters),
  refreshAdmin: () => refresh(true),
  replace(movies: Movie[]) {
    state = movies
    emit()
  },
  upsert(movie: Movie) {
    state = state.some((item) => item.id === movie.id)
      ? state.map((item) => item.id === movie.id ? movie : item)
      : [movie, ...state]
    emit()
  },
  patch(id: string, patch: Partial<Movie>) {
    state = state.map((movie) => movie.id === id ? { ...movie, ...patch } : movie)
    emit()
  },
}

const publicMovies = (movies: Movie[]) => movies.filter(isPublic)
const newest = (movies: Movie[]) => publicMovies(movies).sort((a, b) => (b.publishedAt ?? 0) - (a.publishedAt ?? 0))

export function moviesInCategory(movies: Movie[], category: string) {
  if (category === 'all') return publicMovies(movies)
  if (category === 'movie') return publicMovies(movies).filter((movie) => movie.kind !== 'series')
  return publicMovies(movies).filter((movie) => movie.type === category || movie.region === category)
}

export function homeRows(movies: Movie[]) {
  const recent = newest(movies)
  return ROWS.map((row) => {
    let result: Movie[] = []
    if (row.key === 'recent') result = recent.slice(0, 20)
    else if (row.key === 'trending') result = [...publicMovies(movies)].sort((a, b) => b.views - a.views).slice(0, 20)
    else if (row.key === 'most') result = [...publicMovies(movies)].sort((a, b) => b.views - a.views).slice(0, 20)
    else if (row.key === 'african' || row.key === 'agasobanuye') result = publicMovies(movies).filter((movie) => movie.region === row.key || movie.type === row.key)
    else if (row.key === 'action' || row.key === 'comedy') {
      const genre = row.key === 'action' ? 'Action' : 'Comedy'
      result = publicMovies(movies).filter((movie) => movie.genres.includes(genre))
    }
    return { ...row, movies: result }
  })
}

export function featured(movies: Movie[]) {
  const featuredMovies = publicMovies(movies).filter((movie) => movie.featured).sort((a, b) => (b.publishedAt ?? 0) - (a.publishedAt ?? 0))
  return [...featuredMovies, ...newest(movies).filter((movie) => !featuredMovies.some((featuredMovie) => featuredMovie.id === movie.id))].slice(0, 6)
}

export { isPublic }
