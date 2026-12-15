import { useSyncExternalStore } from 'react'
import type { ApiUser } from './api'

let currentUser: ApiUser | null = null
const listeners = new Set<() => void>()

function emit() {
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useCurrentUser() {
  return useSyncExternalStore(subscribe, () => currentUser, () => null)
}

export function setCurrentUser(user: ApiUser | null) {
  currentUser = user
  emit()
}
