import React, { useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { AlertCircle, Loader2, X } from 'lucide-react'
import { catalog } from '../../shared/sinema/catalog'
import type { Movie } from '../../shared/sinema/data'
import { findDuplicate, slugify, startProcessing, uploadFile, validateFile, type MediaKind, type UploadHandle } from '../../shared/sinema/uploads'
import { DropZone, type Slot } from './DropZone'

type Props = { movie: Movie | null; onClose: () => void; onDone: (message: string) => void }

const EMPTY: Slot = { progress: 0, status: 'empty' }
const KINDS: MediaKind[] = ['video', 'poster', 'banner', 'trailer']

export function UploadMovieForm({ movie, onClose, onDone }: Props) {
  const isNew = !movie
  const needsVideo = isNew || movie?.uploadStatus === 'failed'
  const [f, setF] = useState(() => initial(movie))
  const [slots, setSlots] = useState<Record<MediaKind, Slot>>({ video: EMPTY, poster: EMPTY, banner: EMPTY, trailer: EMPTY })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [banner, setBanner] = useState('')
  const handles = useRef<UploadHandle[]>([])

  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => {
    setF((s) => ({ ...s, [k]: v }))
    setErrors((e) => ({ ...e, [k]: '' }))
  }
  const setSlot = (k: MediaKind, s: Partial<Slot>) => setSlots((all) => ({ ...all, [k]: { ...all[k], ...s } }))

  const select = (k: MediaKind, file: File) => {
    const err = validateFile(k, file) ?? (k === 'video' && findDuplicate(file, movie?.id) ? `This file was already uploaded as “${findDuplicate(file, movie?.id)!.title}”.` : null)
    if (slots[k].preview) URL.revokeObjectURL(slots[k].preview!)
    setSlot(k, { file, progress: 0, status: err ? 'error' : 'selected', error: err ?? undefined, preview: k === 'poster' || k === 'banner' ? URL.createObjectURL(file) : undefined })
    setErrors((e) => ({ ...e, [k]: '' }))
    if (k === 'video' && !f.title) set('title', titleFromFile(file.name))
  }
  const clear = (k: MediaKind) => {
    if (slots[k].preview) URL.revokeObjectURL(slots[k].preview!)
    setSlot(k, EMPTY)
  }

  const validate = () => {
    const e: Record<string, string> = {}
    if (!f.title.trim()) e.title = 'Enter the title.'
    if (f.description.trim().length < 20) e.description = 'Write at least 20 characters.'
    if (!(f.year >= 1900 && f.year <= 2030)) e.year = 'Enter a year between 1900 and 2030.'
    if (!(f.minutes > 0 && f.minutes < 600)) e.minutes = 'Enter the length in minutes.'
    if (f.genres.length === 0) e.genres = 'Pick at least one genre.'
    if (!f.language) e.language = 'Choose a language.'
    if (!f.country.trim()) e.country = 'Enter the country.'
    if (!f.director.trim()) e.director = 'Enter the director.'
    if (!f.cast.trim()) e.cast = 'Add at least one cast member.'
    if (f.region === 'agasobanuye' && !f.narrator.trim()) e.narrator = 'Agasobanuye titles need a narrator.'
    if (needsVideo && !slots.video.file) e.video = 'Choose the movie file.'
    if (isNew && !slots.poster.file) e.poster = 'Choose a poster.'
    if (isNew && !slots.banner.file) e.banner = 'Choose a banner.'
    KINDS.forEach((k) => slots[k].status === 'error' && (e[k] = slots[k].error ?? 'Fix this file.'))
    setErrors(e)
    return Object.values(e).filter(Boolean).length === 0
  }

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault()
    setBanner('')
    if (!validate()) return setBanner('Some details are missing. Check the highlighted fields.')
    setBusy(true)

    const id = movie?.id ?? `${slugify(f.title)}-${Date.now().toString(36).slice(-4)}`
    const before = movie
    const details = toMovie(f, id, movie, slots)
    const videoChanging = !!slots.video.file
    // 1. Row saved first as a draft with upload_status = uploading, inside a transaction server-side.
    catalog.upsert({ ...details, published: videoChanging ? false : details.published, uploadStatus: videoChanging ? 'uploading' : details.uploadStatus })

    // 2. Each selected file goes up in parallel, with live progress.
    const pending = KINDS.filter((k) => slots[k].file)
    handles.current = pending.map((k) => {
      setSlot(k, { status: 'uploading', progress: 0 })
      return uploadFile(k, slots[k].file!, (p) => setSlot(k, { progress: p }))
    })

    try {
      const results = await Promise.all(handles.current.map((h) => h.done))
      const media: Partial<Movie> = {}
      pending.forEach((k, i) => {
        setSlot(k, { status: 'done', progress: 100 })
        const url = results[i].url
        if (k === 'video') media.videoUrl = url
        if (k === 'trailer') media.trailerUrl = url
        if (k === 'poster') media.poster = url
        if (k === 'banner') media.backdrop = url
      })
      catalog.patch(id, media)
      // 3. Provider processes the video; the movie only goes live once it is ready.
      if (videoChanging) startProcessing(id, f.publication === 'publish')
      else if (f.publication === 'publish') catalog.publish(id)
      else catalog.unpublish(id)
      setBusy(false)
      onDone(
        videoChanging
          ? f.publication === 'publish'
            ? `“${f.title}” uploaded. It will go live automatically when processing finishes.`
            : `“${f.title}” uploaded and processing. It is saved as a draft.`
          : `“${f.title}” saved.`,
      )
    } catch (err) {
      setBusy(false)
      if ((err as Error).message === 'cancelled') {
        // Abandoned upload cleanup: drop the new row, or restore the old one.
        if (isNew) catalog.remove(id)
        else if (before) catalog.upsert(before)
        KINDS.forEach((k) => slots[k].file && setSlot(k, { status: 'selected', progress: 0 }))
        setBanner('Upload cancelled. Nothing was saved.')
      } else {
        catalog.patch(id, { uploadStatus: 'failed', failureReason: (err as Error).message })
        setBanner('The upload failed. Your details are kept, so try again.')
      }
    }
  }

  const cancelUpload = () => handles.current.forEach((h) => h.cancel())
  const overall = busy ? Math.round(KINDS.filter((k) => slots[k].file).reduce((s, k, _, a) => s + slots[k].progress / a.length, 0)) : 0

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className="fixed inset-0 z-50 flex justify-end bg-black/70" onClick={() => !busy && onClose()}>
      <motion.form
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        initial={{ x: 40, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        exit={{ x: 40, opacity: 0 }}
        transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
        noValidate
        className="flex h-full w-full max-w-4xl flex-col bg-coal"
      >
        <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-4 sm:px-8">
          <div className="min-w-0">
            <h2 className="truncate text-xl font-bold">{isNew ? 'Add new movie' : movie?.uploadStatus === 'failed' ? `Retry upload · ${movie.title}` : `Edit · ${movie?.title}`}</h2>
            <p className="text-sm text-dim">Files go to SINEMA’s media storage. Viewers only see it once it is published and the video is ready.</p>
          </div>
          <button type="button" disabled={busy} onClick={onClose} aria-label="Close" className="grid h-9 w-9 shrink-0 place-items-center rounded-full hover:bg-white/10 disabled:opacity-30"><X className="h-5 w-5" /></button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-6 sm:px-8">
          {banner && (
            <p role="alert" className="mb-6 flex items-start gap-2 rounded-lg bg-red/15 px-3 py-2.5 text-sm ring-1 ring-red/40"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red" />{banner}</p>
          )}

          <div className="grid gap-8 lg:grid-cols-[1fr_1.15fr]">
            <section className="space-y-5">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-dim">Media</h3>
              <Err msg={errors.video}><DropZone kind="video" label="Movie file" required={needsVideo} tall slot={slots.video} locked={busy} existing={movie?.backdrop} onSelect={(x) => select('video', x)} onClear={() => clear('video')} /></Err>
              <div className="grid gap-5 sm:grid-cols-2">
                <Err msg={errors.poster}><DropZone kind="poster" label="Poster" required={isNew} slot={slots.poster} locked={busy} existing={movie?.poster} onSelect={(x) => select('poster', x)} onClear={() => clear('poster')} /></Err>
                <Err msg={errors.banner}><DropZone kind="banner" label="Banner" required={isNew} slot={slots.banner} locked={busy} existing={movie?.backdrop} onSelect={(x) => select('banner', x)} onClear={() => clear('banner')} /></Err>
              </div>
              <DropZone kind="trailer" label="Trailer (optional)" slot={slots.trailer} locked={busy} onSelect={(x) => select('trailer', x)} onClear={() => clear('trailer')} />
            </section>

            <section className="space-y-5">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-dim">Details</h3>
              <Field label="Title" required error={errors.title}><input value={f.title} onChange={(e) => set('title', e.target.value)} className={IN} placeholder="e.g. Morning on Kivu" disabled={busy} /></Field>
              <Field label="Description" required error={errors.description}><textarea value={f.description} onChange={(e) => set('description', e.target.value)} rows={3} className={IN + ' resize-none'} placeholder="One or two sentences viewers see on the details page." disabled={busy} /></Field>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                <Field label="Release year" required error={errors.year}><input type="number" value={f.year} onChange={(e) => set('year', Number(e.target.value))} className={IN} disabled={busy} /></Field>
                <Field label="Duration (min)" required error={errors.minutes}><input type="number" value={f.minutes || ''} onChange={(e) => set('minutes', Number(e.target.value))} className={IN} placeholder="118" disabled={busy} /></Field>
                <Field label="Age rating" required><select value={f.ageRating} onChange={(e) => set('ageRating', e.target.value)} className={IN} disabled={busy}>{['G', 'PG', '13+', '16+', '18+'].map((a) => <option key={a}>{a}</option>)}</select></Field>
              </div>

              <Field label="Genre" required error={errors.genres}>
                <div className="flex flex-wrap gap-2">
                  {GENRES.map((g) => {
                    const on = f.genres.includes(g)
                    return (
                      <button type="button" key={g} disabled={busy} onClick={() => set('genres', on ? f.genres.filter((x) => x !== g) : [...f.genres, g])} className={`rounded-md border px-2.5 py-1 text-xs font-medium ${on ? 'border-red bg-red/15 text-white' : 'border-line text-muted hover:border-white/30'}`}>
                        {g}
                      </button>
                    )
                  })}
                </div>
              </Field>

              <div className="grid grid-cols-2 gap-4">
                <Field label="Type" required>
                  <div className="flex rounded-lg border border-line p-1">
                    {(['movie', 'series'] as const).map((k) => (
                      <button type="button" key={k} disabled={busy} onClick={() => set('kind', k)} className={`flex-1 rounded-md py-1.5 text-sm font-medium capitalize ${f.kind === k ? 'bg-white text-black' : 'text-muted'}`}>{k}</button>
                    ))}
                  </div>
                </Field>
                <Field label="Category" required>
                  <select value={f.region} onChange={(e) => set('region', e.target.value as typeof f.region)} className={IN} disabled={busy}>
                    <option value="international">International</option>
                    <option value="african">African</option>
                    <option value="agasobanuye">Agasobanuye</option>
                  </select>
                </Field>
                <Field label="Language" required error={errors.language}>
                  <select value={f.language} onChange={(e) => set('language', e.target.value)} className={IN} disabled={busy}>
                    {['Kinyarwanda', 'English', 'French', 'Swahili', 'Yoruba'].map((l) => <option key={l}>{l}</option>)}
                  </select>
                </Field>
                <Field label="Country" required error={errors.country}><input value={f.country} onChange={(e) => set('country', e.target.value)} className={IN} placeholder="Rwanda" disabled={busy} /></Field>
              </div>
              {f.region === 'agasobanuye' && (
                <Field label="Narrator" required error={errors.narrator}><input value={f.narrator} onChange={(e) => set('narrator', e.target.value)} className={IN} placeholder="Who narrates it in Kinyarwanda" disabled={busy} /></Field>
              )}
              <Field label="Director" required error={errors.director}><input value={f.director} onChange={(e) => set('director', e.target.value)} className={IN} disabled={busy} /></Field>
              <Field label="Cast (comma separated)" required error={errors.cast}><input value={f.cast} onChange={(e) => set('cast', e.target.value)} className={IN} placeholder="Ineza Uwase, Jean-Paul Habimana" disabled={busy} /></Field>

              <div className="space-y-3 rounded-xl bg-ink p-4">
                <label className="flex items-center gap-3 text-sm"><input type="checkbox" checked={f.featured} onChange={(e) => set('featured', e.target.checked)} disabled={busy} className="h-4 w-4 accent-[#e50914]" /> Feature in the homepage banner</label>
                <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
                  <label className="flex items-center gap-2"><input type="radio" checked={f.publication === 'draft'} onChange={() => set('publication', 'draft')} disabled={busy} className="accent-[#e50914]" /> Save as draft</label>
                  <label className="flex items-center gap-2"><input type="radio" checked={f.publication === 'publish'} onChange={() => set('publication', 'publish')} disabled={busy} className="accent-[#e50914]" /> Publish when the video is ready</label>
                </div>
              </div>
            </section>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 border-t border-line px-5 py-4 sm:px-8">
          {busy ? (
            <>
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <Loader2 className="h-4 w-4 shrink-0 animate-spin text-red" />
                <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-white/10"><div className="h-full bg-red transition-[width] duration-150" style={{ width: `${overall}%` }} /></div>
                <span className="w-24 shrink-0 text-sm tabular-nums text-muted">Uploading {overall}%</span>
              </div>
              <button type="button" onClick={cancelUpload} className="rounded-lg border border-line px-5 py-2.5 text-sm font-semibold hover:border-white/40">Cancel upload</button>
            </>
          ) : (
            <>
              <button type="button" onClick={onClose} className="ml-auto rounded-lg border border-line px-5 py-2.5 text-sm font-semibold hover:border-white/40">Close</button>
              <button className="rounded-lg bg-red px-6 py-2.5 text-sm font-semibold hover:bg-red-deep">{isNew || needsVideo ? 'Upload movie' : 'Save changes'}</button>
            </>
          )}
        </div>
      </motion.form>
    </motion.div>
  )
}

const IN = 'w-full rounded-lg border border-line bg-ink px-3 py-2.5 text-sm focus:border-white/40 focus:outline-none disabled:opacity-60'
const GENRES = ['Action', 'Drama', 'Comedy', 'Thriller', 'Sci-Fi', 'Crime', 'Adventure', 'History', 'Family', 'Horror', 'Romance', 'Documentary']

function Field({ label, required, error, children }: { label: string; required?: boolean; error?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm text-muted">{label}{required && <span className="text-red"> *</span>}</span>
      {children}
      {error && <span className="mt-1 block text-xs text-red">{error}</span>}
    </label>
  )
}

function Err({ msg, children }: { msg?: string; children: React.ReactNode }) {
  return <div>{children}{msg && <p className="mt-1 text-xs text-red">{msg}</p>}</div>
}

function initial(m: Movie | null) {
  return {
    title: m?.title ?? '',
    description: m?.description ?? '',
    year: m?.year ?? new Date().getFullYear(),
    minutes: m ? minutesOf(m.duration) : 0,
    genres: m?.genres ?? [],
    language: m?.language ?? 'Kinyarwanda',
    country: m?.country ?? (m ? '' : 'Rwanda'),
    director: m?.director ?? '',
    cast: m?.cast.join(', ') ?? '',
    ageRating: m?.ageRating ?? '13+',
    kind: m?.kind ?? (m?.type === 'series' ? 'series' : 'movie'),
    region: m?.region ?? (m?.type === 'african' || m?.type === 'agasobanuye' ? m.type : 'international'),
    narrator: m?.narrator ?? '',
    featured: m?.featured ?? false,
    publication: (m?.published ? 'publish' : 'draft') as 'publish' | 'draft',
  }
}

function toMovie(f: ReturnType<typeof initial>, id: string, prev: Movie | null, slots: Record<MediaKind, Slot>): Movie {
  return {
    id,
    title: f.title.trim(),
    description: f.description.trim(),
    year: f.year,
    duration: `${Math.floor(f.minutes / 60)}h ${String(f.minutes % 60).padStart(2, '0')}m`,
    genres: f.genres,
    language: f.language,
    country: f.country.trim(),
    director: f.director.trim(),
    cast: f.cast.split(',').map((c) => c.trim()).filter(Boolean),
    ageRating: f.ageRating,
    kind: f.kind,
    region: f.region,
    type: f.kind === 'series' ? 'series' : f.region === 'international' ? 'movie' : f.region,
    narrator: f.region === 'agasobanuye' ? f.narrator.trim() : undefined,
    featured: f.featured,
    poster: slots.poster.preview ?? prev?.poster ?? '',
    backdrop: slots.banner.preview ?? prev?.backdrop ?? '',
    rating: prev?.rating ?? 0,
    views: prev?.views ?? 0,
    subtitles: prev?.subtitles ?? [f.language],
    published: prev?.published ?? false,
    uploadStatus: prev?.uploadStatus ?? 'ready',
    videoUrl: prev?.videoUrl,
    trailerUrl: prev?.trailerUrl,
    createdAt: prev?.createdAt ?? Date.now(),
    publishedAt: prev?.publishedAt,
    sourceFile: slots.video.file ? { name: slots.video.file.name, size: slots.video.file.size } : prev?.sourceFile,
    failureReason: undefined,
  }
}

const minutesOf = (d: string) => Number(d.match(/(\d+)h/)?.[1] ?? 0) * 60 + Number(d.match(/(\d+)m/)?.[1] ?? 0)
const titleFromFile = (name: string) => name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').replace(/\b(master|final|1080p|4k)\b/gi, '').trim().replace(/\b\w/g, (c) => c.toUpperCase())
