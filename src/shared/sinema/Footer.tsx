import React from 'react'
import { Play } from 'lucide-react'
import type { Nav } from './data'

export function Footer({ onNav }: { onNav?: Nav }) {
  const cols = [
    { h: 'Browse', items: [['Movies', 'movie'], ['TV Series', 'series'], ['African Movies', 'african'], ['Agasobanuye', 'agasobanuye']] },
    { h: 'Account', items: [['My Profile', 'profile'], ['Watchlist', 'watchlist'], ['Watch History', 'history']] },
    { h: 'Company', items: [['About SINEMA', ''], ['Help Centre', ''], ['Terms of Use', ''], ['Privacy', '']] },
  ]
  const click = (k: string) => {
    if (!k) return
    if (k === 'profile') onNav?.({ to: 'profile', tab: 'account' })
    else if (k === 'watchlist' || k === 'history') onNav?.({ to: 'profile', tab: k })
    else onNav?.({ to: 'browse', category: k })
  }
  return (
    <footer className="mt-16 border-t border-white/5 bg-coal">
      <div className="mx-auto grid max-w-[1600px] gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr_1fr] lg:px-10">
        <div>
          <div className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-md bg-red"><Play className="h-4 w-4 fill-white" /></span>
            <span className="font-display text-[28px] leading-none tracking-wide">SIN<span className="text-red">EMA</span></span>
          </div>
          <p className="mt-4 max-w-xs text-sm text-dim">Global blockbusters, African stories and Agasobanuye favourites — streaming in one place.</p>
        </div>
        {cols.map((c) => (
          <div key={c.h}>
            <p className="text-sm font-semibold">{c.h}</p>
            <ul className="mt-3 space-y-2">
              {c.items.map(([label, k]) => (
                <li key={label}><button onClick={() => click(k)} className="text-sm text-dim hover:text-white">{label}</button></li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-white/5 px-4 py-5 text-center text-xs text-dim">© 2025 SINEMA. All titles shown are fictional sample content.</div>
    </footer>
  )
}
