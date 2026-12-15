import React, { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { CheckCircle2, Film, LayoutDashboard, MessageSquare, Play, Plus, Tags, Users, X, ArrowLeft } from 'lucide-react'
import { formatViews, type Movie, type Nav } from '../shared/sinema/data'
import { catalog, useCatalog, useCatalogStatus } from '../shared/sinema/catalog'
import { MovieManagement, bucket } from './components/MovieManagement'
import { UploadMovieForm } from './components/UploadMovieForm'

type Props = Partial<typeof args> & { onNav?: Nav }

export default function AdminDashboard(props: Props) {
  const { section: initialSection, movieFilter, uploadOpen, onNav } = { ...args, ...props }
  const [section, setSection] = useState(initialSection)
  const [filter, setFilter] = useState(movieFilter)
  const [editing, setEditing] = useState<Movie | 'new' | null>(uploadOpen ? 'new' : null)
  const [toast, setToast] = useState('')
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

  const totalViews = movies.reduce((s, m) => s + m.views, 0)
  const top = [...movies].sort((a, b) => b.views - a.views).slice(0, 5)
  const recent = [...movies].sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0)).slice(0, 5)
  const attention = movies.filter((m) => bucket(m) === 'failed' || bucket(m) === 'processing').length

  return (
    <div className="flex min-h-full bg-ink text-white">
      <aside className="hidden w-60 shrink-0 flex-col border-r border-line bg-coal p-4 lg:flex">
        <button onClick={() => onNav?.({ to: 'home' })} className="flex items-center gap-2 px-2 py-2">
          <span className="grid h-8 w-8 place-items-center rounded-md bg-red"><Play className="h-4 w-4 fill-white" /></span>
          <span className="font-display text-[26px] leading-none tracking-wide">SIN<span className="text-red">EMA</span></span>
          <span className="ml-1 rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-muted">ADMIN</span>
        </button>
        <nav className="mt-6 space-y-1">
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
          {catalogStatus.loading && <p role="status" className="rounded-lg bg-white/5 px-4 py-3 text-sm text-muted">Loading movies from the database…</p>}
          {catalogStatus.error && (
            <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-red/15 px-4 py-3 text-sm text-white ring-1 ring-red/40">
              <span>Could not load movies: {catalogStatus.error}</span>
              <button onClick={() => void catalog.refreshAdmin()} className="rounded-md border border-white/20 px-3 py-1.5 font-semibold hover:bg-white/10">Retry</button>
            </div>
          )}
          {section === 'overview' && (
            <>
              <section className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
                <div className="rounded-2xl bg-coal p-6">
                  <p className="text-sm text-muted">Total views · last 30 days</p>
                  <p className="mt-2 text-5xl font-bold tracking-tight">{formatViews(totalViews)}</p>
                  <p className="mt-1 text-sm text-emerald-400">+18.4% vs previous 30 days</p>
                  <div className="mt-6 flex h-32 items-end gap-1.5">
                    {VIEWS_SERIES.map((v, n) => (
                      <div key={n} className={`flex-1 rounded-t ${n === VIEWS_SERIES.length - 1 ? 'bg-red' : 'bg-white/15'}`} style={{ height: `${v}%` }} />
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-4 lg:grid-cols-1">
                  {[['Movies & series', String(movies.length)], ['Registered users', '24,812'], ['Reviews', '3,906']].map(([l, v]) => (
                    <div key={l} className="rounded-2xl bg-coal p-4 sm:p-5">
                      <p className="text-xs text-muted sm:text-sm">{l}</p>
                      <p className="mt-1 text-2xl font-bold">{v}</p>
                    </div>
                  ))}
                </div>
              </section>

              <section className="grid gap-8 lg:grid-cols-2">
                <div>
                  <h2 className="text-lg font-semibold">Most watched</h2>
                  <ol className="mt-3 divide-y divide-line">
                    {top.map((m, n) => (
                      <li key={m.id} className="flex items-center gap-3 py-3">
                        <span className="w-5 text-sm font-semibold text-dim">{n + 1}</span>
                        <img src={m.poster} alt="" className="h-12 w-8 rounded object-cover" />
                        <span className="min-w-0 flex-1 truncate text-sm font-medium">{m.title}</span>
                        <span className="text-sm text-muted">{formatViews(m.views)}</span>
                      </li>
                    ))}
                  </ol>
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-semibold">Recent uploads</h2>
                    <button onClick={() => { setSection('movies'); setFilter('all') }} className="text-sm font-semibold text-red hover:text-white">Manage</button>
                  </div>
                  <ul className="mt-3 divide-y divide-line">
                    {recent.map((m) => (
                      <li key={m.id} className="flex items-center gap-3 py-3">
                        {m.poster ? <img src={m.poster} alt="" className="h-12 w-8 rounded object-cover" /> : <span className="h-12 w-8 rounded bg-panel" />}
                        <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{m.title}</p><p className="text-xs text-dim">{m.genres.join(', ')}</p></div>
                        <StatusPill b={bucket(m)} />
                      </li>
                    ))}
                  </ul>
                </div>
              </section>
            </>
          )}

          {section === 'movies' && <MovieManagement filter={filter} onFilter={setFilter} onEdit={(m) => setEditing(m)} onToast={setToast} onNav={onNav} />}

          {section === 'users' && (
            <div className="overflow-x-auto rounded-xl border border-line">
              <table className="w-full min-w-[600px] text-left text-sm">
                <thead className="bg-coal text-xs uppercase tracking-wide text-dim"><tr><th className="px-4 py-3">User</th><th className="px-4 py-3">Role</th><th className="px-4 py-3">Plan</th><th className="px-4 py-3">Joined</th></tr></thead>
                <tbody className="divide-y divide-line">
                  {USERS.map((u) => (
                    <tr key={u.e}><td className="px-4 py-3"><p className="font-medium">{u.n}</p><p className="text-xs text-dim">{u.e}</p></td>
                      <td className="px-4 py-3"><select defaultValue={u.r} className="rounded-md border border-line bg-coal px-2 py-1 text-xs"><option>user</option><option>admin</option></select></td>
                      <td className="px-4 py-3 text-muted">{u.p}</td><td className="px-4 py-3 text-muted">{u.j}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {section === 'genres' && (
            <div className="flex flex-wrap gap-2">
              {['Action', 'Drama', 'Comedy', 'Thriller', 'Sci-Fi', 'Crime', 'Adventure', 'History', 'Family', 'Horror', 'Romance'].map((g) => (
                <span key={g} className="flex items-center gap-2 rounded-lg bg-coal px-3 py-2 text-sm">{g} <span className="text-xs text-dim">{movies.filter((m) => m.genres.includes(g)).length}</span><button className="text-dim hover:text-red" aria-label={`Remove ${g}`}><X className="h-3.5 w-3.5" /></button></span>
              ))}
              <button className="flex items-center gap-1 rounded-lg border border-dashed border-line px-3 py-2 text-sm text-muted hover:text-white"><Plus className="h-4 w-4" /> New genre</button>
            </div>
          )}

          {section === 'reviews' && (
            <ul className="divide-y divide-line">
              {REVIEWS.map((r) => (
                <li key={r.t} className="flex flex-wrap items-start gap-4 py-4">
                  <div className="min-w-0 flex-1"><p className="text-sm font-medium">{r.u} on <span className="text-white">{r.m}</span> · {r.s}★</p><p className="mt-1 text-sm text-muted">{r.t}</p></div>
                  <div className="flex gap-2"><button className="rounded-md bg-white/10 px-3 py-1.5 text-xs font-semibold hover:bg-white/20">Approve</button><button className="rounded-md bg-red/15 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red/30">Remove</button></div>
                </li>
              ))}
            </ul>
          )}
        </main>
      </div>

      <AnimatePresence>
        {editing && (
          <UploadMovieForm
            key={editing === 'new' ? 'new' : editing.id}
            movie={editing === 'new' ? null : editing}
            onClose={() => setEditing(null)}
            onDone={(msg) => { setEditing(null); setSection('movies'); setFilter('all'); setToast(msg) }}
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

const VIEWS_SERIES = [38, 42, 40, 51, 47, 55, 60, 58, 64, 61, 70, 74, 69, 78, 83, 80, 88, 92, 86, 100]

const USERS = [
  { n: 'Aline Uwase', e: 'aline@sinema.rw', r: 'user', p: 'Premium', j: 'Mar 2024' },
  { n: 'Eric Habimana', e: 'admin@sinema.rw', r: 'admin', p: 'Staff', j: 'Jan 2024' },
  { n: 'Grace Kamikazi', e: 'grace.k@gmail.com', r: 'user', p: 'Basic', j: 'May 2025' },
  { n: 'Patrick Niyonsaba', e: 'patrick.n@yahoo.com', r: 'user', p: 'Premium', j: 'Apr 2025' },
]

const REVIEWS = [
  { u: 'Jean-Claude M.', m: 'Iron Savanna', s: 5, t: 'The final battle above the city is worth the ticket alone.' },
  { u: 'Grace K.', m: 'Iron Savanna', s: 4, t: 'Strong cast and beautiful score. The middle act drags a little.' },
  { u: 'Olivier N.', m: 'Moto Mayhem', s: 5, t: 'The goat deserves an award. Laughed the whole way through.' },
]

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
