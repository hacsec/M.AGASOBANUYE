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
}

type ApiResponse<T> = { data: T; error?: string; pagination?: { pages: number } }

export const getAccessToken = () => window.localStorage.getItem(TOKEN_KEY)
export const setAccessToken = (token: string) => window.localStorage.setItem(TOKEN_KEY, token)
export const clearAccessToken = () => window.localStorage.removeItem(TOKEN_KEY)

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
  if (!response.ok) throw new Error(formatApiError(response.status, body.error))
  return body
}

export async function authenticateUser(mode: 'login' | 'register', input: { email: string; password: string; fullName?: string }) {
  const result = await request<{ token: string; user: ApiUser }>(`/auth/${mode}`, {
    method: 'POST',
    body: JSON.stringify(input),
  })
  setAccessToken(result.data.token)
  return result.data.user
}

export async function getCurrentUser() {
  return (await request<{ user: ApiUser }>('/auth/me')).data.user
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
}

export async function getMovies(admin = false, filters: MovieCatalogFilters = {}): Promise<Movie[]> {
  const path = admin ? '/admin/movies' : '/movies'
  const movies = new Map<string, Movie>()
  let page = 1
  let pages = 1
  do {
    const params = new URLSearchParams({ page: String(page), limit: '50' })
    if (filters.q?.trim()) params.set('q', filters.q.trim())
    if (filters.genre) params.set('genre', filters.genre)
    if (filters.language) params.set('language', filters.language)
    if (filters.year) params.set('year', String(filters.year))
    if (filters.category && filters.category !== 'all') params.set('category', filters.category)
    if (filters.sort) params.set('sort', filters.sort)
    const result = await request<Movie[]>(`${path}?${params.toString()}`)
    result.data.forEach((movie) => movies.set(movie.id, movie))
    pages = result.pagination?.pages ?? 1
    page += 1
  } while (page <= pages)
  return [...movies.values()]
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
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100))
    }
    xhr.onerror = () => reject(new Error('Backend unavailable while uploading media. Check your connection and API URL.'))
    xhr.onabort = () => reject(new Error('cancelled'))
    xhr.onload = () => {
      let body: ApiResponse<{ url: string; publicId: string; resourceType: 'image' | 'video' }> = { data: { url: '', publicId: '', resourceType: 'image' } }
      try {
        body = JSON.parse(xhr.responseText)
      } catch {
        reject(new Error('The server returned an invalid upload response.'))
        return
      }
      if (xhr.status < 200 || xhr.status >= 300) {
        reject(new Error(formatApiError(xhr.status, body.error)))
        return
      }
      resolve(body.data)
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
