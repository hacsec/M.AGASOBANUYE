import React, { useEffect, useState } from 'react'
import { Bookmark, Clock, Loader2, LogOut, Play, Trash2, User } from 'lucide-react'
import { Header } from '../shared/sinema/Header'
import { Footer } from '../shared/sinema/Footer'
import { MovieCard } from '../shared/sinema/MovieCard'
import { initialsOf, type Nav } from '../shared/sinema/data'
import { useCatalog, catalog } from '../shared/sinema/catalog'
import {
  changePassword,
  clearWatchHistory,
  getFavorites,
  getPayments,
  getSubscriptions,
  getWatchHistory,
  removeWatchHistoryItem,
  updateProfile,
  type ApiUser,
  type FavoriteItem,
  type PaymentRecord,
  type SubscriptionRecord,
  type WatchHistoryItem,
} from '../shared/sinema/api'

type Props = Partial<typeof args> & {
  onNav?: Nav
  watchlist?: string[]
  onToggleWatchlist?: (id: string) => void
  onUserUpdated?: (user: ApiUser) => void
  onSignOut?: () => void
  user?: ApiUser
}

export default function Profile(props: Props) {
  const { tab: initialTab, isAdmin, onNav, watchlist, onToggleWatchlist, onUserUpdated, onSignOut, user } = { ...args, ...props }
  const [tab, setTab] = useState(initialTab)
  const [favorites, setFavorites] = useState<FavoriteItem[]>([])
  const [history, setHistory] = useState<WatchHistoryItem[]>([])
  const [subscriptions, setSubscriptions] = useState<SubscriptionRecord[]>([])
  const [payments, setPayments] = useState<PaymentRecord[]>([])
  const [loadingData, setLoadingData] = useState(false)
  const [dataError, setDataError] = useState('')

  const [fullName, setFullName] = useState(user?.fullName ?? '')
  const [profileImage, setProfileImage] = useState(user?.profileImage ?? '')
  const [savingProfile, setSavingProfile] = useState(false)
  const [profileNotice, setProfileNotice] = useState('')
  const [profileError, setProfileError] = useState('')

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmNewPassword, setConfirmNewPassword] = useState('')
  const [savingPassword, setSavingPassword] = useState(false)
  const [passwordNotice, setPasswordNotice] = useState('')
  const [passwordError, setPasswordError] = useState('')

  useCatalog()
  const byId = catalog.byId
  const list = watchlist ?? favorites.map((item) => item.id)

  useEffect(() => setTab(initialTab), [initialTab])
  useEffect(() => {
    setFullName(user?.fullName ?? '')
    setProfileImage(user?.profileImage ?? '')
  }, [user?.fullName, user?.profileImage])

  useEffect(() => {
    let active = true
    setLoadingData(true)
    setDataError('')
    Promise.all([getFavorites(), getWatchHistory(), getSubscriptions(), getPayments()])
      .then(([favRows, histRows, subRows, payRows]) => {
        if (!active) return
        setFavorites(favRows)
        setHistory(histRows)
        setSubscriptions(subRows)
        setPayments(payRows)
        setLoadingData(false)
      })
      .catch((err) => {
        if (!active) return
        setDataError(err instanceof Error ? err.message : 'Unable to load account details.')
        setLoadingData(false)
      })
    return () => { active = false }
  }, [])

  const activeSubscription = subscriptions.find((sub) => sub.status === 'active')

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    setProfileError('')
    setProfileNotice('')
    if (fullName.trim().length < 2) return setProfileError('Enter at least 2 characters for your full name.')
    const trimmedImage = profileImage.trim()
    if (trimmedImage && !/^https:\/\//i.test(trimmedImage)) {
      return setProfileError('Profile image URL must start with https://.')
    }
    setSavingProfile(true)
    try {
      const updated = await updateProfile({
        fullName: fullName.trim(),
        profileImage: trimmedImage || null,
      })
      onUserUpdated?.(updated)
      setProfileNotice('Profile updated.')
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Unable to update profile.')
    } finally {
      setSavingProfile(false)
    }
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setPasswordError('')
    setPasswordNotice('')
    if (!currentPassword) return setPasswordError('Enter your current password.')
    if (newPassword.length < 10) return setPasswordError('New password must be at least 10 characters.')
    if (newPassword !== confirmNewPassword) return setPasswordError('New passwords do not match.')
    setSavingPassword(true)
    try {
      const message = await changePassword({ currentPassword, newPassword })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmNewPassword('')
      setPasswordNotice(message)
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : 'Unable to change password.')
    } finally {
      setSavingPassword(false)
    }
  }

  const handleClearHistory = async () => {
    try {
      await clearWatchHistory()
      setHistory([])
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Unable to clear watch history.')
    }
  }

  const handleRemoveHistoryItem = async (movieId: string) => {
    try {
      await removeWatchHistoryItem(movieId)
      setHistory((items) => items.filter((item) => item.id !== movieId))
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Unable to remove history item.')
    }
  }

  return (
    <div className="min-h-full bg-ink text-white">
      <Header active="" signedIn isAdmin={isAdmin} onNav={onNav} />
      <main className="mx-auto max-w-[1400px] px-4 pt-10 sm:px-6 lg:px-10">
        <div className="flex flex-wrap items-center gap-5">
          {user?.profileImage ? (
            <img src={user.profileImage} alt={user.fullName} className="h-20 w-20 rounded-full object-cover ring-2 ring-red" />
          ) : (
            <div className="grid h-20 w-20 place-items-center rounded-full bg-red text-2xl font-bold">{initialsOf(user?.fullName)}</div>
          )}
          <div className="min-w-0 flex-1">
            <h1 className="text-3xl font-bold">{user?.fullName ?? 'Your account'}</h1>
            <p className="mt-1 text-sm text-dim">{user?.email}</p>
          </div>
          <button onClick={onSignOut} className="flex items-center gap-2 rounded-lg border border-line px-4 py-2 text-sm text-muted hover:border-white/30 hover:text-white">
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </div>

        {dataError && <p role="alert" className="mt-6 rounded-lg bg-red/15 px-4 py-3 text-sm ring-1 ring-red/40">{dataError}</p>}

        <div className="no-scrollbar mt-10 flex gap-6 overflow-x-auto border-b border-line">
          {TABS.map((t) => (
            <button key={t.key} onClick={() => setTab(t.key)} className={`-mb-px flex items-center gap-2 whitespace-nowrap border-b-2 pb-3 text-sm font-semibold ${tab === t.key ? 'border-red text-white' : 'border-transparent text-dim hover:text-white'}`}>
              <t.icon className="h-4 w-4" /> {t.label}
              {t.key === 'watchlist' && <span className="rounded-full bg-panel px-2 text-xs">{list.length}</span>}
              {t.key === 'history' && <span className="rounded-full bg-panel px-2 text-xs">{history.length}</span>}
            </button>
          ))}
        </div>

        {loadingData && <p className="py-10 text-sm text-dim">Loading your library…</p>}

        {!loadingData && tab === 'watchlist' && (
          list.length === 0 ? (
            <div className="grid place-items-center py-24 text-center">
              <Bookmark className="h-12 w-12 text-dim" />
              <p className="mt-4 text-xl font-semibold">Your watchlist is empty</p>
              <p className="mt-2 max-w-sm text-sm text-dim">Tap “Add to Watchlist” on any title and it will wait for you here.</p>
              <button onClick={() => onNav?.({ to: 'home' })} className="mt-6 rounded-full bg-red px-6 py-2.5 text-sm font-semibold hover:bg-red-deep">Browse titles</button>
            </div>
          ) : (
            <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
              {list.map((id) => {
                const movie = byId(id)
                const favFallback = favorites.find((item) => item.id === id)
                if (!movie && !favFallback) return null
                return (
                  <div key={id} className="relative">
                    {movie ? (
                      <MovieCard movie={movie} onNav={onNav} />
                    ) : (
                      <button
                        onClick={() => onNav?.({ to: 'details', id })}
                        className="relative block aspect-[2/3] w-full overflow-hidden rounded-xl bg-panel text-left ring-1 ring-white/5"
                      >
                        <img src={favFallback!.poster} alt="" className="h-full w-full object-cover" />
                        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/10 to-transparent" />
                        <div className="absolute inset-x-0 bottom-0 p-3">
                          <p className="truncate text-sm font-semibold">{favFallback!.title}</p>
                          <p className="mt-1 text-xs text-muted">{favFallback!.year}</p>
                        </div>
                      </button>
                    )}
                    {onToggleWatchlist && (
                      <button onClick={() => onToggleWatchlist(id)} className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full bg-black/70 hover:bg-red" aria-label="Remove"><Trash2 className="h-4 w-4" /></button>
                    )}
                  </div>
                )
              })}
            </div>
          )
        )}

        {!loadingData && tab === 'history' && (
          <div className="mt-6">
            <div className="flex justify-end">
              {history.length > 0 && <button onClick={() => void handleClearHistory()} className="text-sm text-dim hover:text-white">Clear history</button>}
            </div>
            {history.length === 0 ? (
              <p className="py-20 text-center text-dim">Nothing watched yet.</p>
            ) : (
              <ul className="divide-y divide-line">
                {history.map((h) => {
                  const totalSeconds = Math.max(1, (h.durationMinutes || 0) * 60)
                  const percent = h.completed ? 100 : Math.min(99, Math.round((h.progressSeconds / totalSeconds) * 100))
                  return (
                    <li key={h.id} className="flex items-center gap-4 py-4">
                      <button onClick={() => onNav?.({ to: 'watch', id: h.id })} className="group relative aspect-video w-32 shrink-0 overflow-hidden rounded-lg bg-panel sm:w-44">
                        <img src={h.backdrop || h.poster} alt="" className="h-full w-full object-cover" />
                        <span className="absolute inset-0 grid place-items-center bg-black/40 opacity-0 transition-opacity duration-150 group-hover:opacity-100"><Play className="h-6 w-6 fill-white" /></span>
                        <span className="absolute inset-x-0 bottom-0 h-1 bg-white/20"><span className="block h-full bg-red" style={{ width: `${percent}%` }} /></span>
                      </button>
                      <div className="min-w-0 flex-1">
                        <button onClick={() => onNav?.({ to: 'details', id: h.id })} className="truncate text-left font-semibold hover:underline">{h.title}</button>
                        <p className="mt-1 text-sm text-dim">{formatDate(h.updatedAt)} · {h.completed ? 'Finished' : `${percent}% watched`}</p>
                      </div>
                      <button onClick={() => void handleRemoveHistoryItem(h.id)} className="grid h-9 w-9 place-items-center rounded-full text-dim hover:bg-white/10 hover:text-white" aria-label="Remove"><Trash2 className="h-4 w-4" /></button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        )}

        {tab === 'account' && (
          <div className="mt-8 grid max-w-4xl gap-10 lg:grid-cols-2">
            <form onSubmit={handleSaveProfile} className="space-y-5">
              <h2 className="text-lg font-semibold">Profile details</h2>
              <label className="block">
                <span className="mb-1.5 block text-sm text-muted">Full name</span>
                <input value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full rounded-lg border border-line bg-coal px-4 py-3 text-sm focus:border-white/40 focus:outline-none" />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm text-muted">Email</span>
                <input value={user?.email ?? ''} disabled className="w-full rounded-lg border border-line bg-coal/60 px-4 py-3 text-sm text-dim" />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm text-muted">Profile image URL (optional)</span>
                <input value={profileImage} onChange={(e) => setProfileImage(e.target.value)} placeholder="https://…" className="w-full rounded-lg border border-line bg-coal px-4 py-3 text-sm focus:border-white/40 focus:outline-none" />
              </label>
              {profileError && <p role="alert" className="text-sm text-red">{profileError}</p>}
              {profileNotice && <p role="status" className="text-sm text-emerald-400">{profileNotice}</p>}
              <button disabled={savingProfile} className="flex items-center gap-2 rounded-lg bg-red px-6 py-2.5 text-sm font-semibold hover:bg-red-deep disabled:opacity-60">
                {savingProfile && <Loader2 className="h-4 w-4 animate-spin" />} Save changes
              </button>
            </form>

            <form onSubmit={handleChangePassword} className="space-y-5">
              <h2 className="text-lg font-semibold">Change password</h2>
              <label className="block">
                <span className="mb-1.5 block text-sm text-muted">Current password</span>
                <input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} autoComplete="current-password" className="w-full rounded-lg border border-line bg-coal px-4 py-3 text-sm focus:border-white/40 focus:outline-none" />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm text-muted">New password</span>
                <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="At least 10 characters" autoComplete="new-password" className="w-full rounded-lg border border-line bg-coal px-4 py-3 text-sm focus:border-white/40 focus:outline-none" />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm text-muted">Confirm new password</span>
                <input type="password" value={confirmNewPassword} onChange={(e) => setConfirmNewPassword(e.target.value)} autoComplete="new-password" className="w-full rounded-lg border border-line bg-coal px-4 py-3 text-sm focus:border-white/40 focus:outline-none" />
              </label>
              {passwordError && <p role="alert" className="text-sm text-red">{passwordError}</p>}
              {passwordNotice && <p role="status" className="text-sm text-emerald-400">{passwordNotice}</p>}
              <button disabled={savingPassword} className="flex items-center gap-2 rounded-lg border border-line px-6 py-2.5 text-sm font-semibold hover:border-white/40 disabled:opacity-60">
                {savingPassword && <Loader2 className="h-4 w-4 animate-spin" />} Update password
              </button>
            </form>

            <div className="rounded-xl bg-coal p-5 lg:col-span-2">
              <p className="font-semibold">{activeSubscription ? `${activeSubscription.plan} plan` : 'Free plan'}</p>
              <p className="mt-1 text-sm text-dim">
                {activeSubscription
                  ? `Active${activeSubscription.endDate ? ` · Renews ${formatDate(activeSubscription.endDate)}` : ''}`
                  : 'You currently have access to all free titles on M.AGASOBANUYE.'}
              </p>
              {payments.length > 0 && (
                <div className="mt-5 border-t border-line pt-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-dim">Recent payments</p>
                  <ul className="mt-2 divide-y divide-line text-sm">
                    {payments.slice(0, 5).map((p) => (
                      <li key={p.id} className="flex items-center justify-between py-2">
                        <span>{p.currency} {Number(p.amount).toLocaleString()} · {p.paymentMethod}</span>
                        <span className="text-xs capitalize text-muted">{p.status} · {formatDate(p.createdAt)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
      <Footer onNav={onNav} />
    </div>
  )
}

export const args = {
  tab: 'watchlist',
  isAdmin: false,
}

export const argTypes = {
  tab: { control: 'radio', options: ['watchlist', 'history', 'account'] },
}

const TABS = [
  { key: 'watchlist', label: 'Watchlist', icon: Bookmark },
  { key: 'history', label: 'Watch History', icon: Clock },
  { key: 'account', label: 'Account', icon: User },
]

function formatDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}
