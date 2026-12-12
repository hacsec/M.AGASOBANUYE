import { randomUUID } from 'node:crypto'
import { validationResult } from 'express-validator'
import { pool, withTransaction } from '../config/db.js'
import { getCloudinary } from '../config/cloudinary.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { cloudinaryAssets, getMovieById, hydrateMovies, replaceRelations } from '../services/movieService.js'

const publicOnly = "publication_status = 'published' AND upload_status = 'ready' AND video_url IS NOT NULL"
const allowedCategories = new Set(['international', 'african', 'agasobanuye'])

function requestError(res, req) {
  const errors = validationResult(req)
  if (errors.isEmpty()) return false
  res.status(422).json({ error: 'Invalid movie data.', details: errors.array() })
  return true
}

function asCategory(body) {
  if (allowedCategories.has(body.region)) return body.region
  if (allowedCategories.has(body.category)) return body.category
  if (allowedCategories.has(body.type)) return body.type
  return 'international'
}

function durationValue(body, previous) {
  if (Number.isInteger(Number(body.durationMinutes)) && Number(body.durationMinutes) > 0) {
    return Number(body.durationMinutes)
  }
  if (typeof body.duration === 'string') {
    const hours = Number(body.duration.match(/(\d+)\s*h/i)?.[1] || 0)
    const minutes = Number(body.duration.match(/(\d+)\s*m/i)?.[1] || 0)
    const total = hours * 60 + minutes
    if (total > 0) return total
  }
  return previous?.durationMinutes || 0
}

function fields(body, previous = {}) {
  const category = asCategory(body)
  const type = body.kind === 'series' || body.type === 'series' ? 'series' : 'movie'
  return {
    title: body.title?.trim() ?? previous.title ?? '',
    description: body.description?.trim() ?? previous.description ?? '',
    releaseYear: Number(body.year ?? body.releaseYear ?? previous.year),
    durationMinutes: durationValue(body, previous),
    type,
    language: body.language ?? previous.language ?? 'Kinyarwanda',
    country: body.country?.trim() ?? previous.country ?? null,
    director: body.director?.trim() ?? previous.director ?? null,
    narrator: body.narrator?.trim() ?? previous.narrator ?? null,
    cast: Array.isArray(body.cast) ? body.cast : typeof body.cast === 'string' ? body.cast.split(',').map((x) => x.trim()).filter(Boolean) : previous.cast ?? [],
    subtitles: Array.isArray(body.subtitles) ? body.subtitles : previous.subtitles ?? (body.language ? [body.language] : []),
    ageRating: body.ageRating ?? previous.ageRating ?? null,
    genres: Array.isArray(body.genres) ? body.genres : previous.genres ?? [],
    category,
    accessType: body.accessType ?? body.access_type ?? previous.accessType ?? 'free',
    featured: body.featured === undefined ? Boolean(previous.featured) : Boolean(body.featured),
    posterUrl: body.poster ?? body.posterUrl ?? previous.poster ?? null,
    posterPublicId: body.posterPublicId ?? previous.posterPublicId ?? null,
    backdropUrl: body.backdrop ?? body.backdropUrl ?? previous.backdrop ?? null,
    backdropPublicId: body.backdropPublicId ?? previous.backdropPublicId ?? null,
    videoUrl: body.videoUrl ?? previous.videoUrl ?? null,
    videoPublicId: body.videoPublicId ?? previous.videoPublicId ?? null,
    trailerUrl: body.trailerUrl ?? previous.trailerUrl ?? null,
    trailerPublicId: body.trailerPublicId ?? previous.trailerPublicId ?? null,
    sourceFile: body.sourceFile ?? previous.sourceFile ?? null,
  }
}

async function queryMovies(where, params, sort, limit, offset) {
  const [countRows] = await pool.execute(`SELECT COUNT(*) AS total FROM movies m WHERE ${where}`, params)
  const [rows] = await pool.execute(
    `SELECT m.* FROM movies m WHERE ${where} ORDER BY ${sort} LIMIT ? OFFSET ?`,
    [...params, limit, offset],
  )
  return { movies: await hydrateMovies(rows), total: Number(countRows[0].total) }
}

export const listPublicMovies = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1)
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 24))
  const where = [publicOnly]
  const params = []
  if (req.query.q) {
    where.push('(m.title LIKE ? OR m.description LIKE ? OR m.director LIKE ? OR m.narrator LIKE ?)')
    const query = `%${String(req.query.q).slice(0, 100)}%`
    params.push(query, query, query, query)
  }
  if (req.query.genre) {
    where.push('EXISTS (SELECT 1 FROM movie_genres mg JOIN genres g ON g.id = mg.genre_id WHERE mg.movie_id = m.id AND g.name = ?)')
    params.push(String(req.query.genre).slice(0, 80))
  }
  if (req.query.language) {
    where.push('m.language = ?')
    params.push(String(req.query.language).slice(0, 80))
  }
  if (req.query.year) {
    where.push('m.release_year = ?')
    params.push(Number(req.query.year))
  }
  if (req.query.accessType) {
    where.push('m.access_type = ?')
    params.push(req.query.accessType)
  }
  if (req.query.category && req.query.category !== 'all') {
    if (req.query.category === 'movie') where.push("m.type = 'movie'")
    else if (req.query.category === 'series') where.push("m.type = 'series'")
    else {
      where.push('EXISTS (SELECT 1 FROM movie_categories mc JOIN categories c ON c.id = mc.category_id WHERE mc.movie_id = m.id AND c.slug = ?)')
      params.push(req.query.category)
    }
  }
  const order = req.query.sort === 'popular'
    ? 'm.views DESC, m.created_at DESC'
    : req.query.sort === 'rating'
      ? 'm.rating DESC, m.created_at DESC'
      : 'm.published_at DESC, m.created_at DESC'
  const result = await queryMovies(where.join(' AND '), params, order, limit, (page - 1) * limit)
  res.json({ data: result.movies, pagination: { page, limit, total: result.total, pages: Math.ceil(result.total / limit) } })
})

export const listLatestMovies = asyncHandler(async (_req, res) => {
  const [rows] = await pool.execute(`SELECT * FROM movies WHERE ${publicOnly} ORDER BY published_at DESC LIMIT 20`)
  res.json({ data: await hydrateMovies(rows) })
})

export const listTrendingMovies = asyncHandler(async (_req, res) => {
  const [rows] = await pool.execute(`SELECT * FROM movies WHERE ${publicOnly} ORDER BY views DESC, rating DESC LIMIT 20`)
  res.json({ data: await hydrateMovies(rows) })
})

export const listCategoryMovies = asyncHandler(async (req, res) => {
  const [rows] = await pool.execute(
    `SELECT m.* FROM movies m JOIN movie_categories mc ON mc.movie_id = m.id JOIN categories c ON c.id = mc.category_id WHERE ${publicOnly} AND c.slug = ? ORDER BY m.published_at DESC LIMIT 50`,
    [req.params.category],
  )
  res.json({ data: await hydrateMovies(rows) })
})

export const getPublicMovie = asyncHandler(async (req, res) => {
  const [rows] = await pool.execute(`SELECT * FROM movies WHERE id = ? AND ${publicOnly} LIMIT 1`, [req.params.id])
  if (!rows[0]) return res.status(404).json({ error: 'Movie not found.' })
  await pool.execute('UPDATE movies SET views = views + 1 WHERE id = ?', [req.params.id])
  const movie = (await hydrateMovies([{ ...rows[0], views: Number(rows[0].views) + 1 }]))[0]
  res.json({ data: movie })
})

export const listAdminMovies = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1)
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 50))
  const where = ['1 = 1']
  const params = []
  if (['published', 'draft'].includes(req.query.status)) {
    where.push('publication_status = ?')
    params.push(req.query.status)
  }
  if (['uploading', 'processing', 'ready', 'failed'].includes(req.query.uploadStatus)) {
    where.push('upload_status = ?')
    params.push(req.query.uploadStatus)
  }
  if (req.query.q) {
    where.push('title LIKE ?')
    params.push(`%${String(req.query.q).slice(0, 100)}%`)
  }
  const result = await queryMovies(where.join(' AND '), params, 'm.created_at DESC', limit, (page - 1) * limit)
  res.json({ data: result.movies, pagination: { page, limit, total: result.total, pages: Math.ceil(result.total / limit) } })
})

export const getAdminMovie = asyncHandler(async (req, res) => {
  const movie = await getMovieById(req.params.id)
  if (!movie) return res.status(404).json({ error: 'Movie not found.' })
  res.json({ data: movie })
})

async function saveMovie(connection, id, item, existing, publicationStatus) {
  const ready = Boolean(item.videoUrl && item.videoPublicId)
  if (publicationStatus === 'published' && (!ready || !item.posterUrl)) {
    const error = new Error('A movie needs an uploaded video and poster before it can be published.')
    error.status = 409
    throw error
  }
  const uploadStatus = ready ? 'ready' : item.videoUrl ? 'processing' : existing?.uploadStatus || 'uploading'
  const publishedAt = publicationStatus === 'published' ? (existing?.publishedAt || new Date()) : null
  const values = [
    item.title, item.description, item.releaseYear, item.durationMinutes, item.type, item.language,
    item.country, item.director, item.narrator, JSON.stringify(item.cast), JSON.stringify(item.subtitles),
    item.ageRating, item.posterUrl, item.posterPublicId, item.backdropUrl, item.backdropPublicId,
    item.videoUrl, item.videoPublicId, item.trailerUrl, item.trailerPublicId,
    item.sourceFile?.name || null, item.sourceFile?.size || null, item.accessType,
    publicationStatus, uploadStatus, item.featured, publishedAt, id,
  ]
  if (existing) {
    await connection.execute(
      `UPDATE movies SET title=?, description=?, release_year=?, duration_minutes=?, type=?, language=?,
       country=?, director=?, narrator=?, cast_json=?, subtitles_json=?, poster_url=?, poster_public_id=?,
       backdrop_url=?, backdrop_public_id=?, video_url=?, video_public_id=?, trailer_url=?, trailer_public_id=?,
       source_file_name=?, source_file_size=?, access_type=?, publication_status=?, upload_status=?,
       is_featured=?, published_at=? WHERE id=?`,
      values,
    )
  } else {
    await connection.execute(
      `INSERT INTO movies (title, description, release_year, duration_minutes, type, language, country, director,
       narrator, cast_json, subtitles_json, poster_url, poster_public_id, backdrop_url, backdrop_public_id,
       video_url, video_public_id, trailer_url, trailer_public_id, source_file_name, source_file_size,
       access_type, publication_status, upload_status, is_featured, published_at, id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      values,
    )
  }
  await replaceRelations(connection, id, item.genres, item.category)
}

export const createMovie = asyncHandler(async (req, res) => {
  if (requestError(res, req)) return
  const id = randomUUID()
  const item = fields(req.body)
  const publication = req.body.publicationStatus === 'published' ? 'published' : 'draft'
  await withTransaction((connection) => saveMovie(connection, id, item, null, publication))
  res.status(201).json({ data: await getMovieById(id) })
})

export const updateMovie = asyncHandler(async (req, res) => {
  if (requestError(res, req)) return
  const existing = await getMovieById(req.params.id)
  if (!existing) return res.status(404).json({ error: 'Movie not found.' })
  const item = fields(req.body, existing)
  const publication = req.body.publicationStatus === 'published' || (req.body.publicationStatus === undefined && existing.published)
    ? 'published'
    : 'draft'
  await withTransaction((connection) => saveMovie(connection, existing.id, item, existing, publication))
  res.json({ data: await getMovieById(existing.id) })
})

export const publishMovie = asyncHandler(async (req, res) => {
  const [result] = await pool.execute(
    `UPDATE movies SET publication_status='published', published_at=COALESCE(published_at, CURRENT_TIMESTAMP)
     WHERE id=? AND upload_status='ready' AND video_url IS NOT NULL AND poster_url IS NOT NULL`,
    [req.params.id],
  )
  if (!result.affectedRows) {
    const movie = await getMovieById(req.params.id)
    if (!movie) return res.status(404).json({ error: 'Movie not found.' })
    return res.status(409).json({ error: 'A movie needs a successfully uploaded video and poster before publishing.' })
  }
  res.json({ data: await getMovieById(req.params.id) })
})

export const unpublishMovie = asyncHandler(async (req, res) => {
  const [result] = await pool.execute("UPDATE movies SET publication_status='draft', published_at=NULL WHERE id=?", [req.params.id])
  if (!result.affectedRows) return res.status(404).json({ error: 'Movie not found.' })
  res.json({ data: await getMovieById(req.params.id) })
})

export const deleteMovie = asyncHandler(async (req, res) => {
  const [rows] = await pool.execute('SELECT * FROM movies WHERE id=? LIMIT 1', [req.params.id])
  if (!rows[0]) return res.status(404).json({ error: 'Movie not found.' })
  const assets = cloudinaryAssets(rows[0])
  await pool.execute('DELETE FROM movies WHERE id=?', [req.params.id])
  const cleanup = []
  if (assets.length) {
    const cloudinary = getCloudinary()
    const results = await Promise.allSettled(assets.map(([publicId, resourceType]) =>
      cloudinary.uploader.destroy(publicId, { resource_type: resourceType, invalidate: true }),
    ))
    results.forEach((result) => {
      if (result.status === 'rejected') cleanup.push(result.reason.message)
      else if (!['ok', 'not found'].includes(result.value.result)) cleanup.push(`Cloudinary returned ${result.value.result}`)
    })
  }
  res.json({ data: { id: req.params.id, deleted: true, cleanupWarnings: cleanup } })
})

export const listGenres = asyncHandler(async (_req, res) => {
  const [rows] = await pool.execute('SELECT id, name FROM genres ORDER BY name')
  res.json({ data: rows })
})

export const listCategories = asyncHandler(async (_req, res) => {
  const [rows] = await pool.execute('SELECT id, name, slug, description FROM categories ORDER BY name')
  res.json({ data: rows })
})
