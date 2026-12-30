export function normalizeApiBaseUrl(value, isProduction = false) {
  const rawConfigured = value?.trim().replace(/\/+$/, '')
  const configured = rawConfigured?.endsWith('.onrender.com') && !rawConfigured.includes('://')
    ? `https://${rawConfigured}`
    : rawConfigured
  if (!configured) {
    if (isProduction) {
      throw new Error('The backend API URL is not configured. Set VITE_API_BASE_URL before deploying the frontend.')
    }
    return '/api'
  }

  if (configured.startsWith('/')) {
    if (isProduction || !/^\/api(?:\/api)*$/i.test(configured)) {
      throw new Error('VITE_API_BASE_URL must be an absolute backend URL in production.')
    }
    return '/api'
  }

  let url
  try {
    url = new URL(configured)
  } catch {
    throw new Error('VITE_API_BASE_URL must be an absolute HTTP(S) backend URL.')
  }
  if (url.hostname.toLowerCase() === 'm-agasobanuye.vercel.app') {
    throw new Error('VITE_API_BASE_URL must point to the backend API, not the Vercel frontend.')
  }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
    throw new Error('VITE_API_BASE_URL must be an absolute HTTP(S) backend URL.')
  }
  const hostname = url.hostname.toLowerCase().replace(/^\[|\]$/g, '')
  const isLocalhost = hostname === 'localhost'
    || hostname.endsWith('.localhost')
    || hostname === '::1'
    || hostname === '0.0.0.0'
    || /^127(?:\.\d{1,3}){3}$/.test(hostname)
  if (isProduction && (url.protocol !== 'https:' || isLocalhost)) {
    throw new Error('VITE_API_BASE_URL must use a public HTTPS backend URL in production.')
  }

  const path = url.pathname.replace(/(?:\/api)+$/i, '').replace(/\/+$/, '')
  url.pathname = `${path}/api`
  return url.toString().replace(/\/$/, '')
}

export function buildApiUrl(baseUrl, path) {
  if (!baseUrl) {
    throw new Error('The backend API URL is not configured. Set VITE_API_BASE_URL before deploying the frontend.')
  }

  const endpoint = `/${String(path).replace(/^(?:\/api)+/i, '').replace(/^\/+/, '')}`
  return `${baseUrl.replace(/\/+$/, '')}${endpoint}`
}

export function formatApiError(status, message) {
  if (status === 400 || status === 422) return message || 'Invalid request. Check the information and try again.'
  if (status === 401) return message || 'Invalid credentials or expired session.'
  if (status === 403) return message || 'Your account does not have permission to do that.'
  if (status === 404) return message || 'The requested API endpoint or resource was not found.'
  if (status === 408 || status === 504) return message || 'The request timed out. Please try again.'
  if (status === 413) return message || 'The uploaded file exceeds the backend size limit.'
  if (status === 502) return message || 'The backend could not store media with Cloudinary.'
  if (status === 503) return message || 'The backend service is temporarily unavailable.'
  if (status >= 500) return 'The server encountered an error. Please try again later.'
  return message || `Request failed (${status}).`
}
