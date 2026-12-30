export type Category = 'movie' | 'series' | 'african' | 'agasobanuye'

export type Movie = {
  id: string
  title: string
  year: number
  rating: number
  duration: string
  durationMinutes?: number
  genres: string[]
  type: Category
  poster: string
  backdrop: string
  description: string
  cast: string[]
  director: string
  narrator?: string
  views: number
  subtitles: string[]
  published: boolean
  uploadStatus?: UploadStatus
  videoUrl?: string
  trailerUrl?: string
  posterPublicId?: string | null
  backdropPublicId?: string | null
  videoPublicId?: string | null
  trailerPublicId?: string | null
  language?: string
  country?: string
  ageRating?: string
  kind?: 'movie' | 'series'
  region?: 'international' | 'african' | 'agasobanuye'
  featured?: boolean
  accessType?: 'free' | 'rent' | 'subscription'
  createdAt?: number
  publishedAt?: number
  sourceFile?: { name: string; size: number }
  failureReason?: string
}

export type UploadStatus = 'uploading' | 'processing' | 'ready' | 'failed'

export const isPublic = (movie: Movie) =>
  movie.published &&
  typeof movie.videoUrl === 'string' &&
  movie.videoUrl.trim() !== '' &&
  typeof movie.poster === 'string' &&
  movie.poster.trim() !== ''

export const IMG = {
  ironSavanna: 'https://cdn.magicpatterns.com/patterns/generated-images/28da9750-b9f3-4c20-ba1f-76103823e257.jpg',
}

export const ROWS: { key: string; title: string; ids: string[]; category?: Category | 'all' }[] = [
  { key: 'trending', title: 'Trending Movies', ids: [], category: 'all' },
  { key: 'recent', title: 'Recently Added', ids: [], category: 'all' },
  { key: 'most', title: 'Most Watched', ids: [], category: 'all' },
  { key: 'african', title: 'Popular African Movies', ids: [], category: 'african' },
  { key: 'agasobanuye', title: 'Agasobanuye Movies', ids: [], category: 'agasobanuye' },
  { key: 'action', title: 'Action Movies', ids: [], category: 'all' },
  { key: 'comedy', title: 'Comedy Movies', ids: [], category: 'all' },
]

export const CATEGORY_LABEL: Record<string, string> = {
  all: 'All Movies',
  movie: 'Movies',
  series: 'TV Series',
  african: 'African Movies',
  agasobanuye: 'Agasobanuye',
}

export const formatViews = (n: number) =>
  n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M` : n >= 1000 ? `${Math.round(n / 1000)}K` : String(n)

export const formatRating = (rating: number) => (rating > 0 ? rating.toFixed(1) : 'New')

export const initialsOf = (name?: string | null) => {
  if (!name?.trim()) return 'U'
  return name.trim().split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase()
}

export type NavTarget =
  | { to: 'home' }
  | { to: 'browse'; category?: string; query?: string; genre?: string }
  | { to: 'details'; id: string }
  | { to: 'watch'; id: string }
  | { to: 'auth'; mode: 'login' | 'register' | 'forgot' | 'reset'; resetToken?: string }
  | { to: 'profile'; tab?: 'watchlist' | 'history' | 'account' }
  | { to: 'admin' }

export type Nav = (target: NavTarget) => void
