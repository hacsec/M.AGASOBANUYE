import React, { useRef } from 'react'
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react'
import { MovieCard } from './MovieCard'
import type { Movie, Nav } from './data'

type Props = { title: string; movies: Movie[]; onNav?: Nav; onSeeAll?: () => void }

export function MovieCarousel({ title, movies, onNav, onSeeAll }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const scroll = (dir: number) => {
    const el = ref.current
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: 'smooth' })
  }
  return (
    <section className="group/row relative">
      <div className="mb-3 flex items-end justify-between px-4 sm:px-6 lg:px-10">
        <h2 className="flex items-center gap-3 text-lg font-bold sm:text-2xl">
          <span className="h-6 w-1 rounded-full bg-red" />
          {title}
        </h2>
        <button onClick={onSeeAll} className="flex items-center gap-1 whitespace-nowrap text-sm font-semibold text-red hover:text-white">
          See All <ArrowRight className="h-4 w-4" />
        </button>
      </div>
      <div className="relative">
        <div ref={ref} className="no-scrollbar flex snap-x gap-3 overflow-x-auto scroll-smooth px-4 pb-2 sm:gap-4 sm:px-6 lg:px-10">
          {movies.map((m) => (
            <MovieCard key={m.id} movie={m} onNav={onNav} className="w-[38%] shrink-0 snap-start sm:w-[24%] md:w-[19%] lg:w-[15%] xl:w-[12.5%]" />
          ))}
        </div>
        <button onClick={() => scroll(-1)} className="absolute left-1 top-1/2 hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-black/70 opacity-0 transition-opacity duration-150 hover:bg-black group-hover/row:opacity-100 md:grid" aria-label="Scroll left">
          <ChevronLeft className="h-5 w-5" />
        </button>
        <button onClick={() => scroll(1)} className="absolute right-1 top-1/2 hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-black/70 opacity-0 transition-opacity duration-150 hover:bg-black group-hover/row:opacity-100 md:grid" aria-label="Scroll right">
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>
    </section>
  )
}
