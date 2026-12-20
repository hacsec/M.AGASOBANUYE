import { isTransientConnectionError } from '../config/db.js'

export function notFound(req, res) {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.path}` })
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error)

  if (error?.name === 'MulterError') {
    const status = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400
    return res.status(status).json({ error: error.message })
  }
  if (error?.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request body is too large.' })
  }
  if (error?.code === 'CLOUDINARY_UPLOAD_FAILED') {
    const cause = error.cause
    console.error(`Cloudinary upload failed (${cause?.http_code || cause?.code || cause?.name || 'unknown'}).`)
    return res.status(502).json({ error: 'Cloudinary could not store the uploaded media. Check the backend media-storage configuration and retry.' })
  }

  const databaseUnavailable = isTransientConnectionError(error)
  const status = databaseUnavailable ? 503 : Number(error.status || error.statusCode || 500)
  if (status >= 500) {
    console.error(`Request failed (${error?.code || error?.name || 'Error'}).`)
  }
  res.status(status >= 400 && status < 600 ? status : 500).json({
    error: databaseUnavailable
      ? 'Database connection is unavailable.'
      : error.code === 'CLOUDINARY_NOT_CONFIGURED'
        ? 'Cloudinary media storage is not configured on the backend.'
        : status >= 500
          ? 'An unexpected server error occurred.'
          : error.message,
  })
}
