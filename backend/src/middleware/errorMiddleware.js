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

  const status = Number(error.status || error.statusCode || 500)
  if (status >= 500) console.error(error)
  res.status(status >= 400 && status < 600 ? status : 500).json({
    error: error.code === 'CLOUDINARY_NOT_CONFIGURED'
      ? 'Cloudinary media storage is not configured on the backend.'
      : status >= 500
        ? 'An unexpected server error occurred.'
        : error.message,
    ...(process.env.NODE_ENV === 'development' && status >= 500 ? { detail: error.message } : {}),
  })
}
