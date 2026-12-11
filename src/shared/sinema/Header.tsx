import React, { useState } from 'react'
import { Bell, Menu, Search, UserPlus, X, Play, LayoutDashboard } from 'lucide-react'
import { AnimatePresence, motion } from 'framer-motion'
import type { Nav } from './data'

type Props = {
  active?: string
  signedIn?: boolean
  isAdmin?: boolean
  onNav?: Nav
  initialQuery?: string
  solid?: boolean
}

const LINKS = [
  { key: 'home', label: 'Home' },
  { key: 'movie', label: 'Movies' },
  { key: 'series', label: 'Series' },
  { key: 'african', label: 'African Movies' },
  { key: 'agasobanuye', label: 'Agasobanuye' },
]

const NOTES = [
  { t: 'Queen of the Hills — new episode', s: 'Episode 4 is now streaming', time: '2h' },
  { t: 'Shadow Protocol (Agasobanuye)', s: 'Narrated by Didier Muhire, just added', time: '1d' },
  { t: 'Continue watching Neon District', s: '47 minutes left', time: '2d' },
]

export function Header({ active = 'home', signedIn = false, isAdmin = false, onNav, initialQuery = '', solid = false }: Props) {
  const [q, setQ] = useState(initialQuery)
  const [open, setOpen] = useState(false)
  const [bell, setBell] = useState(false)

  const go = (key: string) => {
    setOpen(false)
    if (key === 'home') onNav?.({ to: 'home' })
    else onNav?.({ to: 'browse', category: key })
  }
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    setOpen(false)
    onNav?.({ to: 'browse', query: q.trim() })
  }

  return (
    <header className={`sticky top-0 z-40 border-b border-white/5 ${solid ? 'bg-ink' : 'bg-ink/85 backdrop-blur-md'}`}>
      <div className="mx-auto flex h-16 max-w-[1600px] items-center gap-4 px-4 sm:px-6 lg:gap-6 lg:px-10">
        <button onClick={() => go('home')} className="flex shrink-0 items-center gap-2" aria-label="SINEMA home">
          <span className="grid h-8 w-8 place-items-center rounded-md bg-red">
            <Play className="h-4 w-4 fill-white text-white" />
          </span>
          <span className="font-display text-[28px] leading-none tracking-wide">
            M.<span className="text-red">AGASOBANUYE</span>
          </span>
        </button>

        <nav className="hidden items-center gap-1 lg:flex">
          {LINKS.map((l) => (
            <button
              key={l.key}
              onClick={() => go(l.key)}
              className={`whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium transition-colors duration-150 ${
                active === l.key ? 'bg-red text-white' : 'text-muted hover:text-white'
              }`}
            >
              {l.label}
            </button>
          ))}
        </nav>

        <form onSubmit={submit} className="ml-auto hidden min-w-0 flex-1 md:block md:max-w-xs xl:max-w-sm">
          <label className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 focus-within:border-white/30">
            <Search className="h-4 w-4 shrink-0 text-dim" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search movies, series, narrators…"
              className="min-w-0 flex-1 bg-transparent text-sm text-white placeholder:text-dim focus:outline-none"
            />
          </label>
        </form>

        <div className="ml-auto flex items-center gap-2 md:ml-0">
          <div className="relative">
            <button onClick={() => setBell((b) => !b)} className="relative grid h-9 w-9 place-items-center rounded-full text-white hover:bg-white/10" aria-label="Notifications">
              <Bell className="h-5 w-5" />
              <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-red px-1 text-[10px] font-bold">3</span>
            </button>
            <AnimatePresence>
              {bell && (
                <motion.div
                  initial={{ opacity: 0, y: -6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.98 }}
                  transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
                  className="absolute right-0 top-11 w-80 overflow-hidden rounded-xl border border-line bg-coal shadow-2xl"
                >
                  <div className="border-b border-line px-4 py-3 text-sm font-semibold">Notifications</div>
                  {NOTES.map((n) => (
                    <div key={n.t} className="flex gap-3 border-b border-line/60 px-4 py-3 last:border-0">
                      <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-red" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium">{n.t}</p>
                        <p className="text-xs text-dim">{n.s}</p>
                      </div>
                      <span className="text-xs text-dim">{n.time}</span>
                    </div>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {signedIn ? (
            <>
              {isAdmin && (
                <button onClick={() => onNav?.({ to: 'admin' })} className="hidden items-center gap-1.5 rounded-full border border-white/15 px-3 py-1.5 text-sm font-medium hover:border-white/40 sm:flex">
                  <LayoutDashboard className="h-4 w-4" /> Admin
                </button>
              )}
              <button onClick={() => onNav?.({ to: 'profile' })} className="grid h-9 w-9 place-items-center rounded-full bg-red text-sm font-bold" aria-label="Profile">
                AU
              </button>
            </>
          ) : (
            <>
              <button onClick={() => onNav?.({ to: 'auth', mode: 'login' })} className="hidden rounded-lg border border-white/30 px-4 py-1.5 text-sm font-semibold hover:border-white sm:block">
                Login
              </button>
              <button onClick={() => onNav?.({ to: 'auth', mode: 'register' })} className="hidden items-center gap-1.5 rounded-lg bg-red px-4 py-1.5 text-sm font-semibold hover:bg-red-deep sm:flex">
                <UserPlus className="h-4 w-4" /> Register
              </button>
            </>
          )}

          <button onClick={() => setOpen((o) => !o)} className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/10 lg:hidden" aria-label="Menu">
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
            className="overflow-hidden border-t border-white/5 bg-ink lg:hidden"
          >
            <div className="space-y-1 px-4 py-4">
              <form onSubmit={submit} className="mb-3 md:hidden">
                <label className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2.5">
                  <Search className="h-4 w-4 text-dim" />
                  <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search movies…" className="min-w-0 flex-1 bg-transparent text-sm focus:outline-none" />
                </label>
              </form>
              {LINKS.map((l) => (
                <button key={l.key} onClick={() => go(l.key)} className={`block w-full rounded-lg px-3 py-2.5 text-left text-base font-medium ${active === l.key ? 'bg-red/15 text-white' : 'text-muted'}`}>
                  {l.label}
                </button>
              ))}
              {!signedIn && (
                <div className="flex gap-2 pt-3 sm:hidden">
                  <button onClick={() => onNav?.({ to: 'auth', mode: 'login' })} className="flex-1 rounded-lg border border-white/30 py-2.5 text-sm font-semibold">Login</button>
                  <button onClick={() => onNav?.({ to: 'auth', mode: 'register' })} className="flex-1 rounded-lg bg-red py-2.5 text-sm font-semibold">Register</button>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}
