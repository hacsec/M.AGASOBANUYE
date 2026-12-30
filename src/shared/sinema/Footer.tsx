import React, { useState } from 'react'
import { Play, X } from 'lucide-react'
import type { Nav } from './data'

const INFO_CONTENT: Record<string, { title: string; body: string }> = {
  about: {
    title: 'About M.AGASOBANUYE',
    body: 'M.AGASOBANUYE is a streaming platform bringing international cinema, African stories, and Kinyarwanda-narrated Agasobanuye releases together in one place.',
  },
  help: {
    title: 'Help Centre',
    body: 'Having trouble signing in or playing a title? Check your internet connection, try refreshing the page, or use “Forgot password?” on the login screen to recover access to your account.',
  },
  terms: {
    title: 'Terms of Use',
    body: 'By using M.AGASOBANUYE, you agree to stream content solely for personal, non-commercial viewing and not to redistribute or tamper with hosted media.',
  },
  privacy: {
    title: 'Privacy Policy',
    body: 'We store only the information needed to run your account, including your profile details, watchlist, reviews, and watch progress. Passwords are stored securely hashed and never exposed.',
  },
}

export function Footer({ onNav }: { onNav?: Nav }) {
  const [infoKey, setInfoKey] = useState<string | null>(null)
  const cols = [
    { h: 'Browse', items: [['Movies', 'movie'], ['TV Series', 'series'], ['African Movies', 'african'], ['Agasobanuye', 'agasobanuye']] },
    { h: 'Account', items: [['My Profile', 'profile'], ['Watchlist', 'watchlist'], ['Watch History', 'history']] },
    { h: 'Company', items: [['About M.AGASOBANUYE', 'about'], ['Help Centre', 'help'], ['Terms of Use', 'terms'], ['Privacy', 'privacy']] },
  ]
  const click = (k: string) => {
    if (INFO_CONTENT[k]) {
      setInfoKey(k)
      return
    }
    if (k === 'profile') onNav?.({ to: 'profile', tab: 'account' })
    else if (k === 'watchlist' || k === 'history') onNav?.({ to: 'profile', tab: k })
    else onNav?.({ to: 'browse', category: k })
  }
  const activeInfo = infoKey ? INFO_CONTENT[infoKey] : null
  return (
    <footer className="mt-16 border-t border-white/5 bg-coal">
      <div className="mx-auto grid max-w-[1600px] gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr_1fr] lg:px-10">
        <div>
          <div className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-md bg-red"><Play className="h-4 w-4 fill-white" /></span>
            <span className="font-display text-[26px] leading-none tracking-wide">M.<span className="text-red">AGASOBANUYE</span></span>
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
      <div className="border-t border-white/5 px-4 py-5 text-center text-xs text-dim">© {new Date().getFullYear()} M.AGASOBANUYE. All rights reserved.</div>

      {activeInfo && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4" onClick={() => setInfoKey(null)}>
          <div role="dialog" aria-modal="true" aria-labelledby="footer-info-title" className="w-full max-w-md rounded-2xl border border-line bg-coal p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-4">
              <h2 id="footer-info-title" className="text-lg font-bold">{activeInfo.title}</h2>
              <button onClick={() => setInfoKey(null)} aria-label="Close" className="grid h-8 w-8 place-items-center rounded-full text-dim hover:bg-white/10 hover:text-white"><X className="h-4 w-4" /></button>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-muted">{activeInfo.body}</p>
          </div>
        </div>
      )}
    </footer>
  )
}
