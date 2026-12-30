import React, { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft, Captions, Lock, Maximize, Pause, Play, RotateCcw, RotateCw, SkipForward, Volume2, VolumeX, Loader2 } from 'lucide-react'
import type { Movie, Nav } from '../shared/sinema/data'
import { useCatalog, useCatalogStatus, catalog, isPublic } from '../shared/sinema/catalog'
import { getPublicMovie, getWatchHistory, saveWatchProgress } from '../shared/sinema/api'

type Props = Partial<typeof args> & {
  onNav?: Nav
  signedIn?: boolean
  isAdmin?: boolean
  hasActiveSubscription?: boolean
}

export default function Watch(props: Props) {
  const { movieId, state, onNav, signedIn = false, isAdmin = false, hasActiveSubscription = false } = { ...args, ...props }
  const movies = useCatalog()
  const catalogStatus = useCatalogStatus()
  const publicList = movies.filter(isPublic)
  const cached = catalog.byId(movieId)
  const [fetched, setFetched] = useState<Movie | null>(null)
  const [fetching, setFetching] = useState(false)
  const [fetchError, setFetchError] = useState<string | null>(null)
  const found = cached ?? fetched ?? undefined
  const m = found ?? EMPTY_MOVIE
  const playerShell = useRef<HTMLDivElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const lastSavedAt = useRef<number>(0)
  const [videoDur, setVideoDur] = useState<number | null>(null)
  const total = videoDur ?? parseDuration(m.duration)
  const [playing, setPlaying] = useState(false)
  const [buffering, setBuffering] = useState(state === 'buffering')
  const [playbackError, setPlaybackError] = useState<string | null>(state === 'error' ? 'This video couldn’t be loaded.' : null)
  const [time, setTime] = useState(0)
  const [muted, setMuted] = useState(false)
  const [volume, setVolume] = useState(0.8)
  const [subs, setSubs] = useState('Off')
  const [menu, setMenu] = useState<'subs' | null>(null)
  const [resumedFrom, setResumedFrom] = useState<number>(0)
  const next = publicList.find((x) => x.id !== m.id && x.type === m.type) ?? publicList.find((x) => x.id !== m.id)

  const requiresSubscription = m.accessType === 'subscription' || m.accessType === 'rent'
  const hasAccess = isAdmin || !requiresSubscription || (signedIn && hasActiveSubscription)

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
    if (!found || !signedIn || !hasAccess) return
    let active = true
    getWatchHistory()
      .then((items) => {
        if (!active) return
        const existing = items.find((item) => item.id === found.id)
        if (existing && !existing.completed && existing.progressSeconds > 5) {
          setResumedFrom(existing.progressSeconds)
        }
      })
      .catch(() => {
        // Non-fatal
      })
    return () => { active = false }
  }, [found?.id, signedIn, hasAccess])

  useEffect(() => {
    const v = video.current
    if (!v || !hasAccess) return
    if (playing) v.play().catch(() => setPlaying(false))
    else v.pause()
  }, [playing, hasAccess, m.videoUrl])

  useEffect(() => {
    if (video.current) {
      video.current.volume = volume
      video.current.muted = muted
    }
  }, [volume, muted])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return
      if (!hasAccess || !m.videoUrl) return
      if (event.code === 'Space') {
        event.preventDefault()
        setPlaying((p) => !p)
      } else if (event.code === 'ArrowLeft') {
        seek(time - 10)
      } else if (event.code === 'ArrowRight') {
        seek(time + 10)
      } else if (event.key.toLowerCase() === 'm') {
        setMuted((x) => !x)
      } else if (event.key.toLowerCase() === 'f') {
        toggleFullscreen()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [hasAccess, m.videoUrl, time, total])

  const seek = (t: number) => {
    const v = Math.max(0, Math.min(total || 0, t))
    if (video.current) video.current.currentTime = v
    setTime(v)
  }

  const toggleFullscreen = () => {
    const el = playerShell.current
    if (!el) return
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {})
    } else {
      void el.requestFullscreen?.().catch(() => {})
    }
  }

  const persistProgress = (seconds: number, completed = false, force = false) => {
    if (!signedIn || !found || !isPublic(found) || !hasAccess) return
    const now = Date.now()
    if (!force && now - lastSavedAt.current < 15_000) return
    lastSavedAt.current = now
    void saveWatchProgress(found.id, seconds, completed).catch(() => {})
  }

  if (!found) {
    return (
      <div className="grid min-h-full place-items-center bg-black px-4 text-center text-white">
        <div>
          <p className="text-xl font-semibold">{(catalogStatus.loading || fetching) ? 'Loading movie…' : (catalogStatus.error || fetchError) ? 'Movie is unavailable right now.' : 'Movie not found.'}</p>
          {(catalogStatus.error || fetchError) && <p role="alert" className="mt-2 text-sm text-muted">{catalogStatus.error || fetchError}</p>}
          <button onClick={() => onNav?.({ to: 'home' })} className="mt-5 rounded-full bg-red px-6 py-2.5 text-sm font-semibold">Back to home</button>
        </div>
      </div>
    )
  }

  if (!hasAccess) {
    return (
      <div className="grid min-h-full place-items-center bg-black px-4 text-center text-white">
        <div className="max-w-md rounded-2xl border border-line bg-coal p-8">
          <Lock className="mx-auto h-10 w-10 text-gold" />
          <h1 className="mt-4 text-2xl font-bold">{m.accessType === 'rent' ? 'Rental required' : 'Subscription required'}</h1>
          <p className="mt-2 text-sm text-muted">
            “{m.title}” requires {signedIn ? 'an active plan' : 'signing in with an active plan'} to stream.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {signedIn ? (
              <button onClick={() => onNav?.({ to: 'profile', tab: 'account' })} className="rounded-full bg-red px-6 py-2.5 text-sm font-semibold hover:bg-red-deep">View account & plans</button>
            ) : (
              <button onClick={() => onNav?.({ to: 'auth', mode: 'login' })} className="rounded-full bg-red px-6 py-2.5 text-sm font-semibold hover:bg-red-deep">Sign in</button>
            )}
            <button onClick={() => onNav?.({ to: 'details', id: m.id })} className="rounded-full border border-line px-6 py-2.5 text-sm font-semibold hover:border-white/40">Back to details</button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-full flex-col bg-black text-white">
      <div ref={playerShell} className="relative aspect-video min-h-[340px] w-full overflow-hidden bg-black lg:aspect-auto lg:h-[720px]">
        {m.videoUrl ? (
          <video
            ref={video}
            src={m.videoUrl}
            poster={m.backdrop}
            playsInline
            preload="metadata"
            onClick={() => setPlaying((p) => !p)}
            onPlay={() => setPlaying(true)}
            onPause={() => { setPlaying(false); persistProgress(video.current?.currentTime ?? time, false, true) }}
            onWaiting={() => setBuffering(true)}
            onCanPlay={() => setBuffering(false)}
            onError={() => { setBuffering(false); setPlaying(false); setPlaybackError('This video couldn’t be loaded. Please check your connection and retry.') }}
            onLoadedMetadata={(e) => {
              const duration = Math.floor(e.currentTarget.duration) || null
              setVideoDur(duration)
              if (resumedFrom > 5 && duration && resumedFrom < duration - 10) {
                e.currentTarget.currentTime = resumedFrom
                setTime(resumedFrom)
              }
              if (state === 'playing') {
                e.currentTarget.play().catch(() => setPlaying(false))
              }
            }}
            onTimeUpdate={(e) => {
              const current = Math.floor(e.currentTarget.currentTime)
              setTime(current)
              persistProgress(current, false, false)
            }}
            onEnded={() => { setPlaying(false); persistProgress(videoDur ?? time, true, true) }}
            className="h-full w-full bg-black object-contain"
          />
        ) : (
          <div className="grid h-full w-full place-items-center bg-black/90 p-6 text-center">
            <div>
              <p className="text-xl font-semibold">Video unavailable</p>
              <p className="mt-2 text-sm text-muted">No playable video stream is attached to this title yet.</p>
            </div>
          </div>
        )}

        {buffering && !playbackError && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center bg-black/40">
            <Loader2 className="h-14 w-14 animate-spin text-red" />
          </div>
        )}
        {playbackError && (
          <div className="absolute inset-0 grid place-items-center bg-black/80 p-6 text-center">
            <div>
              <p className="text-xl font-semibold">This video couldn’t be loaded</p>
              <p className="mt-2 text-sm text-muted">{playbackError}</p>
              <button onClick={() => { setPlaybackError(null); video.current?.load(); setPlaying(true) }} className="mt-5 rounded-full bg-red px-6 py-2.5 text-sm font-semibold">Try again</button>
            </div>
          </div>
        )}

        {/* top bar */}
        <div className="absolute inset-x-0 top-0 flex items-center gap-4 bg-gradient-to-b from-black/80 to-transparent p-4 sm:p-6">
          <button onClick={() => onNav?.({ to: 'details', id: m.id })} className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/10" aria-label="Back">
            <ArrowLeft className="h-6 w-6" />
          </button>
          <div className="min-w-0">
            <p className="truncate text-lg font-semibold">{m.title}</p>
            <p className="text-xs text-muted">{m.year} · {m.genres.join(', ')}{m.narrator ? ` · Narrated by ${m.narrator}` : ''}</p>
          </div>
        </div>

        {m.videoUrl && !playbackError && !buffering && !playing && (
          <button onClick={() => setPlaying(true)} className="absolute left-1/2 top-1/2 grid h-20 w-20 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-red/90 hover:bg-red" aria-label="Play">
            <Play className="ml-1 h-9 w-9 fill-white" />
          </button>
        )}

        {/* controls */}
        {m.videoUrl && (
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent px-4 pb-4 pt-12 sm:px-6">
            <div className="flex items-center gap-3 text-xs text-muted">
              <span className="w-14 tabular-nums">{fmt(time)}</span>
              <input type="range" min={0} max={Math.max(1, total)} value={Math.min(time, Math.max(1, total))} onChange={(e) => seek(Number(e.target.value))} className="h-1 flex-1 cursor-pointer accent-[#e50914]" aria-label="Seek" />
              <span className="w-14 text-right tabular-nums">-{fmt(Math.max(0, total - time))}</span>
            </div>
            <div className="mt-3 flex items-center gap-1 sm:gap-2">
              <button onClick={() => setPlaying((p) => !p)} className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/10" aria-label={playing ? 'Pause' : 'Play'}>
                {playing ? <Pause className="h-6 w-6 fill-white" /> : <Play className="h-6 w-6 fill-white" />}
              </button>
              <button onClick={() => seek(time - 10)} className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/10" aria-label="Back 10 seconds"><RotateCcw className="h-5 w-5" /></button>
              <button onClick={() => seek(time + 10)} className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/10" aria-label="Forward 10 seconds"><RotateCw className="h-5 w-5" /></button>
              <button onClick={() => setMuted((x) => !x)} className="ml-1 grid h-10 w-10 place-items-center rounded-full hover:bg-white/10" aria-label="Mute">
                {muted || volume === 0 ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
              </button>
              <input type="range" min={0} max={1} step={0.05} value={muted ? 0 : volume} onChange={(e) => { setVolume(Number(e.target.value)); setMuted(false) }} className="hidden w-24 accent-white sm:block" aria-label="Volume" />

              <div className="relative ml-auto flex items-center gap-1 sm:gap-2">
                {next && (
                  <button onClick={() => onNav?.({ to: 'watch', id: next.id })} className="hidden items-center gap-1.5 rounded-full px-3 py-2 text-sm hover:bg-white/10 md:flex">
                    <SkipForward className="h-5 w-5" /> Next: {next.title}
                  </button>
                )}
                {m.subtitles.length > 0 && (
                  <button onClick={() => setMenu(menu === 'subs' ? null : 'subs')} className={`grid h-10 w-10 place-items-center rounded-full hover:bg-white/10 ${subs !== 'Off' ? 'text-red' : ''}`} aria-label="Audio & Subtitles"><Captions className="h-5 w-5" /></button>
                )}
                <button onClick={toggleFullscreen} className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/10" aria-label="Fullscreen"><Maximize className="h-5 w-5" /></button>

                <AnimatePresence>
                  {menu === 'subs' && (
                    <motion.div
                      initial={{ opacity: 0, y: 6, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.98 }}
                      transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
                      className="absolute bottom-12 right-0 w-52 rounded-xl border border-line bg-coal/95 p-2 backdrop-blur"
                    >
                      <p className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-dim">Language / Subtitles</p>
                      {['Off', ...m.subtitles].map((o) => (
                        <button key={o} onClick={() => { setSubs(o); setMenu(null) }} className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm hover:bg-white/10 ${subs === o ? 'text-white' : 'text-muted'}`}>
                          {o} {subs === o && <span className="h-2 w-2 rounded-full bg-red" />}
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        )}
      </div>

      {publicList.filter((x) => x.id !== m.id).length > 0 && (
        <div className="mx-auto w-full max-w-[1400px] px-4 py-8 sm:px-6 lg:px-10">
          <h2 className="text-lg font-semibold">Up next</h2>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {publicList.filter((x) => x.id !== m.id).slice(0, 5).map((x) => (
              <button key={x.id} onClick={() => onNav?.({ to: 'watch', id: x.id })} className="group text-left">
                <div className="aspect-video overflow-hidden rounded-lg bg-panel"><img src={x.backdrop || x.poster} alt="" className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-105" /></div>
                <p className="mt-2 truncate text-sm font-medium">{x.title}</p>
                <p className="text-xs text-dim">{x.duration}</p>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export const args = {
  movieId: 'iron-savanna',
  state: 'paused',
}

export const argTypes = {
  movieId: { control: 'text' },
  state: { control: 'radio', options: ['paused', 'playing', 'buffering', 'error'] },
}

function parseDuration(d: string) {
  const h = Number(d.match(/(\d+)h/)?.[1] ?? 0)
  const mm = Number(d.match(/(\d+)m/)?.[1] ?? 0)
  return h * 3600 + mm * 60
}
function fmt(s: number) {
  const totalSec = Math.max(0, Math.floor(s))
  const h = Math.floor(totalSec / 3600)
  const m = Math.floor((totalSec % 3600) / 60)
  const sec = totalSec % 60
  return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
}

const EMPTY_MOVIE: Movie = {
  id: '',
  title: '',
  year: 0,
  rating: 0,
  duration: '0m',
  genres: [],
  type: 'movie',
  poster: '',
  backdrop: '',
  description: '',
  cast: [],
  director: '',
  views: 0,
  subtitles: [],
  published: false,
}
