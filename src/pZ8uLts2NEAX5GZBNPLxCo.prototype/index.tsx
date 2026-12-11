import React, { useEffect, useRef, useState } from 'react'

import Home from '../i54MXPvWGn1arufjEEXPaS.frame'
import MovieDetails from '../s1ZQ8nw7L6ryPQwk3VXGx4.frame'
import Watch from '../cZh6iCGuj9vdtETyEaqfn1.frame'
import Browse from '../ao5HEquqovcyirnF9ouScG.frame'
import LoginRegister from '../aMT92dosQWPhAMcFY3T7iP.frame'
import Profile from '../qmg3grgqzYB2nJ8bRv3X5b.frame'
import AdminDashboard from '../dPmSV3ukunS9n7ozaspkWU.frame'
import type { NavTarget } from '../shared/sinema/data'

const HOME = 'i54MXPvWGn1arufjEEXPaS'
const DETAILS = 's1ZQ8nw7L6ryPQwk3VXGx4'
const WATCH = 'cZh6iCGuj9vdtETyEaqfn1'
const BROWSE = 'ao5HEquqovcyirnF9ouScG'
const AUTH = 'aMT92dosQWPhAMcFY3T7iP'
const PROFILE = 'qmg3grgqzYB2nJ8bRv3X5b'
const ADMIN = 'dPmSV3ukunS9n7ozaspkWU'

/** The size every frame draws at, unless one exports its own. */
export const viewport = 'web'

export const args = {
  account: 'guest',
}

export const argTypes = {
  account: { control: 'radio', options: ['guest', 'member', 'admin'] },
}

type Props = Partial<typeof args> & { start?: string }

const SCREEN: Record<NavTarget['to'], string> = {
  home: HOME, details: DETAILS, watch: WATCH, browse: BROWSE, auth: AUTH, profile: PROFILE, admin: ADMIN,
}

export default function Sinema(props: Props) {
  const { account, start } = { ...args, ...props }
  const [route, setRoute] = useState<NavTarget>(() => initialRoute(start))
  const [user, setUser] = useState<'guest' | 'member' | 'admin'>(account as 'guest')
  const [watchlist, setWatchlist] = useState<string[]>(['queen', 'red-horizon', 'last-drum'])
  const scroller = useRef<HTMLDivElement>(null)

  useEffect(() => setUser(account as 'guest'), [account])
  useEffect(() => { scroller.current?.scrollTo({ top: 0 }) }, [route])

  const signedIn = user !== 'guest'
  const isAdmin = user === 'admin'

  const onNav = (t: NavTarget) => {
    if ((t.to === 'profile' || t.to === 'admin') && !signedIn) return setRoute({ to: 'auth', mode: 'login' })
    if (t.to === 'admin' && !isAdmin) return setRoute({ to: 'home' })
    setRoute(t)
  }
  const toggleWatchlist = (id: string) => {
    if (!signedIn) return setRoute({ to: 'auth', mode: 'login' })
    setWatchlist((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]))
  }
  const common = { signedIn, isAdmin, onNav }

  let screen: React.ReactNode
  switch (route.to) {
    case 'details':
      screen = <MovieDetails {...common} movieId={route.id} watchlist={watchlist} onToggleWatchlist={toggleWatchlist} />
      break
    case 'watch':
      screen = <Watch movieId={route.id} state="playing" onNav={onNav} />
      break
    case 'browse':
      screen = <Browse {...common} category={route.category ?? 'all'} query={route.query ?? ''} genre={route.genre ?? ''} />
      break
    case 'auth':
      screen = <LoginRegister mode={route.mode} onNav={onNav} onAuthed={(admin) => { setUser(admin ? 'admin' : 'member'); setRoute(admin ? { to: 'admin' } : { to: 'home' }) }} />
      break
    case 'profile':
      screen = <Profile isAdmin={isAdmin} tab={route.tab ?? 'watchlist'} onNav={onNav} watchlist={watchlist} onToggleWatchlist={toggleWatchlist} onSignOut={() => { setUser('guest'); setRoute({ to: 'home' }) }} />
      break
    case 'admin':
      screen = <AdminDashboard onNav={onNav} />
      break
    default:
      screen = <Home {...common} watchlist={watchlist} onToggleWatchlist={toggleWatchlist} />
  }

  return (
    <div ref={scroller} className="h-full w-full overflow-y-auto bg-ink" data-screen={SCREEN[route.to]}>
      {screen}
    </div>
  )
}

function initialRoute(start?: string): NavTarget {
  switch (start) {
    case DETAILS: return { to: 'details', id: 'iron-savanna' }
    case WATCH: return { to: 'watch', id: 'iron-savanna' }
    case BROWSE: return { to: 'browse', category: 'all' }
    case AUTH: return { to: 'auth', mode: 'login' }
    case PROFILE: return { to: 'profile' }
    case ADMIN: return { to: 'admin' }
    default: return { to: 'home' }
  }
}
