import React, { useEffect, useState } from 'react'
import { Bookmark, Camera, Clock, LogOut, Play, Trash2, User } from 'lucide-react'
import { Header } from '../shared/sinema/Header'
import { Footer } from '../shared/sinema/Footer'
import { MovieCard } from '../shared/sinema/MovieCard'
import type { Nav } from '../shared/sinema/data'
import { useCatalog, catalog } from '../shared/sinema/catalog'

type Props = Partial<typeof args> & {
  onNav?: Nav
  watchlist?: string[]
  onToggleWatchlist?: (id: string) => void
  onSignOut?: () => void
}

export default function Profile(props: Props) {
  const { tab: initialTab, emptyWatchlist, isAdmin, onNav, watchlist, onToggleWatchlist, onSignOut } = { ...args, ...props }
  const [tab, setTab] = useState(initialTab)
  const [history, setHistory] = useState(HISTORY)
  useCatalog()
  const byId = catalog.byId
  const list = watchlist ?? (emptyWatchlist ? [] : ['queen', 'red-horizon', 'last-drum', 'heist', 'gorilla'])
  useEffect(() => setTab(initialTab), [initialTab])

  return (
    <div className="min-h-full bg-ink text-white">
      <Header active="" signedIn isAdmin={isAdmin} onNav={onNav} />
      <main className="mx-auto max-w-[1400px] px-4 pt-10 sm:px-6 lg:px-10">
        <div className="flex flex-wrap items-center gap-5">
          <div className="relative">
            <div className="grid h-20 w-20 place-items-center rounded-full bg-red text-2xl font-bold">AU</div>
            <button className="absolute -bottom-1 -right-1 grid h-8 w-8 place-items-center rounded-full border-2 border-ink bg-panel hover:bg-line" aria-label="Change photo"><Camera className="h-4 w-4" /></button>
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="text-3xl font-bold">Aline Uwase</h1>
            <p className="mt-1 text-sm text-dim">aline@sinema.rw · Premium member since March 2024</p>
          </div>
          <button onClick={onSignOut} className="flex items-center gap-2 rounded-lg border border-line px-4 py-2 text-sm text-muted hover:border-white/30 hover:text-white">
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </div>

        <div className="no-scrollbar mt-10 flex gap-6 overflow-x-auto border-b border-line">
          {TABS.map((t) => (
            <button key={t.key} onClick={() => setTab(t.key)} className={`-mb-px flex items-center gap-2 whitespace-nowrap border-b-2 pb-3 text-sm font-semibold ${tab === t.key ? 'border-red text-white' : 'border-transparent text-dim hover:text-white'}`}>
              <t.icon className="h-4 w-4" /> {t.label}
              {t.key === 'watchlist' && <span className="rounded-full bg-panel px-2 text-xs">{list.length}</span>}
            </button>
          ))}
        </div>

        {tab === 'watchlist' && (
          list.length === 0 ? (
            <div className="grid place-items-center py-24 text-center">
              <Bookmark className="h-12 w-12 text-dim" />
              <p className="mt-4 text-xl font-semibold">Your watchlist is empty</p>
              <p className="mt-2 max-w-sm text-sm text-dim">Tap “Add to Watchlist” on any title and it will wait for you here.</p>
              <button onClick={() => onNav?.({ to: 'home' })} className="mt-6 rounded-full bg-red px-6 py-2.5 text-sm font-semibold hover:bg-red-deep">Browse titles</button>
            </div>
          ) : (
            <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
              {list.map((id) => (
                <div key={id} className="relative">
                  <MovieCard movie={byId(id)} onNav={onNav} />
                  {onToggleWatchlist && (
                    <button onClick={() => onToggleWatchlist(id)} className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full bg-black/70 hover:bg-red" aria-label="Remove"><Trash2 className="h-4 w-4" /></button>
                  )}
                </div>
              ))}
            </div>
          )
        )}

        {tab === 'history' && (
          <div className="mt-6">
            <div className="flex justify-end">
              {history.length > 0 && <button onClick={() => setHistory([])} className="text-sm text-dim hover:text-white">Clear history</button>}
            </div>
            {history.length === 0 ? (
              <p className="py-20 text-center text-dim">Nothing watched yet.</p>
            ) : (
              <ul className="divide-y divide-line">
                {history.map((h) => {
                  const m = byId(h.id)
                  return (
                    <li key={h.id} className="flex items-center gap-4 py-4">
                      <button onClick={() => onNav?.({ to: 'watch', id: m.id })} className="group relative aspect-video w-32 shrink-0 overflow-hidden rounded-lg sm:w-44">
                        <img src={m.backdrop} alt="" className="h-full w-full object-cover" />
                        <span className="absolute inset-0 grid place-items-center bg-black/40 opacity-0 transition-opacity duration-150 group-hover:opacity-100"><Play className="h-6 w-6 fill-white" /></span>
                        <span className="absolute inset-x-0 bottom-0 h-1 bg-white/20"><span className="block h-full bg-red" style={{ width: `${h.p * 100}%` }} /></span>
                      </button>
                      <div className="min-w-0 flex-1">
                        <button onClick={() => onNav?.({ to: 'details', id: m.id })} className="truncate text-left font-semibold hover:underline">{m.title}</button>
                        <p className="mt-1 text-sm text-dim">{h.when} · {h.p >= 1 ? 'Finished' : `${Math.round(h.p * 100)}% watched`}</p>
                      </div>
                      <button onClick={() => setHistory(history.filter((x) => x.id !== h.id))} className="grid h-9 w-9 place-items-center rounded-full text-dim hover:bg-white/10 hover:text-white" aria-label="Remove"><Trash2 className="h-4 w-4" /></button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        )}

        {tab === 'account' && (
          <form onSubmit={(e) => e.preventDefault()} className="mt-8 grid max-w-2xl gap-5 sm:grid-cols-2">
            {[['Full name', 'Aline Uwase'], ['Email', 'aline@sinema.rw'], ['Phone', '+250 788 123 456'], ['Preferred subtitles', 'Kinyarwanda']].map(([l, v]) => (
              <label key={l} className="block">
                <span className="mb-1.5 block text-sm text-muted">{l}</span>
                <input defaultValue={v} className="w-full rounded-lg border border-line bg-coal px-4 py-3 text-sm focus:border-white/40 focus:outline-none" />
              </label>
            ))}
            <div className="rounded-xl bg-coal p-5 sm:col-span-2">
              <p className="font-semibold">Premium plan</p>
              <p className="mt-1 text-sm text-dim">RWF 5,000 / month · Renews 12 July 2025 · Full HD on 2 screens</p>
            </div>
            <button className="w-fit rounded-lg bg-red px-6 py-2.5 text-sm font-semibold hover:bg-red-deep">Save changes</button>
          </form>
        )}
      </main>
      <Footer onNav={onNav} />
    </div>
  )
}

export const args = {
  tab: 'watchlist',
  emptyWatchlist: false,
  isAdmin: false,
}

export const argTypes = {
  tab: { control: 'radio', options: ['watchlist', 'history', 'account'] },
  emptyWatchlist: { control: 'boolean' },
}

const TABS = [
  { key: 'watchlist', label: 'Watchlist', icon: Bookmark },
  { key: 'history', label: 'Watch History', icon: Clock },
  { key: 'account', label: 'Account', icon: User },
]

const HISTORY = [
  { id: 'neon-district', when: 'Today', p: 0.62 },
  { id: 'street-kings', when: 'Yesterday', p: 0.3 },
  { id: 'lake-kivu', when: '2 days ago', p: 0.85 },
  { id: 'shadow-protocol', when: 'Last week', p: 1 },
  { id: 'wedding', when: 'Last week', p: 1 },
]
