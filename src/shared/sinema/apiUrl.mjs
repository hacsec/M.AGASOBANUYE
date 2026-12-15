export function normalizeApiBaseUrl(value, isProduction = false) {
  const configured = value?.trim().replace(/\/+$/, '')
  if (!configured) return isProduction ? '' : '/api'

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
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
    throw new Error('VITE_API_BASE_URL must be an absolute HTTP(S) backend URL.')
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
  if (status >= 500) return 'The server encountered an error. Please try again later.'
  return message || `Request failed (${status}).`
}
