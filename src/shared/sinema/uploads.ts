import { catalog } from './catalog'

/**
 * Client side of the media pipeline. In production `uploadFile` is an axios POST
 * to /api/admin/movies/upload with `onUploadProgress` and an AbortController; the
 * server validates, streams to Cloudinary (or Mux for full-length films) and
 * returns { url, publicId }. Here the transfer is simulated at a realistic pace and
 * the file is kept as a local object URL, so the uploaded video really plays.
 */

export type MediaKind = 'video' | 'poster' | 'banner' | 'trailer'

export const LIMITS: Record<MediaKind, { types: string[]; ext: string[]; maxBytes: number; label: string }> = {
  video: { types: ['video/mp4', 'video/webm', 'video/quicktime'], ext: ['mp4', 'webm', 'mov'], maxBytes: 20 * 1024 ** 3, label: 'MP4, WebM or MOV · up to 20 GB' },
  trailer: { types: ['video/mp4', 'video/webm'], ext: ['mp4', 'webm'], maxBytes: 1024 ** 3, label: 'MP4 or WebM · up to 1 GB' },
  poster: { types: ['image/jpeg', 'image/png', 'image/webp'], ext: ['jpg', 'jpeg', 'png', 'webp'], maxBytes: 10 * 1024 ** 2, label: 'JPG, PNG or WebP · 2:3 · up to 10 MB' },
  banner: { types: ['image/jpeg', 'image/png', 'image/webp'], ext: ['jpg', 'jpeg', 'png', 'webp'], maxBytes: 15 * 1024 ** 2, label: 'JPG, PNG or WebP · 16:9 · up to 15 MB' },
}

export const extOf = (name: string) => name.split('.').pop()?.toLowerCase() ?? ''

export function validateFile(kind: MediaKind, file: File): string | null {
  const rule = LIMITS[kind]
  if (!rule.types.includes(file.type) && !rule.ext.includes(extOf(file.name))) return `${file.name} isn’t a supported format. Use ${rule.ext.map((e) => e.toUpperCase()).join(', ')}.`
  if (file.size > rule.maxBytes) return `${file.name} is ${formatBytes(file.size)}, over the ${formatBytes(rule.maxBytes)} limit.`
  if (file.size === 0) return `${file.name} is empty.`
  return null
}

/** Duplicate upload prevention: same original file name and byte size as an existing title. */
export function findDuplicate(file: File, ignoreId?: string) {
  return catalog.get().find((m) => m.id !== ignoreId && m.sourceFile?.name === file.name && m.sourceFile.size === file.size)
}

export type UploadHandle = { cancel: () => void; done: Promise<{ url: string; publicId: string }> }

export function uploadFile(kind: MediaKind, file: File, onProgress: (pct: number) => void): UploadHandle {
  let timer: ReturnType<typeof setInterval> | undefined
  let reject: (e: Error) => void = () => {}
  // Pace: images ~1s, videos 3–7s depending on size, so progress is readable.
  const ms = kind === 'poster' || kind === 'banner' ? 900 : Math.min(7000, 3000 + (file.size / 1024 ** 3) * 1200)
  const done = new Promise<{ url: string; publicId: string }>((resolve, rej) => {
    reject = rej
    const started = Date.now()
    timer = setInterval(() => {
      const pct = Math.min(100, Math.round(((Date.now() - started) / ms) * 100))
      onProgress(pct)
      if (pct >= 100) {
        clearInterval(timer)
        resolve({ url: URL.createObjectURL(file), publicId: `sinema/${kind}s/${slugify(file.name)}-${Date.now().toString(36)}` })
      }
    }, 120)
  })
  return {
    done,
    cancel: () => {
      clearInterval(timer)
      reject(new Error('cancelled'))
    },
  }
}

/** Provider-side transcoding. Webhook → upload_status = 'ready'. */
export function startProcessing(id: string, publishWhenReady: boolean) {
  catalog.patch(id, { uploadStatus: 'processing' })
  setTimeout(() => {
    const m = catalog.get().find((x) => x.id === id)
    if (!m || m.uploadStatus !== 'processing') return
    catalog.patch(id, { uploadStatus: 'ready' })
    if (publishWhenReady) catalog.publish(id)
  }, 3500)
}

export const formatBytes = (n: number) =>
  n >= 1024 ** 3 ? (n / 1024 ** 3).toFixed(2) + ' GB' : n >= 1024 ** 2 ? (n / 1024 ** 2).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'

export const slugify = (s: string) =>
  s.toLowerCase().replace(/\.[a-z0-9]+$/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
