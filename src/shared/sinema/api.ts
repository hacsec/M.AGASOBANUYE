import type { Movie } from './data'
import { buildApiUrl, formatApiError, normalizeApiBaseUrl } from './apiUrl.mjs'

const configuredApiUrl = import.meta.env.VITE_API_BASE_URL?.trim()
export const API_URL = normalizeApiBaseUrl(configuredApiUrl, import.meta.env.PROD)
const TOKEN_KEY = 'm-agasobanuye.access-token'

export type ApiUser = {
  id: string
  fullName: string
  email: string
  role: 'admin' | 'user'
  profileImage?: string | null
  createdAt?: string
}

export type GenreRecord = { id: number; name: string }
export type FavoriteItem = { id: string; title: string; year: number; poster: string; backdrop: string }
export type WatchHistoryItem = {
  id: string
  title: string
  year: number
  poster: string
  backdrop: string
  durationMinutes: number
  progressSeconds: number
  completed: boolean
  updatedAt: string
}
export type MovieReview = {
  id: number
  rating: number
  comment: string
  createdAt: string
  name: string
  movieId?: string
  movieRating?: number
}
export type SubscriptionRecord = {
  id: number
  plan: string
  status: 'pending' | 'active' | 'cancelled' | 'expired'
  startDate: string | null
  endDate: string | null
  createdAt: string
}
export type PaymentRecord = {
  id: number
  amount: number
  currency: string
  paymentMethod: string
  transactionReference: string
  status: string
  createdAt: string
}
export type AdminDashboardData = {
  totals: {
    users: number
    movies: number
    publishedMovies: number
    draftMovies: number
    reviews: number
    views: number
    subscriptions: number
    revenue: number
  }
  recentUsers: Array<{ id: string; fullName: string; email: string; role: 'admin' | 'user'; createdAt: string }>
  recentMovies: Array<{ id: string; title: string; status: string; uploadStatus: string; views: number; createdAt: string }>
  recentTransactions: Array<{ id: number; amount: number; currency: string; status: string; createdAt: string; fullName: string; email: string }>
}
export type AdminUserRecord = {
  id: string
  fullName: string
  email: string
  role: 'admin' | 'user'
  profileImage?: string | null
  plan?: string | null
  createdAt: string
}
export type AdminReviewRecord = {
  id: number
  movieId: string
  movieTitle: string
  userName: string
  userEmail: string
  rating: number
  comment: string
  createdAt: string
}

type ApiResponse<T> = { data: T; error?: string; pagination?: { page?: number; limit?: number; total?: number; pages: number } }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export const getAccessToken = () => window.localStorage.getItem(TOKEN_KEY)
  ?? window.sessionStorage.getItem(TOKEN_KEY)
export const setAccessToken = (token: string, rememberMe = true) => {
  const storage = rememberMe ? window.localStorage : window.sessionStorage
  const otherStorage = rememberMe ? window.sessionStorage : window.localStorage
  storage.setItem(TOKEN_KEY, token)
  otherStorage.removeItem(TOKEN_KEY)
}
export const clearAccessToken = () => {
  window.localStorage.removeItem(TOKEN_KEY)
  window.sessionStorage.removeItem(TOKEN_KEY)
}

async function request<T>(path: string, init: RequestInit = {}): Promise<ApiResponse<T>> {
  const headers = new Headers(init.headers)
  if (init.body && !(init.body instanceof FormData)) headers.set('Content-Type', 'application/json')
  const token = getAccessToken()
  if (token) headers.set('Authorization', `Bearer ${token}`)

  let response: Response
  try {
    response = await fetch(buildApiUrl(API_URL, path), { ...init, headers })
  } catch (error) {
    if (error instanceof TypeError) throw new Error('Backend unavailable. Check your connection and API URL.')
    throw error
  }
  const body = await response.json().catch(() => ({})) as ApiResponse<T>
  if (!response.ok) {
    if (response.status === 401) clearAccessToken()
    throw new Error(formatApiError(response.status, body.error))
  }
  return body
}

export async function authenticateUser(
  mode: 'login' | 'register',
  input: { email: string; password: string; fullName?: string },
  rememberMe = true,
) {
  const result = await request<{ token: string; user: ApiUser }>(`/auth/${mode}`, {
    method: 'POST',
    body: JSON.stringify(input),
  })
  setAccessToken(result.data.token, rememberMe)
  return result.data.user
}

export async function requestPasswordReset(email: string) {
  const result = await request<{ message: string }>('/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
  })
  return result.data.message
}

export async function resetPassword(token: string, password: string) {
  const result = await request<{ message: string }>('/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({ token, password }),
  })
  return result.data.message
}

export async function getCurrentUser() {
  return (await request<{ user: ApiUser }>('/auth/me')).data.user
}

export async function updateProfile(input: { fullName?: string; profileImage?: string | null }) {
  return (await request<{ user: ApiUser }>('/auth/me', {
    method: 'PUT',
    body: JSON.stringify(input),
  })).data.user
}

export async function changePassword(input: { currentPassword: string; newPassword: string }) {
  return (await request<{ message: string }>('/auth/password', {
    method: 'PUT',
    body: JSON.stringify(input),
  })).data.message
}

export async function signOut() {
  try {
    await request<{ message: string }>('/auth/logout', { method: 'POST' })
  } finally {
    clearAccessToken()
  }
}

export type MovieCatalogFilters = {
  q?: string
  genre?: string
  language?: string
  year?: number
  category?: string
  sort?: 'popular' | 'rating' | 'newest'
  page?: number
  limit?: number
}

function buildMovieSearchParams(filters: MovieCatalogFilters, page: number, limit: number) {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) })
  if (filters.q?.trim()) params.set('q', filters.q.trim())
  if (filters.genre) params.set('genre', filters.genre)
  if (filters.language) params.set('language', filters.language)
  if (filters.year) params.set('year', String(filters.year))
  if (filters.category && filters.category !== 'all') params.set('category', filters.category)
  if (filters.sort) params.set('sort', filters.sort)
  return params
}

export async function queryPublicMovies(filters: MovieCatalogFilters = {}) {
  const page = filters.page ?? 1
  const limit = filters.limit ?? 24
  const params = buildMovieSearchParams(filters, page, limit)
  const result = await request<Movie[]>(`/movies?${params.toString()}`)
  return {
    movies: result.data,
    total: result.pagination?.total ?? result.data.length,
    pages: result.pagination?.pages ?? 1,
    page: result.pagination?.page ?? page,
  }
}

export async function getPublicMovie(id: string): Promise<Movie> {
  return (await request<Movie>(`/movies/${encodeURIComponent(id)}`)).data
}

export async function getMovies(admin = false, filters: MovieCatalogFilters = {}): Promise<Movie[]> {
  const path = admin ? '/admin/movies' : '/movies'
  const movies = new Map<string, Movie>()
  let page = 1
  let pages = 1
  do {
    const params = buildMovieSearchParams(filters, page, 50)
    const result = await request<Movie[]>(`${path}?${params.toString()}`)
    result.data.forEach((movie) => movies.set(movie.id, movie))
    pages = result.pagination?.pages ?? 1
    page += 1
  } while (page <= pages)
  return [...movies.values()]
}

export async function getGenres(): Promise<GenreRecord[]> {
  return (await request<GenreRecord[]>('/genres')).data
}

export async function getFavorites(): Promise<FavoriteItem[]> {
  return (await request<FavoriteItem[]>('/favorites')).data
}

export async function addFavorite(movieId: string) {
  return (await request<{ movieId: string; favorite: boolean }>(`/favorites/${encodeURIComponent(movieId)}`, {
    method: 'POST',
  })).data
}

export async function removeFavorite(movieId: string) {
  return (await request<{ movieId: string; favorite: boolean }>(`/favorites/${encodeURIComponent(movieId)}`, {
    method: 'DELETE',
  })).data
}

export async function getWatchHistory(): Promise<WatchHistoryItem[]> {
  return (await request<WatchHistoryItem[]>('/watch-history')).data
}

export async function saveWatchProgress(movieId: string, progressSeconds: number, completed = false) {
  return (await request<{ movieId: string; progressSeconds: number; completed: boolean }>(
    `/watch-history/${encodeURIComponent(movieId)}`,
    {
      method: 'PUT',
      body: JSON.stringify({ progressSeconds: Math.max(0, Math.floor(progressSeconds)), completed }),
    },
  )).data
}

export async function removeWatchHistoryItem(movieId: string) {
  return (await request(`/watch-history/${encodeURIComponent(movieId)}`, { method: 'DELETE' })).data
}

export async function clearWatchHistory() {
  return (await request('/watch-history', { method: 'DELETE' })).data
}

export async function getReviews(movieId: string): Promise<MovieReview[]> {
  return (await request<MovieReview[]>(`/reviews/${encodeURIComponent(movieId)}`)).data
}

export async function createReview(movieId: string, input: { rating: number; comment: string }): Promise<MovieReview> {
  return (await request<MovieReview>(`/reviews/${encodeURIComponent(movieId)}`, {
    method: 'POST',
    body: JSON.stringify(input),
  })).data
}

export async function getSubscriptions(): Promise<SubscriptionRecord[]> {
  return (await request<SubscriptionRecord[]>('/subscriptions/me')).data
}

export async function getPayments(): Promise<PaymentRecord[]> {
  return (await request<PaymentRecord[]>('/payments/me')).data
}

export async function getAdminDashboard(): Promise<AdminDashboardData> {
  return (await request<AdminDashboardData>('/admin/dashboard')).data
}

export async function getAdminUsers(query = '', page = 1) {
  const params = new URLSearchParams({ page: String(page), limit: '50' })
  if (query.trim()) params.set('q', query.trim())
  const result = await request<AdminUserRecord[]>(`/admin/users?${params.toString()}`)
  return {
    users: result.data,
    total: result.pagination?.total ?? result.data.length,
    pages: result.pagination?.pages ?? 1,
  }
}

export async function updateAdminUserRole(id: string, role: 'admin' | 'user'): Promise<AdminUserRecord> {
  return (await request<AdminUserRecord>(`/admin/users/${encodeURIComponent(id)}/role`, {
    method: 'PATCH',
    body: JSON.stringify({ role }),
  })).data
}

export async function createAdminGenre(name: string): Promise<GenreRecord> {
  return (await request<GenreRecord>('/admin/genres', {
    method: 'POST',
    body: JSON.stringify({ name }),
  })).data
}

export async function deleteAdminGenre(id: number) {
  return (await request(`/admin/genres/${encodeURIComponent(String(id))}`, { method: 'DELETE' })).data
}

export async function getAdminReviews(page = 1) {
  const params = new URLSearchParams({ page: String(page), limit: '50' })
  const result = await request<AdminReviewRecord[]>(`/admin/reviews?${params.toString()}`)
  return {
    reviews: result.data,
    total: result.pagination?.total ?? result.data.length,
    pages: result.pagination?.pages ?? 1,
  }
}

export async function deleteAdminReview(id: number) {
  return (await request(`/admin/reviews/${encodeURIComponent(String(id))}`, { method: 'DELETE' })).data
}

export async function uploadMedia(kind: string, file: File, onProgress: (progress: number) => void, signal?: AbortSignal) {
  const token = getAccessToken()
  if (!token) throw new Error('Sign in as an administrator to upload media.')

  return new Promise<{ url: string; publicId: string; resourceType: 'image' | 'video' }>((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    try {
      xhr.open('POST', `${buildApiUrl(API_URL, '/upload')}?kind=${encodeURIComponent(kind)}`)
    } catch (error) {
      reject(error)
      return
    }
    xhr.setRequestHeader('Authorization', `Bearer ${token}`)
    xhr.timeout = ['video', 'trailer'].includes(kind) ? 660_000 : 150_000
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100))
    }
    xhr.onerror = () => reject(new Error('Network or CORS error contacting the backend. Check the API URL, backend availability, and allowed frontend origin.'))
    xhr.ontimeout = () => reject(new Error('Media upload timed out. Check your connection and retry.'))
    xhr.onabort = () => reject(new Error('cancelled'))
    xhr.onload = () => {
      let body: unknown
      try {
        body = JSON.parse(xhr.responseText)
      } catch {
        reject(new Error('The server returned an invalid upload response.'))
        return
      }
      if (xhr.status < 200 || xhr.status >= 300) {
        const message = isRecord(body) && typeof body.error === 'string' ? body.error : undefined
        reject(new Error(formatApiError(xhr.status, message)))
        return
      }
      const data = isRecord(body) ? body.data : undefined
      const expectedResourceType = ['video', 'trailer'].includes(kind) ? 'video' : 'image'
      let secureUrl = false
      if (isRecord(data) && typeof data.url === 'string') {
        try {
          secureUrl = new URL(data.url).protocol === 'https:'
        } catch {
          secureUrl = false
        }
      }
      if (!isRecord(data)
        || typeof data.url !== 'string'
        || !secureUrl
        || typeof data.publicId !== 'string'
        || !data.publicId.trim()
        || data.resourceType !== expectedResourceType) {
        reject(new Error('The server returned incomplete or invalid media details.'))
        return
      }
      resolve({
        url: data.url,
        publicId: data.publicId,
        resourceType: expectedResourceType,
      })
    }
    if (signal) {
      if (signal.aborted) {
        xhr.abort()
        return
      }
      signal.addEventListener('abort', () => xhr.abort(), { once: true })
    }
    const form = new FormData()
    form.append('file', file)
    xhr.send(form)
  })
}

export async function deleteUploadedMedia(asset: { publicId: string; resourceType: 'image' | 'video' }) {
  await request('/upload', { method: 'DELETE', body: JSON.stringify(asset) })
}

export async function saveMovie(movie: object, id?: string) {
  const path = id ? `/admin/movies/${encodeURIComponent(id)}` : '/admin/movies'
  const result = await request<Movie>(path, {
    method: id ? 'PUT' : 'POST',
    body: JSON.stringify(movie),
  })
  return result.data
}

export async function updateMovieStatus(id: string, action: 'publish' | 'unpublish') {
  const result = await request<Movie>(`/admin/movies/${encodeURIComponent(id)}/${action}`, { method: 'PATCH' })
  return result.data
}

export async function removeMovie(id: string) {
  await request(`/admin/movies/${encodeURIComponent(id)}`, { method: 'DELETE' })
}
