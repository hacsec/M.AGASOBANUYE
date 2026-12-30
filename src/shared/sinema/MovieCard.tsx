import React from 'react'
import { Play, Star, Info } from 'lucide-react'
import type { Movie, Nav } from './data'

type Props = { movie: Movie; onNav?: Nav; className?: string }

export function MovieCard({ movie, onNav, className = '' }: Props) {
  return (
    <div className={`group relative ${className}`}>
      <button
        onClick={() => onNav?.({ to: 'details', id: movie.id })}
        className="relative block aspect-[2/3] w-full overflow-hidden rounded-xl bg-panel text-left ring-1 ring-white/5 transition-[transform,box-shadow] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] hover:-translate-y-1 hover:ring-white/25 hover:shadow-2xl hover:shadow-black"
        aria-label={`View ${movie.title}`}
      >
        <img src={movie.poster} alt="" className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-105" loading="lazy" />
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/10 to-transparent" />
        {movie.type === 'agasobanuye' && (
          <span className="absolute left-2 top-2 rounded bg-red px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide">Agasobanuye</span>
        )}
        {movie.type === 'series' && (
          <span className="absolute left-2 top-2 rounded bg-white/90 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-black">Series</span>
        )}
        <div className="absolute inset-x-0 bottom-0 p-3">
          <p className="truncate text-sm font-semibold sm:text-base">{movie.title}</p>
          <div className="mt-1 flex items-center justify-between text-xs text-muted">
            <span className="flex items-center gap-1 font-semibold text-white">
              <Star className="h-3.5 w-3.5 fill-gold text-gold" /> {movie.rating > 0 ? movie.rating.toFixed(1) : 'New'}
            </span>
            <span>{movie.year}</span>
          </div>
        </div>
      </button>
      <div className="pointer-events-none absolute inset-x-0 top-[38%] flex justify-center gap-2 opacity-0 transition-opacity duration-150 group-hover:pointer-events-auto group-hover:opacity-100">
        <button
          onClick={() => onNav?.({ to: 'watch', id: movie.id })}
          className="grid h-11 w-11 place-items-center rounded-full bg-red shadow-lg hover:bg-red-deep"
          aria-label={`Play ${movie.title}`}
        >
          <Play className="ml-0.5 h-5 w-5 fill-white" />
        </button>
        <button
          onClick={() => onNav?.({ to: 'details', id: movie.id })}
          className="grid h-11 w-11 place-items-center rounded-full border border-white/40 bg-black/60 hover:border-white"
          aria-label={`Details for ${movie.title}`}
        >
          <Info className="h-5 w-5" />
        </button>
      </div>
    </div>
  )
}
