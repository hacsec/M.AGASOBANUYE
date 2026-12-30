import React, { useEffect, useState } from 'react'
import { ArrowLeft, Calendar, Captions, Check, Clock, Eye, Heart, Mic, Play, Plus, Star } from 'lucide-react'
import { Header } from '../shared/sinema/Header'
import { Footer } from '../shared/sinema/Footer'
import { MovieCarousel } from '../shared/sinema/MovieCarousel'
import { formatRating, formatViews, type Movie, type Nav } from '../shared/sinema/data'
import { useCatalog, useCatalogStatus, catalog, isPublic } from '../shared/sinema/catalog'
import { createReview, getPublicMovie, getReviews, type MovieReview } from '../shared/sinema/api'

type Props = Partial<typeof args> & {
  onNav?: Nav
  watchlist?: string[]
  onToggleWatchlist?: (id: string) => void
}

export default function MovieDetails(props: Props) {
  const { movieId, signedIn, isAdmin, onNav, watchlist, onToggleWatchlist } = { ...args, ...props }
  const movies = useCatalog()
  const catalogStatus = useCatalogStatus()
  const cached = catalog.byId(movieId)
  const [fetched, setFetched] = useState<Movie | null>(null)
  const [fetching, setFetching] = useState(false)
  const [fetchError, setFetchError] = useState<string | null>(null)
  const m = cached ?? fetched ?? undefined
  const hidden = !m || !isPublic(m)
  const [localList, setLocalList] = useState<string[]>([])
  const list = watchlist ?? localList
  const saved = m ? list.includes(m.id) : false
  const toggle = () => {
    if (!m) return
    if (onToggleWatchlist) onToggleWatchlist(m.id)
    else setLocalList((current) => current.includes(m.id) ? current.filter((id) => id !== m.id) : [...current, m.id])
  }
  const [reviews, setReviews] = useState<MovieReview[]>([])
  const [reviewsLoading, setReviewsLoading] = useState(false)
  const [reviewError, setReviewError] = useState('')
  const [reviewNotice, setReviewNotice] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [myRating, setMyRating] = useState(0)
  const [text, setText] = useState('')
  const similar = m ? movies.filter((x) => isPublic(x) && x.id !== m.id && x.genres.some((g) => m.genres.includes(g))) : []

  useEffect(() => {
    if (cached || !movieId) return
    let active = true
    setFetching(true)
    setFetchError(null)
    getPublicMovie(movieId)
      .then((movie) => {
        if (!active) return
        setFetched(movie)
        catalog.upsert(movie)
        setFetching(false)
      })
      .catch((err) => {
        if (!active) return
        setFetchError(err instanceof Error ? err.message : 'Movie not found.')
        setFetching(false)
      })
    return () => { active = false }
  }, [cached, movieId])

  useEffect(() => {
    if (!m || !isPublic(m)) {
      setReviews([])
      return
    }
    let active = true
    setReviewsLoading(true)
    setReviewError('')
    getReviews(m.id)
      .then((rows) => {
        if (!active) return
        setReviews(rows)
        setReviewsLoading(false)
      })
      .catch(() => {
        if (!active) return
        setReviewsLoading(false)
      })
    return () => { active = false }
  }, [m?.id, m?.published])

  if (!m) {
    return (
      <div className="min-h-full bg-ink text-white">
        <Header active="" signedIn={signedIn} isAdmin={isAdmin} onNav={onNav} />
        <div className="grid place-items-center px-4 py-32 text-center">
          <p className="text-xl font-semibold">{(catalogStatus.loading || fetching) ? 'Loading movie…' : (catalogStatus.error || fetchError) ? 'Movie is unavailable right now.' : 'Movie not found.'}</p>
          {(catalogStatus.error || fetchError) && <p role="alert" className="mt-2 text-sm text-dim">{catalogStatus.error || fetchError}</p>}
          <button onClick={() => onNav?.({ to: 'home' })} className="mt-6 rounded-full bg-red px-6 py-2.5 text-sm font-semibold hover:bg-red-deep">Back to Home</button>
        </div>
      </div>
    )
  }
  if (hidden && !isAdmin) {
    return (
      <div className="min-h-full bg-ink text-white">
        <Header active="" signedIn={signedIn} isAdmin={isAdmin} onNav={onNav} />
        <div className="grid place-items-center px-4 py-32 text-center">
          <p className="text-2xl font-semibold">This title isn’t available</p>
          <p className="mt-2 max-w-sm text-sm text-dim">It may have been removed or isn’t published yet.</p>
          <button onClick={() => onNav?.({ to: 'home' })} className="mt-6 rounded-full bg-red px-6 py-2.5 text-sm font-semibold hover:bg-red-deep">Back to Home</button>
        </div>
      </div>
    )
  }

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!signedIn) return onNav?.({ to: 'auth', mode: 'login' })
    if (!myRating || !text.trim()) return
    setSubmitting(true)
    setReviewError('')
    setReviewNotice('')
    try {
      const created = await createReview(m.id, { rating: myRating, comment: text.trim() })
      setReviews((current) => [created, ...current])
      if (typeof created.movieRating === 'number') {
        catalog.patch(m.id, { rating: created.movieRating })
      }
      setText('')
      setMyRating(0)
      setReviewNotice('Thanks! Your review has been posted.')
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : 'Unable to post your review.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-full bg-ink text-white">
      <Header active={m.type === 'movie' ? 'movie' : m.type} signedIn={signedIn} isAdmin={isAdmin} onNav={onNav} />

      <section className="relative">
        <div className="absolute inset-0 h-[520px] overflow-hidden">
          {m.backdrop && <img src={m.backdrop} alt="" className="h-full w-full object-cover opacity-50" />}
          <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/60 to-ink/20" />
        </div>
        <div className="relative mx-auto max-w-[1400px] px-4 pt-6 sm:px-6 lg:px-10">
          <button onClick={() => onNav?.({ to: 'home' })} className="flex items-center gap-1.5 text-sm text-muted hover:text-white">
            <ArrowLeft className="h-4 w-4" /> Back to browse
          </button>
          {hidden && (
            <p className="mt-4 w-fit rounded-lg bg-white/10 px-3 py-2 text-sm">Admin preview · this title is {m.uploadStatus !== 'ready' ? m.uploadStatus : 'a draft'} and hidden from viewers.</p>
          )}
          <div className="mt-8 flex flex-col gap-8 md:flex-row md:items-end">
            {m.poster && <img src={m.poster} alt={m.title} className="w-44 shrink-0 rounded-xl shadow-2xl ring-1 ring-white/10 sm:w-56 lg:w-64" />}
            <div className="min-w-0 flex-1 pb-2">
              <div className="flex flex-wrap gap-2">
                {m.type === 'agasobanuye' && <span className="rounded bg-red px-2 py-0.5 text-xs font-bold uppercase">Agasobanuye</span>}
                {m.type === 'series' && <span className="rounded bg-white px-2 py-0.5 text-xs font-bold uppercase text-black">Series</span>}
                {m.type === 'african' && <span className="rounded bg-white/15 px-2 py-0.5 text-xs font-bold uppercase">African Cinema</span>}
                {m.accessType && m.accessType !== 'free' && (
                  <span className="rounded bg-gold/20 px-2 py-0.5 text-xs font-bold uppercase text-gold">{m.accessType}</span>
                )}
              </div>
              <h1 className="mt-3 font-display text-5xl leading-[0.9] tracking-wide sm:text-7xl">{m.title}</h1>
              <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
                <span className="flex items-center gap-1.5 font-semibold"><Star className="h-4 w-4 fill-gold text-gold" /> {m.rating > 0 ? `${m.rating.toFixed(1)}/5` : 'No ratings'}</span>
                <span className="flex items-center gap-1.5 text-muted"><Calendar className="h-4 w-4" /> {m.year}</span>
                <span className="flex items-center gap-1.5 text-muted"><Clock className="h-4 w-4" /> {m.duration}</span>
                <span className="flex items-center gap-1.5 text-muted"><Eye className="h-4 w-4" /> {formatViews(m.views)} views</span>
                {m.ageRating && <span className="rounded border border-white/40 px-1.5 text-xs font-semibold">{m.ageRating}</span>}
                {m.genres.map((g) => (
                  <button key={g} onClick={() => onNav?.({ to: 'browse', category: 'all', genre: g })} className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-medium hover:bg-white/20">{g}</button>
                ))}
              </div>
              <p className="mt-5 max-w-2xl text-base text-white/85 sm:text-lg">{m.description}</p>
              <div className="mt-7 flex flex-wrap gap-3">
                <button onClick={() => onNav?.({ to: 'watch', id: m.id })} className="flex items-center gap-2 rounded-full bg-red px-7 py-3 font-semibold hover:bg-red-deep">
                  <Play className="h-5 w-5 fill-white" /> Watch Now
                </button>
                <button onClick={toggle} className="flex items-center gap-2 rounded-full border border-white/40 px-6 py-3 font-semibold hover:border-white">
                  {saved ? <Check className="h-5 w-5" /> : <Plus className="h-5 w-5" />} {saved ? 'In Watchlist' : 'Watchlist'}
                </button>
                <button onClick={toggle} className={`grid h-12 w-12 place-items-center rounded-full border ${saved ? 'border-red bg-red/15' : 'border-white/40 hover:border-white'}`} aria-label={saved ? 'Remove from watchlist' : 'Add to watchlist'}>
                  <Heart className={`h-5 w-5 ${saved ? 'fill-red text-red' : ''}`} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="relative z-10 mx-auto mt-14 grid max-w-[1400px] gap-12 px-4 sm:px-6 lg:grid-cols-[1fr_320px] lg:px-10">
        <div className="min-w-0 space-y-12">
          <section>
            <h2 className="text-2xl font-bold">Ratings & Reviews</h2>
            <div className="mt-5 flex items-center gap-6">
              <p className="text-5xl font-bold">{formatRating(m.rating)}</p>
              <div>
                <div className="flex gap-0.5">{[1, 2, 3, 4, 5].map((s) => <Star key={s} className={`h-5 w-5 ${s <= Math.round(m.rating) ? 'fill-gold text-gold' : 'text-line'}`} />)}</div>
                <p className="mt-1 text-sm text-dim">{reviews.length} {reviews.length === 1 ? 'review' : 'reviews'}</p>
              </div>
            </div>

            {!hidden && (
              <form onSubmit={submitReview} className="mt-6 rounded-xl bg-coal p-5">
                <p className="font-semibold">{signedIn ? 'Rate this title' : 'Log in to leave a review'}</p>
                <div className="mt-3 flex gap-1">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <button type="button" key={s} onClick={() => setMyRating(s)} aria-label={`${s} stars`}>
                      <Star className={`h-7 w-7 ${s <= myRating ? 'fill-gold text-gold' : 'text-dim hover:text-muted'}`} />
                    </button>
                  ))}
                </div>
                <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} placeholder="What did you think?" className="mt-3 w-full resize-none rounded-lg border border-line bg-ink px-3 py-2 text-sm placeholder:text-dim focus:border-white/40 focus:outline-none" />
                {reviewError && <p role="alert" className="mt-2 text-sm text-red">{reviewError}</p>}
                {reviewNotice && <p role="status" className="mt-2 text-sm text-emerald-400">{reviewNotice}</p>}
                <button className="mt-3 rounded-lg bg-red px-5 py-2 text-sm font-semibold hover:bg-red-deep disabled:opacity-40" disabled={submitting || (signedIn && (!myRating || !text.trim()))}>
                  {submitting ? 'Posting…' : signedIn ? 'Post review' : 'Log in'}
                </button>
              </form>
            )}

            {reviewsLoading ? (
              <p className="mt-6 text-sm text-dim">Loading reviews…</p>
            ) : reviews.length === 0 ? (
              <p className="mt-6 text-sm text-dim">No reviews yet. Be the first to share your thoughts.</p>
            ) : (
              <ul className="mt-6 divide-y divide-line">
                {reviews.map((r) => (
                  <li key={r.id} className="py-5">
                    <div className="flex items-center gap-3">
                      <span className="grid h-9 w-9 place-items-center rounded-full bg-panel text-sm font-semibold">{r.name?.[0]?.toUpperCase() ?? 'U'}</span>
                      <div className="flex-1">
                        <p className="text-sm font-semibold">{r.name}</p>
                        <p className="text-xs text-dim">{formatDate(r.createdAt)}</p>
                      </div>
                      <div className="flex gap-0.5">{[1, 2, 3, 4, 5].map((s) => <Star key={s} className={`h-3.5 w-3.5 ${s <= r.rating ? 'fill-gold text-gold' : 'text-line'}`} />)}</div>
                    </div>
                    <p className="mt-3 text-sm text-white/80">{r.comment}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="space-y-8 text-sm">
          {m.director && (
            <div>
              <p className="text-dim">Director</p>
              <p className="mt-1 font-medium">{m.director}</p>
            </div>
          )}
          {(m.language || m.country) && (
            <div className="grid grid-cols-2 gap-4">
              {m.language && <div><p className="text-dim">Language</p><p className="mt-1 font-medium">{m.language}</p></div>}
              {m.country && <div><p className="text-dim">Country</p><p className="mt-1 font-medium">{m.country}</p></div>}
            </div>
          )}
          {m.narrator && (
            <div>
              <p className="flex items-center gap-1.5 text-dim"><Mic className="h-4 w-4" /> Narrated in Kinyarwanda by</p>
              <p className="mt-1 font-medium">{m.narrator}</p>
            </div>
          )}
          {m.cast.length > 0 && (
            <div>
              <p className="text-dim">Cast</p>
              <ul className="mt-2 space-y-2">
                {m.cast.map((c) => (
                  <li key={c} className="flex items-center gap-3"><span className="grid h-8 w-8 place-items-center rounded-full bg-panel text-xs font-semibold">{c.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase()}</span>{c}</li>
                ))}
              </ul>
            </div>
          )}
          {m.subtitles.length > 0 && (
            <div>
              <p className="flex items-center gap-1.5 text-dim"><Captions className="h-4 w-4" /> Subtitles</p>
              <div className="mt-2 flex flex-wrap gap-2">{m.subtitles.map((s) => <span key={s} className="rounded-md border border-line px-2 py-1 text-xs">{s}</span>)}</div>
            </div>
          )}
        </aside>
      </div>

      {similar.length > 0 && (
        <div className="mt-16">
          <MovieCarousel title="More Like This" movies={similar} onNav={onNav} onSeeAll={() => onNav?.({ to: 'browse', category: 'all', genre: m.genres[0] })} />
        </div>
      )}
      <Footer onNav={onNav} />
    </div>
  )
}

export const args = {
  movieId: 'iron-savanna',
  signedIn: true,
  isAdmin: false,
}

export const argTypes = {
  movieId: { control: 'text' },
  signedIn: { control: 'boolean' },
}

function formatDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}
