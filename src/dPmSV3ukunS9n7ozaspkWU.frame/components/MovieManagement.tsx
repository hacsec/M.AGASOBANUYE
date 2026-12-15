import React, { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Eye, EyeOff, Loader2, MonitorPlay, Pencil, RotateCcw, Search, Trash2, X, AlertTriangle } from 'lucide-react'
import { catalog, useCatalog } from '../../shared/sinema/catalog'
import { removeMovie, updateMovieStatus } from '../../shared/sinema/api'
import { formatBytes } from '../../shared/sinema/uploads'
import { CATEGORY_LABEL, type Movie, type Nav } from '../../shared/sinema/data'

type Props = { filter: string; onFilter: (f: string) => void; onEdit: (m: Movie) => void; onToast: (msg: string) => void; onNav?: Nav }

export function MovieManagement({ filter, onFilter, onEdit, onToast, onNav }: Props) {
  const movies = useCatalog()
  const [q, setQ] = useState('')
  const [preview, setPreview] = useState<string | null>(null)
  const [confirm, setConfirm] = useState<Movie | null>(null)
  const [actionError, setActionError] = useState('')

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: movies.length, published: 0, draft: 0, processing: 0, failed: 0 }
    movies.forEach((m) => c[bucket(m)]++)
    return c
  }, [movies])

  const rows = movies
    .filter((m) => filter === 'all' || bucket(m) === filter)
    .filter((m) => m.title.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0))

  const publish = async (m: Movie) => {
    setActionError('')
    try {
      catalog.upsert(await updateMovieStatus(m.id, 'publish'))
      await catalog.refreshPublic()
      await catalog.refreshAdmin()
      onToast(`“${m.title}” is live on the homepage, in ${CATEGORY_LABEL[m.type]} and in search.`)
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to publish this movie.')
    }
  }
  const unpublish = async (m: Movie) => {
    setActionError('')
    try {
      catalog.upsert(await updateMovieStatus(m.id, 'unpublish'))
      await catalog.refreshPublic()
      await catalog.refreshAdmin()
      onToast(`“${m.title}” is hidden from viewers.`)
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to unpublish this movie.')
    }
  }
  const deleteSelected = async () => {
    if (!confirm) return
    const movie = confirm
    setActionError('')
    try {
      await removeMovie(movie.id)
      await catalog.refreshAdmin()
      onToast(`“${movie.title}” deleted.`)
      setConfirm(null)
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to delete this movie.')
    }
  }
  const previewing = preview ? movies.find((m) => m.id === preview) : null

  return (
    <section>
      {actionError && <p role="alert" className="mb-4 rounded-lg bg-red/15 px-3 py-2 text-sm text-white ring-1 ring-red/40">{actionError}</p>}
      <div className="no-scrollbar flex gap-1 overflow-x-auto border-b border-line">
        {TABS.map((t) => (
          <button key={t.key} onClick={() => onFilter(t.key)} className={`-mb-px flex items-center gap-2 whitespace-nowrap border-b-2 px-3 pb-3 text-sm font-semibold ${filter === t.key ? 'border-red text-white' : 'border-transparent text-dim hover:text-white'}`}>
            {t.label}
            <span className={`rounded-full px-2 text-xs ${t.key === 'failed' && counts.failed ? 'bg-red/20 text-white' : 'bg-panel text-muted'}`}>{counts[t.key]}</span>
          </button>
        ))}
      </div>

      <label className="mt-5 flex max-w-sm items-center gap-2 rounded-lg border border-line bg-coal px-3 py-2">
        <Search className="h-4 w-4 text-dim" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search titles" className="min-w-0 flex-1 bg-transparent text-sm focus:outline-none" />
      </label>

      {rows.length === 0 ? (
        <p className="py-16 text-center text-sm text-dim">{q ? `No titles match “${q}”.` : `Nothing in ${TABS.find((t) => t.key === filter)?.label}.`}</p>
      ) : (
        <ul className="mt-4 divide-y divide-line rounded-xl border border-line">
          <li className="hidden grid-cols-[minmax(0,2.2fr)_1fr_1fr_1.1fr_auto] gap-4 bg-coal px-4 py-3 text-xs font-semibold uppercase tracking-wide text-dim md:grid">
            <span>Title</span><span>Category</span><span>Uploaded</span><span>Status</span><span className="w-[168px] text-right">Actions</span>
          </li>
          {rows.map((m) => {
            const b = bucket(m)
            const ready = (m.uploadStatus ?? 'ready') === 'ready'
            return (
              <li key={m.id} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 px-4 py-3 md:grid-cols-[minmax(0,2.2fr)_1fr_1fr_1.1fr_auto]">
                <div className="flex min-w-0 items-center gap-3">
                  {m.poster ? <img src={m.poster} alt="" className="h-14 w-10 shrink-0 rounded object-cover" /> : <span className="h-14 w-10 shrink-0 rounded bg-panel" />}
                  <div className="min-w-0">
                    <p className="truncate font-medium">{m.title}</p>
                    <p className="truncate text-xs text-dim">{m.sourceFile ? `${m.sourceFile.name} · ${formatBytes(m.sourceFile.size)}` : `${m.year} · ${m.duration}`}</p>
                  </div>
                </div>
                <span className="hidden text-sm text-muted md:block">{CATEGORY_LABEL[m.type]}</span>
                <span className="hidden text-sm text-muted md:block">{m.createdAt ? fmtDate(m.createdAt) : '—'}</span>
                <div className="col-start-1 md:col-start-auto">
                  <Status bucket={b} />
                  {b === 'failed' && m.failureReason && <p className="mt-1 text-xs text-dim">{m.failureReason}</p>}
                </div>
                <div className="col-start-2 row-span-2 row-start-1 flex justify-end gap-1 md:col-start-auto md:row-span-1 md:row-start-auto md:w-[168px]">
                  <Act label="Preview" onClick={() => setPreview(m.id)}><MonitorPlay className="h-4 w-4" /></Act>
                  {b === 'failed' ? (
                    <Act label="Retry upload" onClick={() => onEdit(m)}><RotateCcw className="h-4 w-4" /></Act>
                  ) : (
                    <Act label="Edit" onClick={() => onEdit(m)}><Pencil className="h-4 w-4" /></Act>
                  )}
                  {m.published ? (
                    <Act label="Unpublish" onClick={() => unpublish(m)}><EyeOff className="h-4 w-4" /></Act>
                  ) : (
                    <Act label={ready ? 'Publish' : 'Available when the video is ready'} disabled={!ready} onClick={() => publish(m)} primary><Eye className="h-4 w-4" /></Act>
                  )}
                  <Act label="Delete" danger onClick={() => setConfirm(m)}><Trash2 className="h-4 w-4" /></Act>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <AnimatePresence>
        {previewing && <PreviewModal movie={previewing} onClose={() => setPreview(null)} onPublish={() => publish(previewing)} onUnpublish={() => unpublish(previewing)} onOpen={() => onNav?.({ to: 'details', id: previewing.id })} />}
        {confirm && (
          <Modal onClose={() => setConfirm(null)}>
            <div className="p-6">
              <AlertTriangle className="h-8 w-8 text-red" />
              <h3 className="mt-3 text-lg font-bold">Delete “{confirm.title}”?</h3>
              <p className="mt-2 text-sm text-muted">This removes the movie, its reviews and watch history, and deletes its video, poster and banner from media storage. It can’t be undone.</p>
              <div className="mt-6 flex justify-end gap-3">
                <button onClick={() => setConfirm(null)} className="rounded-lg border border-line px-4 py-2 text-sm font-semibold">Keep it</button>
                <button onClick={() => void deleteSelected()} className="rounded-lg bg-red px-4 py-2 text-sm font-semibold hover:bg-red-deep">Delete movie</button>
              </div>
            </div>
          </Modal>
        )}
      </AnimatePresence>
    </section>
  )
}

export const bucket = (m: Movie) => {
  const s = m.uploadStatus ?? 'ready'
  if (s === 'failed') return 'failed'
  if (s === 'uploading' || s === 'processing') return 'processing'
  return m.published ? 'published' : 'draft'
}

const TABS = [
  { key: 'all', label: 'All Movies' },
  { key: 'published', label: 'Published' },
  { key: 'draft', label: 'Drafts' },
  { key: 'processing', label: 'Processing' },
  { key: 'failed', label: 'Failed Uploads' },
]

function Status({ bucket: b }: { bucket: string }) {
  const map: Record<string, [string, string]> = {
    published: ['Published', 'bg-emerald-500/15 text-emerald-400'],
    draft: ['Draft', 'bg-white/10 text-muted'],
    processing: ['Processing', 'bg-amber-400/15 text-amber-300'],
    failed: ['Upload failed', 'bg-red/20 text-white'],
  }
  const [label, cls] = map[b]
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${cls}`}>
      {b === 'processing' && <Loader2 className="h-3 w-3 animate-spin" />}
      {label}
    </span>
  )
}

function Act({ children, label, onClick, danger, primary, disabled }: { children: React.ReactNode; label: string; onClick: () => void; danger?: boolean; primary?: boolean; disabled?: boolean }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={`grid h-9 w-9 place-items-center rounded-md transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-30 ${
        primary ? 'bg-red/15 text-white hover:bg-red' : danger ? 'text-muted hover:bg-white/10 hover:text-red' : 'text-muted hover:bg-white/10 hover:text-white'
      }`}
    >
      {children}
    </button>
  )
}

function Modal({ children, onClose, wide }: { children: React.ReactNode; onClose: () => void; wide?: boolean }) {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4" onClick={onClose}>
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.96 }}
        transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
        onClick={(e) => e.stopPropagation()}
        className={`w-full overflow-hidden rounded-2xl bg-coal ring-1 ring-white/10 ${wide ? 'max-w-3xl' : 'max-w-md'}`}
      >
        {children}
      </motion.div>
    </motion.div>
  )
}

function PreviewModal({ movie: m, onClose, onPublish, onUnpublish, onOpen }: { movie: Movie; onClose: () => void; onPublish: () => void; onUnpublish: () => void; onOpen: () => void }) {
  const ready = (m.uploadStatus ?? 'ready') === 'ready'
  return (
    <Modal onClose={onClose} wide>
      <div className="relative aspect-video bg-black">
        {m.videoUrl && ready ? (
          <video src={m.videoUrl} poster={m.backdrop} controls className="h-full w-full object-contain" />
        ) : (
          <>
            {m.backdrop && <img src={m.backdrop} alt="" className="h-full w-full object-cover opacity-60" />}
            <p className="absolute inset-0 grid place-items-center text-sm font-medium">
              {ready ? 'Sample title · plays its preview on the Watch screen' : m.uploadStatus === 'failed' ? 'Upload failed · no playable video' : 'Video is processing…'}
            </p>
          </>
        )}
        <button onClick={onClose} className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-black/60 hover:bg-black" aria-label="Close preview"><X className="h-5 w-5" /></button>
      </div>
      <div className="flex flex-wrap items-start gap-4 p-5">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2"><h3 className="truncate text-xl font-bold">{m.title}</h3><Status bucket={bucket(m)} /></div>
          <p className="mt-1 text-sm text-dim">{[m.year, m.duration, CATEGORY_LABEL[m.type], m.language, m.ageRating].filter(Boolean).join(' · ')}</p>
          <p className="mt-3 line-clamp-2 text-sm text-muted">{m.description}</p>
        </div>
        <div className="flex gap-2">
          <button onClick={onOpen} className="rounded-lg border border-line px-4 py-2 text-sm font-semibold hover:border-white/40">Open details page</button>
          {m.published ? (
            <button onClick={onUnpublish} className="rounded-lg border border-line px-4 py-2 text-sm font-semibold hover:border-white/40">Unpublish</button>
          ) : (
            <button onClick={onPublish} disabled={!ready} className="rounded-lg bg-red px-4 py-2 text-sm font-semibold hover:bg-red-deep disabled:opacity-40">Publish</button>
          )}
        </div>
      </div>
    </Modal>
  )
}

const fmtDate = (t: number) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
