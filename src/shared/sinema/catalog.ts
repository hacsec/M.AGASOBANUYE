import { useSyncExternalStore } from 'react'
import { MOVIES, IMG, ROWS, FEATURED, isPublic, type Movie } from './data'

/**
 * The catalogue every SINEMA screen reads. In production this is the React Query
 * cache over GET /api/movies (public) and GET /api/admin/movies (admin); here it is
 * an in-memory store with the same shape, so a publish in the Admin Dashboard
 * re-renders Home, Browse, Details and Watch immediately — the same effect as
 * `queryClient.invalidateQueries(['movies'])` after PATCH /publish.
 */

const NOW = Date.now()
const DAY = 86_400_000

const SEED: Movie[] = [
  ...MOVIES.map((m, i) => ({ ...m, uploadStatus: 'ready' as const, createdAt: NOW - (i + 3) * DAY, publishedAt: m.published ? NOW - (i + 3) * DAY : undefined })),
  {
    ...MOVIES[1], id: 'kigali-nights', title: 'Kigali Nights', year: 2025, rating: 0, views: 0, genres: ['Drama', 'Romance'],
    type: 'african', poster: IMG.lakeKivu, backdrop: IMG.lakeKivu, description: 'Two strangers keep missing each other across one long night in the city.',
    published: false, uploadStatus: 'processing', createdAt: NOW - 2 * 3600_000, sourceFile: { name: 'kigali_nights_master.mp4', size: 3_840_000_000 },
  },
  {
    ...MOVIES[9], id: 'iron-pact', title: 'Iron Pact', year: 2025, rating: 0, views: 0, genres: ['Action'],
    type: 'agasobanuye', poster: IMG.shadowProtocol, backdrop: IMG.shadowProtocol, description: 'Narrated in Kinyarwanda.',
    published: false, uploadStatus: 'failed', failureReason: 'Upload interrupted at 64% — connection reset.', createdAt: NOW - 5 * 3600_000, sourceFile: { name: 'iron_pact_agasobanuye.mp4', size: 2_100_000_000 },
  },
]

let state: Movie[] = SEED
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function useCatalog() {
  return useSyncExternalStore(subscribe, () => state, () => state)
}

export const catalog = {
  get: () => state,
  byId: (id: string) => state.find((m) => m.id === id) ?? state[0],
  upsert(m: Movie) {
    state = state.some((x) => x.id === m.id) ? state.map((x) => (x.id === m.id ? m : x)) : [m, ...state]
    emit()
  },
  patch(id: string, p: Partial<Movie>) {
    state = state.map((x) => (x.id === id ? { ...x, ...p } : x))
    emit()
  },
  remove(id: string) {
    const m = state.find((x) => x.id === id)
    // Mirrors the server: delete the provider assets, then the row.
    ;[m?.videoUrl, m?.trailerUrl, m?.poster, m?.backdrop].forEach((u) => u?.startsWith('blob:') && URL.revokeObjectURL(u))
    state = state.filter((x) => x.id !== id)
    emit()
  },
  /** Returns an error message when the title cannot go live yet. */
  publish(id: string): string | null {
    const m = state.find((x) => x.id === id)
    if (!m) return 'Movie not found.'
    if ((m.uploadStatus ?? 'ready') !== 'ready') return 'The video is not ready for playback yet.'
    if (!m.poster) return 'Add a poster before publishing.'
    this.patch(id, { published: true, publishedAt: Date.now() })
    return null
  },
  unpublish(id: string) {
    this.patch(id, { published: false })
  },
}

// ---------- Public selectors (what GET /api/movies/* return) ----------

const pub = (list: Movie[]) => list.filter(isPublic)
const byIds = (list: Movie[], ids: string[]) => ids.map((id) => list.find((m) => m.id === id)).filter((m): m is Movie => !!m && isPublic(m))
const newest = (list: Movie[]) => pub(list).sort((a, b) => (b.publishedAt ?? 0) - (a.publishedAt ?? 0))
const isNew = (m: Movie) => (m.publishedAt ?? 0) > NOW

/** GET /api/movies/category/:category */
export function moviesInCategory(list: Movie[], cat: string) {
  if (cat === 'all') return pub(list)
  if (cat === 'movie') return pub(list).filter((m) => m.type !== 'series')
  return pub(list).filter((m) => m.type === cat)
}

/** The homepage rows. Newly published titles lead the rows they belong to. */
export function homeRows(list: Movie[]) {
  const fresh = newest(list).filter(isNew)
  return ROWS.map((r) => {
    let rows = byIds(list, r.ids)
    let lead: Movie[] = []
    if (r.key === 'recent') lead = newest(list).slice(0, 10)
    else if (r.key === 'trending') lead = fresh.filter((m) => m.featured)
    else if (r.key === 'african' || r.key === 'agasobanuye') lead = fresh.filter((m) => m.type === r.key)
    else if (r.key === 'action') lead = fresh.filter((m) => m.genres.includes('Action'))
    else if (r.key === 'comedy') lead = fresh.filter((m) => m.genres.includes('Comedy'))
    if (r.key === 'recent') return { ...r, movies: lead }
    rows = [...lead, ...rows.filter((m) => !lead.includes(m))]
    return { ...r, movies: rows }
  })
}

/** Hero carousel: featured new titles first, then the editorial picks. */
export function featured(list: Movie[]) {
  const fresh = newest(list).filter((m) => m.featured && isNew(m))
  return [...fresh, ...byIds(list, FEATURED)].slice(0, 6)
}

export { isPublic }
