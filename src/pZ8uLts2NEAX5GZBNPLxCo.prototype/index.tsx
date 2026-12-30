import React, { useEffect, useRef, useState } from 'react'

import Home from '../i54MXPvWGn1arufjEEXPaS.frame'
import MovieDetails from '../s1ZQ8nw7L6ryPQwk3VXGx4.frame'
import Watch from '../cZh6iCGuj9vdtETyEaqfn1.frame'
import Browse from '../ao5HEquqovcyirnF9ouScG.frame'
import LoginRegister from '../aMT92dosQWPhAMcFY3T7iP.frame'
import Profile from '../qmg3grgqzYB2nJ8bRv3X5b.frame'
import AdminDashboard from '../dPmSV3ukunS9n7ozaspkWU.frame'
import type { NavTarget } from '../shared/sinema/data'
import { addFavorite, getAccessToken, getCurrentUser, getFavorites, getSubscriptions, removeFavorite, signOut } from '../shared/sinema/api'
import type { ApiUser } from '../shared/sinema/api'
import { setCurrentUser } from '../shared/sinema/auth'
import { catalog } from '../shared/sinema/catalog'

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
  const { start } = props
  const [route, setRoute] = useState<NavTarget>(() => initialRoute(start))
  const [user, setUser] = useState<ApiUser | null>(null)
  const [watchlist, setWatchlist] = useState<string[]>([])
  const [hasActiveSubscription, setHasActiveSubscription] = useState(false)
  const scroller = useRef<HTMLDivElement>(null)

  const syncUserSessionData = async () => {
    try {
      const [favorites, subs] = await Promise.all([getFavorites(), getSubscriptions()])
      setWatchlist(favorites.map((item) => item.id))
      setHasActiveSubscription(subs.some((sub) => sub.status === 'active'))
    } catch {
      // Keep non-fatal; individual screens will surface API errors when opened
    }
  }

  useEffect(() => {
    void catalog.refreshPublic()
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') void catalog.refreshPublic()
    }
    window.addEventListener('focus', refreshWhenVisible)
    document.addEventListener('visibilitychange', refreshWhenVisible)
    let active = true
    if (getAccessToken()) {
      getCurrentUser().then((currentUser) => {
        if (!active) return
        setUser(currentUser)
        setCurrentUser(currentUser)
        void syncUserSessionData()
      }).catch(() => {
        if (!active) return
        setUser(null)
        setCurrentUser(null)
      })
    }
    return () => {
      active = false
      window.removeEventListener('focus', refreshWhenVisible)
      document.removeEventListener('visibilitychange', refreshWhenVisible)
    }
  }, [])
  useEffect(() => { scroller.current?.scrollTo({ top: 0 }) }, [route])

  const signedIn = user !== null
  const isAdmin = user?.role === 'admin'

  const onNav = (t: NavTarget) => {
    if ((t.to === 'profile' || t.to === 'admin') && !signedIn) return setRoute({ to: 'auth', mode: 'login' })
    if (t.to === 'admin' && !isAdmin) return setRoute({ to: 'home' })
    setRoute(t)
  }
  const toggleWatchlist = async (id: string) => {
    if (!signedIn) {
      setRoute({ to: 'auth', mode: 'login' })
      return
    }
    const exists = watchlist.includes(id)
    setWatchlist((list) => (exists ? list.filter((x) => x !== id) : [...list, id]))
    try {
      if (exists) await removeFavorite(id)
      else await addFavorite(id)
    } catch {
      // Revert optimistic update if the server rejected the request
      setWatchlist((list) => (exists ? (list.includes(id) ? list : [...list, id]) : list.filter((x) => x !== id)))
    }
  }
  const common = { signedIn, isAdmin, onNav }

  let screen: React.ReactNode
  switch (route.to) {
    case 'details':
      screen = <MovieDetails {...common} movieId={route.id} watchlist={watchlist} onToggleWatchlist={(id) => void toggleWatchlist(id)} />
      break
    case 'watch':
      screen = <Watch movieId={route.id} signedIn={signedIn} isAdmin={isAdmin} hasActiveSubscription={hasActiveSubscription} state="playing" onNav={onNav} />
      break
    case 'browse':
      screen = <Browse {...common} category={route.category ?? 'all'} query={route.query ?? ''} genre={route.genre ?? ''} />
      break
    case 'auth':
      screen = <LoginRegister mode={route.mode} resetToken={route.resetToken} onNav={onNav} onAuthed={(authenticatedUser) => {
        setUser(authenticatedUser)
        setCurrentUser(authenticatedUser)
        void syncUserSessionData()
        setRoute(authenticatedUser.role === 'admin' ? { to: 'admin' } : { to: 'home' })
      }} />
      break
    case 'profile':
      screen = <Profile
        user={user ?? undefined}
        isAdmin={isAdmin}
        tab={route.tab ?? 'watchlist'}
        onNav={onNav}
        watchlist={watchlist}
        onToggleWatchlist={(id) => void toggleWatchlist(id)}
        onUserUpdated={(updatedUser) => {
          setUser(updatedUser)
          setCurrentUser(updatedUser)
        }}
        onSignOut={() => {
          void signOut().catch((error) => console.error('Sign-out request failed:', error)).finally(() => {
            setUser(null)
            setCurrentUser(null)
            setWatchlist([])
            setHasActiveSubscription(false)
            setRoute({ to: 'home' })
            void catalog.refreshPublic()
          })
        }}
      />
      break
    case 'admin':
      screen = <AdminDashboard onNav={onNav} />
      break
    default:
      screen = <Home {...common} watchlist={watchlist} onToggleWatchlist={(id) => void toggleWatchlist(id)} />
  }

  return (
    <div ref={scroller} className="h-full w-full overflow-y-auto bg-ink" data-screen={SCREEN[route.to]}>
      {screen}
    </div>
  )
}

function initialRoute(start?: string): NavTarget {
  const resetToken = new URLSearchParams(window.location.search).get('resetToken')
  if (resetToken) {
    window.history.replaceState(null, '', window.location.pathname)
    return { to: 'auth', mode: 'reset', resetToken }
  }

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
