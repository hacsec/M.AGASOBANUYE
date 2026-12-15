import { catalog } from './catalog'
import { uploadMedia } from './api'

export type MediaKind = 'video' | 'poster' | 'banner' | 'trailer'

export const LIMITS: Record<MediaKind, { types: string[]; ext: string[]; maxBytes: number; label: string }> = {
  video: { types: ['video/mp4', 'video/webm', 'video/quicktime'], ext: ['mp4', 'webm', 'mov'], maxBytes: 2 * 1024 ** 3, label: 'MP4, WebM or MOV · up to 2 GB' },
  trailer: { types: ['video/mp4', 'video/webm'], ext: ['mp4', 'webm'], maxBytes: 2 * 1024 ** 3, label: 'MP4 or WebM · up to 2 GB' },
  poster: { types: ['image/jpeg', 'image/png', 'image/webp'], ext: ['jpg', 'jpeg', 'png', 'webp'], maxBytes: 10 * 1024 ** 2, label: 'JPG, PNG or WebP · 2:3 · up to 10 MB' },
  banner: { types: ['image/jpeg', 'image/png', 'image/webp'], ext: ['jpg', 'jpeg', 'png', 'webp'], maxBytes: 15 * 1024 ** 2, label: 'JPG, PNG or WebP · 16:9 · up to 15 MB' },
}

export const extOf = (name: string) => name.split('.').pop()?.toLowerCase() ?? ''

export function validateFile(kind: MediaKind, file: File): string | null {
  const rule = LIMITS[kind]
  if (!rule.types.includes(file.type) && !rule.ext.includes(extOf(file.name))) {
    return `${file.name} isn’t a supported format. Use ${rule.ext.map((extension) => extension.toUpperCase()).join(', ')}.`
  }
  if (file.size > rule.maxBytes) return `${file.name} is ${formatBytes(file.size)}, over the ${formatBytes(rule.maxBytes)} limit.`
  if (file.size === 0) return `${file.name} is empty.`
  return null
}

export function findDuplicate(file: File, ignoreId?: string) {
  return catalog.get().find((movie) =>
    movie.id !== ignoreId && movie.sourceFile?.name === file.name && movie.sourceFile.size === file.size,
  )
}

export type UploadHandle = { cancel: () => void; done: Promise<{ url: string; publicId: string; resourceType: 'image' | 'video' }> }

export function uploadFile(kind: MediaKind, file: File, onProgress: (progress: number) => void): UploadHandle {
  const controller = new AbortController()
  return {
    done: uploadMedia(kind, file, onProgress, controller.signal),
    cancel: () => controller.abort(),
  }
}

export const formatBytes = (n: number) =>
  n >= 1024 ** 3 ? `${(n / 1024 ** 3).toFixed(2)} GB` : n >= 1024 ** 2 ? `${(n / 1024 ** 2).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`
