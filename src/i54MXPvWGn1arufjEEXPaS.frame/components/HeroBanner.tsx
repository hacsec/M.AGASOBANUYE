import React, { useEffect, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Calendar, Check, ChevronLeft, ChevronRight, Clock, Flame, Play, Plus, Star } from 'lucide-react'
import type { Nav } from '../../shared/sinema/data'
import { useCatalog, featured } from '../../shared/sinema/catalog'

type Props = { loading?: boolean; error?: string | null; onRetry?: () => void; onNav?: Nav; watchlist?: string[]; onToggleWatchlist?: (id: string) => void }

export function HeroBanner({ loading, error, onRetry, onNav, watchlist = [], onToggleWatchlist }: Props) {
  const [i, setI] = useState(0)
  const reduce = useReducedMotion()
  const items = featured(useCatalog())
  const m = items.length ? items[i % items.length] : undefined
  const saved = m ? watchlist.includes(m.id) : false

  useEffect(() => {
    if (items.length < 2) return
    const t = setTimeout(() => setI((n) => (n + 1) % items.length), 7000)
    return () => clearTimeout(t)
  }, [i, items.length])

  if (loading) return <div className="h-[560px] w-full animate-pulse bg-coal sm:h-[600px]" />
  if (!m) {
    return (
      <section className="grid min-h-[420px] place-items-center px-4 text-center">
        <div>
          <p className="text-xl font-semibold">{error ? 'Movies are unavailable right now.' : 'No movies are published yet.'}</p>
          {error && <p role="alert" className="mt-2 text-sm text-dim">{error}</p>}
          {error && <button onClick={onRetry} className="mt-5 rounded-full bg-red px-6 py-2.5 text-sm font-semibold">Try again</button>}
        </div>
      </section>
    )
  }

  const go = (d: number) => setI((n) => (n + d + items.length) % items.length)

  return (
    <section className="relative h-[600px] w-full overflow-hidden sm:h-[620px] lg:h-[640px]">
      <AnimatePresence initial={false}>
        <motion.img
          key={m.id}
          src={m.backdrop}
          alt=""
          initial={{ opacity: 0, scale: reduce ? 1 : 1.03 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }}
          className="absolute inset-0 h-full w-full object-cover object-[70%_center]"
        />
      </AnimatePresence>
      <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/70 to-transparent" />
      <div className="absolute inset-0 bg-gradient-to-t from-ink via-transparent to-transparent" />

      <div className="relative mx-auto flex h-full max-w-[1600px] flex-col justify-end px-4 pb-20 sm:px-6 sm:pb-24 lg:justify-center lg:px-20 lg:pb-10">
        <AnimatePresence mode="wait">
          <motion.div
            key={m.id}
            initial={{ opacity: 0, y: reduce ? 0 : 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
            className="max-w-xl"
          >
            {(m.publishedAt ?? 0) > Date.now() - 86_400_000 ? (
              <span className="mb-4 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-black">
                Just added
              </span>
            ) : i === 0 && (
              <span className="mb-4 inline-flex items-center gap-1.5 rounded-full bg-red px-3 py-1 text-xs font-semibold">
                <Flame className="h-3.5 w-3.5" /> #1 Trending in Rwanda
              </span>
            )}
            <h1 className="font-display text-6xl leading-[0.9] tracking-wide sm:text-7xl lg:text-8xl">{m.title}</h1>
            <p className="mt-4 text-base text-white/85 sm:text-lg">{m.description}</p>
            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-white/90">
              <span className="flex items-center gap-1.5 font-semibold"><Star className="h-4 w-4 fill-gold text-gold" /> {m.rating > 0 ? `${m.rating.toFixed(1)}/5` : 'New'}</span>
              <span className="flex items-center gap-1.5"><Calendar className="h-4 w-4 text-muted" /> {m.year}</span>
              <span className="flex items-center gap-1.5"><Clock className="h-4 w-4 text-muted" /> {m.duration}</span>
              {m.genres.map((g) => (
                <span key={g} className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-medium">{g}</span>
              ))}
            </div>
            <div className="mt-7 flex flex-wrap gap-3">
              <button onClick={() => onNav?.({ to: 'watch', id: m.id })} className="flex items-center gap-2 rounded-full bg-red px-7 py-3 font-semibold transition-colors duration-150 hover:bg-red-deep active:scale-[0.98]">
                <Play className="h-5 w-5 fill-white" /> Watch Now
              </button>
              <button onClick={() => onToggleWatchlist?.(m.id)} className="flex items-center gap-2 rounded-full border border-white/50 bg-black/30 px-6 py-3 font-semibold transition-colors duration-150 hover:border-white active:scale-[0.98]">
                {saved ? <Check className="h-5 w-5" /> : <Plus className="h-5 w-5" />} {saved ? 'In Watchlist' : 'Add to Watchlist'}
              </button>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      <button onClick={() => go(-1)} className="absolute left-3 top-1/2 hidden h-12 w-12 -translate-y-1/2 place-items-center rounded-full bg-black/50 hover:bg-black/80 md:grid" aria-label="Previous">
        <ChevronLeft className="h-6 w-6" />
      </button>
      <button onClick={() => go(1)} className="absolute right-3 top-1/2 hidden h-12 w-12 -translate-y-1/2 place-items-center rounded-full bg-black/50 hover:bg-black/80 md:grid" aria-label="Next">
        <ChevronRight className="h-6 w-6" />
      </button>

      <div className="absolute bottom-8 left-1/2 flex -translate-x-1/2 gap-2">
        {items.map((it, n) => (
          <button
            key={it.id}
            onClick={() => setI(n)}
            aria-label={`Show ${it.title}`}
            className={`h-2 rounded-full transition-[width,background-color] duration-200 ${n === i % items.length ? 'w-7 bg-red' : 'w-2 bg-white/40 hover:bg-white/70'}`}
          />
        ))}
      </div>
    </section>
  )
}
