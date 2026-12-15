import React, { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft, Captions, Maximize, Pause, Play, RotateCcw, RotateCw, Settings, SkipForward, Volume2, VolumeX, Loader2 } from 'lucide-react'
import type { Movie, Nav } from '../shared/sinema/data'
import { useCatalog, useCatalogStatus, catalog, isPublic } from '../shared/sinema/catalog'

type Props = Partial<typeof args> & { onNav?: Nav }

export default function Watch(props: Props) {
  const { movieId, state, onNav } = { ...args, ...props }
  const movies = useCatalog()
  const catalogStatus = useCatalogStatus()
  const MOVIES = movies.filter(isPublic)
  const found = catalog.byId(movieId)
  const m = found ?? EMPTY_MOVIE
  const video = useRef<HTMLVideoElement>(null)
  const [videoDur, setVideoDur] = useState<number | null>(null)
  const total = videoDur ?? parseDuration(m.duration)
  const [playing, setPlaying] = useState(state === 'playing')
  const [time, setTime] = useState(m.videoUrl ? 0 : Math.round(total * 0.34))
  const seek = (t: number) => {
    const v = Math.max(0, Math.min(total, t))
    if (video.current) video.current.currentTime = v
    setTime(v)
  }
  const [muted, setMuted] = useState(false)
  const [volume, setVolume] = useState(0.8)
  const [subs, setSubs] = useState(m.subtitles[0] ?? 'Off')
  const [menu, setMenu] = useState<'subs' | 'quality' | null>(null)
  const [quality, setQuality] = useState('1080p')
  const next = MOVIES.find((x) => x.id !== m.id && x.type === m.type) ?? MOVIES.find((x) => x.id !== m.id) ?? m

  useEffect(() => setPlaying(state === 'playing'), [state])
  useEffect(() => {
    const v = video.current
    if (v) {
      if (playing) v.play().catch(() => setPlaying(false))
      else v.pause()
      return
    }
    if (!playing) return
    const t = setInterval(() => setTime((s) => Math.min(total, s + 1)), 1000)
    return () => clearInterval(t)
  }, [playing, total, m.videoUrl])
  useEffect(() => {
    if (video.current) {
      video.current.volume = volume
      video.current.muted = muted
    }
  }, [volume, muted])

  if (!found) {
    return (
      <div className="grid min-h-full place-items-center bg-black px-4 text-center text-white">
        <div>
          <p className="text-xl font-semibold">{catalogStatus.loading ? 'Loading movie…' : catalogStatus.error ? 'Movies are unavailable right now.' : 'Movie not found.'}</p>
          {catalogStatus.error && <p role="alert" className="mt-2 text-sm text-muted">{catalogStatus.error}</p>}
          <button onClick={() => onNav?.({ to: 'home' })} className="mt-5 rounded-full bg-red px-6 py-2.5 text-sm font-semibold">Back to home</button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-full flex-col bg-black text-white">
      <div className="relative aspect-video min-h-[340px] w-full overflow-hidden bg-black lg:aspect-auto lg:h-[720px]">
        {m.videoUrl ? (
          <video
            ref={video}
            src={m.videoUrl}
            poster={m.backdrop}
            playsInline
            onClick={() => setPlaying((p) => !p)}
            onLoadedMetadata={(e) => setVideoDur(Math.floor(e.currentTarget.duration) || null)}
            onTimeUpdate={(e) => setTime(Math.floor(e.currentTarget.currentTime))}
            onEnded={() => setPlaying(false)}
            className="h-full w-full bg-black object-contain"
          />
        ) : (
          <img src={m.backdrop} alt="" className={`h-full w-full object-cover transition-[filter] duration-200 ${playing ? '' : 'brightness-50'}`} />
        )}

        {state === 'buffering' && (
          <div className="absolute inset-0 grid place-items-center bg-black/40">
            <Loader2 className="h-14 w-14 animate-spin text-red" />
          </div>
        )}
        {state === 'error' && (
          <div className="absolute inset-0 grid place-items-center bg-black/80 p-6 text-center">
            <div>
              <p className="text-xl font-semibold">This video couldn’t be loaded</p>
              <p className="mt-2 text-sm text-muted">Check your connection and try again. Error code: STREAM_503</p>
              <button onClick={() => setPlaying(true)} className="mt-5 rounded-full bg-red px-6 py-2.5 text-sm font-semibold">Try again</button>
            </div>
          </div>
        )}

        {subs !== 'Off' && state !== 'error' && !m.videoUrl && (
          <p className="absolute inset-x-0 bottom-28 mx-auto w-fit max-w-[80%] rounded bg-black/70 px-3 py-1 text-center text-sm sm:text-xl">
            {subs === 'Kinyarwanda' ? 'Ntabwo tuzasubira inyuma. Uyu munsi, turarwana.' : subs === 'French' ? 'Nous ne reculerons pas. Aujourd’hui, nous combattons.' : 'We will not turn back. Today, we fight.'}
          </p>
        )}

        {/* top bar */}
        <div className="absolute inset-x-0 top-0 flex items-center gap-4 bg-gradient-to-b from-black/80 to-transparent p-4 sm:p-6">
          <button onClick={() => onNav?.({ to: 'details', id: m.id })} className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/10" aria-label="Back">
            <ArrowLeft className="h-6 w-6" />
          </button>
          <div className="min-w-0">
            <p className="truncate text-lg font-semibold">{m.title}</p>
            <p className="text-xs text-muted">{m.type === 'series' ? 'Season 1 · Episode 1' : `${m.year} · ${m.genres.join(', ')}`}{m.narrator ? ` · Narrated by ${m.narrator}` : ''}</p>
          </div>
        </div>

        {state !== 'error' && state !== 'buffering' && !playing && (
          <button onClick={() => setPlaying(true)} className="absolute left-1/2 top-1/2 grid h-20 w-20 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-red/90 hover:bg-red" aria-label="Play">
            <Play className="ml-1 h-9 w-9 fill-white" />
          </button>
        )}

        {/* controls */}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent px-4 pb-4 pt-12 sm:px-6">
          <div className="flex items-center gap-3 text-xs text-muted">
            <span className="w-14 tabular-nums">{fmt(time)}</span>
            <input type="range" min={0} max={total} value={time} onChange={(e) => seek(Number(e.target.value))} className="h-1 flex-1 cursor-pointer accent-[#e50914]" aria-label="Seek" />
            <span className="w-14 text-right tabular-nums">-{fmt(total - time)}</span>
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
              <button onClick={() => onNav?.({ to: 'watch', id: next.id })} className="hidden items-center gap-1.5 rounded-full px-3 py-2 text-sm hover:bg-white/10 md:flex">
                <SkipForward className="h-5 w-5" /> Next: {next.title}
              </button>
              <button onClick={() => setMenu(menu === 'subs' ? null : 'subs')} className={`grid h-10 w-10 place-items-center rounded-full hover:bg-white/10 ${subs !== 'Off' ? 'text-red' : ''}`} aria-label="Subtitles"><Captions className="h-5 w-5" /></button>
              <button onClick={() => setMenu(menu === 'quality' ? null : 'quality')} className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/10" aria-label="Quality"><Settings className="h-5 w-5" /></button>
              <button className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/10" aria-label="Fullscreen"><Maximize className="h-5 w-5" /></button>

              <AnimatePresence>
                {menu && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.98 }}
                    transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
                    className="absolute bottom-12 right-0 w-52 rounded-xl border border-line bg-coal/95 p-2 backdrop-blur"
                  >
                    <p className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-dim">{menu === 'subs' ? 'Subtitles' : 'Quality'}</p>
                    {(menu === 'subs' ? ['Off', ...m.subtitles] : ['Auto', '1080p', '720p', '480p']).map((o) => {
                      const on = menu === 'subs' ? subs === o : quality === o
                      return (
                        <button key={o} onClick={() => { menu === 'subs' ? setSubs(o) : setQuality(o); setMenu(null) }} className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm hover:bg-white/10 ${on ? 'text-white' : 'text-muted'}`}>
                          {o} {on && <span className="h-2 w-2 rounded-full bg-red" />}
                        </button>
                      )
                    })}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto w-full max-w-[1400px] px-4 py-8 sm:px-6 lg:px-10">
        <h2 className="text-lg font-semibold">Up next</h2>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {MOVIES.filter((x) => x.id !== m.id).slice(0, 5).map((x) => (
            <button key={x.id} onClick={() => onNav?.({ to: 'watch', id: x.id })} className="group text-left">
              <div className="aspect-video overflow-hidden rounded-lg"><img src={x.backdrop} alt="" className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-105" /></div>
              <p className="mt-2 truncate text-sm font-medium">{x.title}</p>
              <p className="text-xs text-dim">{x.duration}</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

export const args = {
  movieId: 'iron-savanna',
  state: 'paused',
}

export const argTypes = {
  movieId: { control: 'select', options: ['iron-savanna', 'neon-district', 'queen', 'lake-kivu'] },
  state: { control: 'radio', options: ['paused', 'playing', 'buffering', 'error'] },
}

function parseDuration(d: string) {
  const h = Number(d.match(/(\d+)h/)?.[1] ?? 0)
  const mm = Number(d.match(/(\d+)m/)?.[1] ?? 0)
  return h * 3600 + mm * 60
}
function fmt(s: number) {
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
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
