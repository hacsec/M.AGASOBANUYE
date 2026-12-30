import React, { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { CheckCircle2, Film, LayoutDashboard, MessageSquare, Play, Plus, Tags, Trash2, Users, X, ArrowLeft } from 'lucide-react'
import { formatViews, type Movie, type Nav } from '../shared/sinema/data'
import { catalog, useCatalog, useCatalogStatus } from '../shared/sinema/catalog'
import {
  createAdminGenre,
  deleteAdminGenre,
  deleteAdminReview,
  getAdminDashboard,
  getAdminReviews,
  getAdminUsers,
  getGenres,
  updateAdminUserRole,
  type AdminDashboardData,
  type AdminReviewRecord,
  type AdminUserRecord,
  type GenreRecord,
} from '../shared/sinema/api'
import { MovieManagement, bucket } from './components/MovieManagement'
import { UploadMovieForm } from './components/UploadMovieForm'

type Props = Partial<typeof args> & { onNav?: Nav }

export default function AdminDashboard(props: Props) {
  const { section: initialSection, movieFilter, uploadOpen, onNav } = { ...args, ...props }
  const [section, setSection] = useState(initialSection)
  const [filter, setFilter] = useState(movieFilter)
  const [editing, setEditing] = useState<Movie | 'new' | null>(uploadOpen ? 'new' : null)
  const [toast, setToast] = useState('')
  const [actionError, setActionError] = useState('')

  const [dashboard, setDashboard] = useState<AdminDashboardData | null>(null)
  const [users, setUsers] = useState<AdminUserRecord[]>([])
  const [userQuery, setUserQuery] = useState('')
  const [genres, setGenres] = useState<GenreRecord[]>([])
  const [newGenre, setNewGenre] = useState('')
  const [reviews, setReviews] = useState<AdminReviewRecord[]>([])
  const [sectionLoading, setSectionLoading] = useState(false)

  const movies = useCatalog()
  const catalogStatus = useCatalogStatus()

  useEffect(() => setSection(initialSection), [initialSection])
  useEffect(() => setFilter(movieFilter), [movieFilter])
  useEffect(() => setEditing(uploadOpen ? 'new' : null), [uploadOpen])
  useEffect(() => { void catalog.refreshAdmin() }, [])
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(''), 4500)
    return () => clearTimeout(t)
  }, [toast])

  const loadOverview = async () => {
    setSectionLoading(true)
    setActionError('')
    try {
      setDashboard(await getAdminDashboard())
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to load dashboard metrics.')
    } finally {
      setSectionLoading(false)
    }
  }

  const loadUsers = async (query = userQuery) => {
    setSectionLoading(true)
    setActionError('')
    try {
      const res = await getAdminUsers(query)
      setUsers(res.users)
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to load users.')
    } finally {
      setSectionLoading(false)
    }
  }

  const loadGenres = async () => {
    setSectionLoading(true)
    setActionError('')
    try {
      setGenres(await getGenres())
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to load genres.')
    } finally {
      setSectionLoading(false)
    }
  }

  const loadReviews = async () => {
    setSectionLoading(true)
    setActionError('')
    try {
      const res = await getAdminReviews()
      setReviews(res.reviews)
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to load reviews.')
    } finally {
      setSectionLoading(false)
    }
  }

  useEffect(() => {
    setActionError('')
    if (section === 'overview') void loadOverview()
    else if (section === 'users') void loadUsers()
    else if (section === 'genres') void loadGenres()
    else if (section === 'reviews') void loadReviews()
  }, [section])

  const handleRoleChange = async (userId: string, role: 'admin' | 'user') => {
    setActionError('')
    try {
      const updated = await updateAdminUserRole(userId, role)
      setUsers((rows) => rows.map((row) => row.id === updated.id ? { ...row, role: updated.role } : row))
      setToast(`Updated role for ${updated.fullName} to ${updated.role}.`)
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update user role.')
    }
  }

  const handleAddGenre = async (e: React.FormEvent) => {
    e.preventDefault()
    const name = newGenre.trim()
    if (!name) return
    setActionError('')
    try {
      const created = await createAdminGenre(name)
      setGenres((rows) => [...rows, created].sort((a, b) => a.name.localeCompare(b.name)))
      setNewGenre('')
      setToast(`Added genre “${created.name}”.`)
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to add genre.')
    }
  }

  const handleDeleteGenre = async (genre: GenreRecord) => {
    setActionError('')
    try {
      await deleteAdminGenre(genre.id)
      setGenres((rows) => rows.filter((row) => row.id !== genre.id))
      setToast(`Removed genre “${genre.name}”.`)
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to remove genre.')
    }
  }

  const handleDeleteReview = async (review: AdminReviewRecord) => {
    setActionError('')
    try {
      await deleteAdminReview(review.id)
      setReviews((rows) => rows.filter((row) => row.id !== review.id))
      setToast(`Removed review by ${review.userName}.`)
      void catalog.refreshAdmin()
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to remove review.')
    }
  }

  const totalViews = dashboard?.totals.views ?? movies.reduce((s, m) => s + m.views, 0)
  const top = [...movies].sort((a, b) => b.views - a.views).slice(0, 5)
  const recent = [...movies].sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0)).slice(0, 5)
  const attention = movies.filter((m) => bucket(m) === 'failed' || bucket(m) === 'processing').length

  return (
    <div className="flex min-h-full bg-ink text-white">
      <aside className="hidden w-60 shrink-0 flex-col border-r border-line bg-coal p-4 lg:flex">
        <button onClick={() => onNav?.({ to: 'home' })} className="flex items-center gap-2 px-2 py-2">
          <span className="grid h-8 w-8 place-items-center rounded-md bg-red"><Play className="h-4 w-4 fill-white" /></span>
          <span className="font-display text-[22px] leading-none tracking-wide">M.<span className="text-red">AGASOBANUYE</span></span>
        </button>
        <p className="px-2 text-[10px] font-semibold uppercase tracking-widest text-dim">Admin Console</p>
        <nav className="mt-5 space-y-1">
          {NAV.map((n) => (
            <button key={n.key} onClick={() => setSection(n.key)} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${section === n.key ? 'bg-red text-white' : 'text-muted hover:bg-white/5 hover:text-white'}`}>
              <n.icon className="h-4 w-4" /> {n.label}
              {n.key === 'movies' && attention > 0 && <span className="ml-auto rounded-full bg-white/15 px-2 text-xs">{attention}</span>}
            </button>
          ))}
        </nav>
        <button onClick={() => onNav?.({ to: 'home' })} className="mt-auto flex items-center gap-2 px-3 py-2 text-sm text-dim hover:text-white"><ArrowLeft className="h-4 w-4" /> Back to site</button>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="flex items-center gap-3 border-b border-line px-4 py-4 sm:px-8">
          <div className="no-scrollbar flex gap-1 overflow-x-auto lg:hidden">
            {NAV.map((n) => (
              <button key={n.key} onClick={() => setSection(n.key)} className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${section === n.key ? 'bg-red' : 'bg-coal text-muted'}`} aria-label={n.label}><n.icon className="h-4 w-4" /></button>
            ))}
          </div>
          <h1 className="hidden text-xl font-bold lg:block">{section === 'movies' ? 'Movie Management' : NAV.find((n) => n.key === section)?.label}</h1>
          <button onClick={() => setEditing('new')} className="ml-auto flex items-center gap-2 whitespace-nowrap rounded-lg bg-red px-4 py-2 text-sm font-semibold hover:bg-red-deep">
            <Plus className="h-4 w-4" /> Add New Movie
          </button>
        </header>

        <main className="space-y-8 p-4 sm:p-8">
          {catalogStatus.loading && section === 'movies' && <p role="status" className="rounded-lg bg-white/5 px-4 py-3 text-sm text-muted">Loading movies from the database…</p>}
          {catalogStatus.error && (
            <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-red/15 px-4 py-3 text-sm text-white ring-1 ring-red/40">
              <span>Could not load movies: {catalogStatus.error}</span>
              <button onClick={() => void catalog.refreshAdmin()} className="rounded-md border border-white/20 px-3 py-1.5 font-semibold hover:bg-white/10">Retry</button>
            </div>
          )}
          {actionError && (
            <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-red/15 px-4 py-3 text-sm text-white ring-1 ring-red/40">
              <span>{actionError}</span>
              <button onClick={() => setActionError('')} className="text-xs font-semibold hover:underline">Dismiss</button>
            </div>
          )}

          {section === 'overview' && (
            <>
              {sectionLoading && !dashboard && <p className="text-sm text-dim">Loading dashboard metrics…</p>}
              <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard label="Total views" value={formatViews(totalViews)} />
                <StatCard label="Movies & series" value={String(dashboard?.totals.movies ?? movies.length)} sub={`${dashboard?.totals.publishedMovies ?? 0} published · ${dashboard?.totals.draftMovies ?? 0} drafts`} />
                <StatCard label="Registered users" value={String(dashboard?.totals.users ?? 0)} />
                <StatCard label="Reviews" value={String(dashboard?.totals.reviews ?? 0)} sub={`${dashboard?.totals.subscriptions ?? 0} active plans`} />
              </section>

              <section className="grid gap-8 lg:grid-cols-2">
                <div>
                  <h2 className="text-lg font-semibold">Most watched</h2>
                  {top.length === 0 ? (
                    <p className="mt-3 text-sm text-dim">No movies uploaded yet.</p>
                  ) : (
                    <ol className="mt-3 divide-y divide-line">
                      {top.map((m, n) => (
                        <li key={m.id} className="flex items-center gap-3 py-3">
                          <span className="w-5 text-sm font-semibold text-dim">{n + 1}</span>
                          {m.poster ? <img src={m.poster} alt="" className="h-12 w-8 rounded object-cover" /> : <span className="h-12 w-8 rounded bg-panel" />}
                          <span className="min-w-0 flex-1 truncate text-sm font-medium">{m.title}</span>
                          <span className="text-sm text-muted">{formatViews(m.views)}</span>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-semibold">Recent uploads</h2>
                    <button onClick={() => { setSection('movies'); setFilter('all') }} className="text-sm font-semibold text-red hover:text-white">Manage</button>
                  </div>
                  {recent.length === 0 ? (
                    <p className="mt-3 text-sm text-dim">No movies uploaded yet.</p>
                  ) : (
                    <ul className="mt-3 divide-y divide-line">
                      {recent.map((m) => (
                        <li key={m.id} className="flex items-center gap-3 py-3">
                          {m.poster ? <img src={m.poster} alt="" className="h-12 w-8 rounded object-cover" /> : <span className="h-12 w-8 rounded bg-panel" />}
                          <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{m.title}</p><p className="text-xs text-dim">{m.genres.join(', ')}</p></div>
                          <StatusPill b={bucket(m)} />
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </section>
            </>
          )}

          {section === 'movies' && <MovieManagement filter={filter} onFilter={setFilter} onEdit={(m) => setEditing(m)} onToast={setToast} onNav={onNav} />}

          {section === 'users' && (
            <div className="space-y-4">
              <form onSubmit={(e) => { e.preventDefault(); void loadUsers(userQuery) }} className="flex max-w-md gap-2">
                <input
                  value={userQuery}
                  onChange={(e) => setUserQuery(e.target.value)}
                  placeholder="Search by name or email…"
                  className="min-w-0 flex-1 rounded-lg border border-line bg-coal px-3 py-2 text-sm focus:border-white/40 focus:outline-none"
                />
                <button className="rounded-lg border border-line px-4 py-2 text-sm font-semibold hover:border-white/40">Search</button>
              </form>
              {sectionLoading ? (
                <p className="text-sm text-dim">Loading users…</p>
              ) : users.length === 0 ? (
                <p className="py-10 text-center text-sm text-dim">No users found.</p>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-line">
                  <table className="w-full min-w-[600px] text-left text-sm">
                    <thead className="bg-coal text-xs uppercase tracking-wide text-dim">
                      <tr><th className="px-4 py-3">User</th><th className="px-4 py-3">Role</th><th className="px-4 py-3">Plan</th><th className="px-4 py-3">Joined</th></tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {users.map((u) => (
                        <tr key={u.id}>
                          <td className="px-4 py-3"><p className="font-medium">{u.fullName}</p><p className="text-xs text-dim">{u.email}</p></td>
                          <td className="px-4 py-3">
                            <select
                              value={u.role}
                              onChange={(e) => void handleRoleChange(u.id, e.target.value as 'admin' | 'user')}
                              className="rounded-md border border-line bg-coal px-2 py-1 text-xs"
                            >
                              <option value="user">user</option>
                              <option value="admin">admin</option>
                            </select>
                          </td>
                          <td className="px-4 py-3 text-muted">{u.plan || 'Free'}</td>
                          <td className="px-4 py-3 text-muted">{formatDate(u.createdAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {section === 'genres' && (
            <div className="space-y-5">
              <form onSubmit={handleAddGenre} className="flex max-w-md gap-2">
                <input
                  value={newGenre}
                  onChange={(e) => setNewGenre(e.target.value)}
                  placeholder="New genre name…"
                  className="min-w-0 flex-1 rounded-lg border border-line bg-coal px-3 py-2 text-sm focus:border-white/40 focus:outline-none"
                />
                <button disabled={!newGenre.trim()} className="flex items-center gap-1 rounded-lg bg-red px-4 py-2 text-sm font-semibold hover:bg-red-deep disabled:opacity-40">
                  <Plus className="h-4 w-4" /> Add
                </button>
              </form>
              {sectionLoading ? (
                <p className="text-sm text-dim">Loading genres…</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {genres.map((g) => (
                    <span key={g.id} className="flex items-center gap-2 rounded-lg bg-coal px-3 py-2 text-sm">
                      {g.name}
                      <span className="text-xs text-dim">{movies.filter((m) => m.genres.includes(g.name)).length}</span>
                      <button onClick={() => void handleDeleteGenre(g)} className="text-dim hover:text-red" aria-label={`Remove ${g.name}`}>
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </span>
                  ))}
                  {genres.length === 0 && <p className="text-sm text-dim">No genres yet.</p>}
                </div>
              )}
            </div>
          )}

          {section === 'reviews' && (
            sectionLoading ? (
              <p className="text-sm text-dim">Loading reviews…</p>
            ) : reviews.length === 0 ? (
              <p className="py-10 text-center text-sm text-dim">No reviews posted yet.</p>
            ) : (
              <ul className="divide-y divide-line">
                {reviews.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-start gap-4 py-4">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">{r.userName} <span className="text-dim">on</span> <span className="text-white">{r.movieTitle}</span> · {r.rating}★</p>
                      <p className="mt-1 text-sm text-muted">{r.comment}</p>
                      <p className="mt-1 text-xs text-dim">{formatDate(r.createdAt)} · {r.userEmail}</p>
                    </div>
                    <button onClick={() => void handleDeleteReview(r)} className="flex items-center gap-1 rounded-md bg-red/15 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red/30">
                      <Trash2 className="h-3.5 w-3.5" /> Remove
                    </button>
                  </li>
                ))}
              </ul>
            )
          )}
        </main>
      </div>

      <AnimatePresence>
        {editing && (
          <UploadMovieForm
            key={editing === 'new' ? 'new' : editing.id}
            movie={editing === 'new' ? null : editing}
            onClose={() => setEditing(null)}
            onDone={(msg) => {
              setEditing(null)
              setSection('movies')
              setFilter('all')
              setToast(msg)
              void catalog.refreshAdmin()
              void loadOverview()
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
            role="status"
            className="fixed bottom-6 left-1/2 z-[60] flex w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 items-start gap-3 rounded-xl bg-white px-4 py-3 text-sm font-medium text-black shadow-2xl"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <span className="flex-1">{toast}</span>
            <button onClick={() => setToast('')} aria-label="Dismiss"><X className="h-4 w-4" /></button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export const args = {
  section: 'movies',
  movieFilter: 'all',
  uploadOpen: false,
}

export const argTypes = {
  section: { control: 'select', options: ['overview', 'movies', 'users', 'genres', 'reviews'] },
  movieFilter: { control: 'select', options: ['all', 'published', 'draft', 'processing', 'failed'] },
  uploadOpen: { control: 'boolean' },
}

const NAV = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard },
  { key: 'movies', label: 'Movies', icon: Film },
  { key: 'users', label: 'Users', icon: Users },
  { key: 'genres', label: 'Genres', icon: Tags },
  { key: 'reviews', label: 'Reviews', icon: MessageSquare },
]

function StatCard({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-2xl bg-coal p-5">
      <p className="text-xs text-muted sm:text-sm">{label}</p>
      <p className="mt-1 text-3xl font-bold">{value}</p>
      {sub && <p className="mt-1 text-xs text-dim">{sub}</p>}
    </div>
  )
}

function StatusPill({ b }: { b: string }) {
  const map: Record<string, [string, string]> = {
    published: ['Published', 'bg-emerald-500/15 text-emerald-400'],
    draft: ['Draft', 'bg-white/10 text-muted'],
    processing: ['Processing', 'bg-amber-400/15 text-amber-300'],
    failed: ['Failed', 'bg-red/20 text-white'],
  }
  const [label, cls] = map[b]
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${cls}`}>{label}</span>
}

function formatDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}
