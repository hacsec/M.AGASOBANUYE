import { pool, readQuery } from '../config/db.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { validationResult } from 'express-validator'

export const dashboard = asyncHandler(async (_req, res) => {
  const [[users]] = await readQuery('SELECT COUNT(*) AS count FROM users')
  const [[movies]] = await readQuery('SELECT COUNT(*) AS count FROM movies')
  const [[published]] = await readQuery(
    "SELECT COUNT(*) AS count FROM movies WHERE publication_status='published' AND video_url IS NOT NULL AND TRIM(video_url) <> '' AND poster_url IS NOT NULL AND TRIM(poster_url) <> ''",
  )
  const [[drafts]] = await readQuery("SELECT COUNT(*) AS count FROM movies WHERE publication_status='draft'")
  const [[reviews]] = await readQuery('SELECT COUNT(*) AS count FROM reviews')
  const [[viewsRow]] = await readQuery('SELECT COALESCE(SUM(views), 0) AS total FROM movies')
  const [[subscriptions]] = await readQuery("SELECT COUNT(*) AS count FROM subscriptions WHERE status='active'")
  const [[revenue]] = await readQuery("SELECT COALESCE(SUM(amount), 0) AS total FROM payments WHERE status='completed'")
  const [recentUsers] = await readQuery(
    'SELECT id, full_name AS fullName, email, role, created_at AS createdAt FROM users ORDER BY created_at DESC LIMIT 10',
  )
  const [recentMovies] = await readQuery(
    'SELECT id, title, publication_status AS status, upload_status AS uploadStatus, views, created_at AS createdAt FROM movies ORDER BY created_at DESC LIMIT 10',
  )
  const [recentPayments] = await readQuery(
    `SELECT p.id, p.amount, p.currency, p.status, p.created_at AS createdAt, u.full_name AS fullName, u.email
     FROM payments p JOIN users u ON u.id=p.user_id ORDER BY p.created_at DESC LIMIT 10`,
  )
  res.json({
    data: {
      totals: {
        users: Number(users.count),
        movies: Number(movies.count),
        publishedMovies: Number(published.count),
        draftMovies: Number(drafts.count),
        reviews: Number(reviews.count),
        views: Number(viewsRow.total),
        subscriptions: Number(subscriptions.count),
        revenue: Number(revenue.total),
      },
      recentUsers,
      recentMovies,
      recentTransactions: recentPayments,
    },
  })
})

export const listUsers = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1)
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 50))
  const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) : ''
  const where = q ? 'WHERE LOWER(u.full_name) LIKE LOWER(?) OR LOWER(u.email) LIKE LOWER(?)' : ''
  const params = q ? [`%${q}%`, `%${q}%`] : []

  const [[counter]] = await readQuery(`SELECT COUNT(*) AS total FROM users u ${where}`, params)
  const [rows] = await readQuery(
    `SELECT u.id, u.full_name AS fullName, u.email, u.role, u.profile_image AS profileImage, u.created_at AS createdAt,
       (SELECT s.plan FROM subscriptions s WHERE s.user_id = u.id AND s.status = 'active' ORDER BY s.created_at DESC LIMIT 1) AS plan
     FROM users u ${where}
     ORDER BY u.created_at DESC LIMIT ? OFFSET ?`,
    [...params, limit, (page - 1) * limit],
    pool,
    'query',
  )
  res.json({ data: rows, pagination: { page, limit, total: Number(counter.total), pages: Math.ceil(counter.total / limit) } })
})

export const updateUserRole = asyncHandler(async (req, res) => {
  const errors = validationResult(req)
  if (!errors.isEmpty()) return res.status(422).json({ error: 'Invalid role update request.', details: errors.array() })

  const targetId = req.params.id
  const nextRole = req.body.role
  if (targetId === req.user.id && nextRole !== 'admin') {
    return res.status(409).json({ error: 'You cannot remove your own administrator role.' })
  }

  const [existingRows] = await readQuery('SELECT id, role FROM users WHERE id = ? LIMIT 1', [targetId])
  if (!existingRows[0]) return res.status(404).json({ error: 'User not found.' })

  if (existingRows[0].role === 'admin' && nextRole !== 'admin') {
    const [[adminCount]] = await readQuery("SELECT COUNT(*) AS count FROM users WHERE role = 'admin'")
    if (Number(adminCount.count) <= 1) {
      return res.status(409).json({ error: 'At least one administrator account must remain.' })
    }
  }

  await pool.execute('UPDATE users SET role = ? WHERE id = ?', [nextRole, targetId])
  const [[updated]] = await readQuery(
    'SELECT id, full_name AS fullName, email, role, profile_image AS profileImage, created_at AS createdAt FROM users WHERE id = ? LIMIT 1',
    [targetId],
  )
  res.json({ data: updated })
})

export const createGenre = asyncHandler(async (req, res) => {
  const errors = validationResult(req)
  if (!errors.isEmpty()) return res.status(422).json({ error: 'Enter a valid genre name.' })
  const name = req.body.name.trim()
  try {
    const [result] = await pool.execute('INSERT INTO genres (name) VALUES (?)', [name])
    const [[genre]] = await readQuery('SELECT id, name FROM genres WHERE id = ? LIMIT 1', [result.insertId])
    res.status(201).json({ data: genre })
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'That genre already exists.' })
    throw error
  }
})

export const deleteGenre = asyncHandler(async (req, res) => {
  const errors = validationResult(req)
  if (!errors.isEmpty()) return res.status(422).json({ error: 'Invalid genre ID.' })
  const genreId = Number(req.params.id)
  const [[usage]] = await readQuery('SELECT COUNT(*) AS count FROM movie_genres WHERE genre_id = ?', [genreId])
  if (Number(usage.count) > 0) {
    return res.status(409).json({ error: 'Cannot delete a genre that is still assigned to movies.' })
  }
  const [result] = await pool.execute('DELETE FROM genres WHERE id = ?', [genreId])
  if (!result.affectedRows) return res.status(404).json({ error: 'Genre not found.' })
  res.json({ data: { id: genreId, deleted: true } })
})

export const listAdminReviews = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1)
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 50))
  const [[counter]] = await readQuery('SELECT COUNT(*) AS total FROM reviews')
  const [rows] = await readQuery(
    `SELECT r.id, r.movie_id AS movieId, r.rating, r.comment, r.created_at AS createdAt,
       u.full_name AS userName, u.email AS userEmail, m.title AS movieTitle
     FROM reviews r
     JOIN users u ON u.id = r.user_id
     JOIN movies m ON m.id = r.movie_id
     ORDER BY r.created_at DESC LIMIT ? OFFSET ?`,
    [limit, (page - 1) * limit],
    pool,
    'query',
  )
  res.json({ data: rows, pagination: { page, limit, total: Number(counter.total), pages: Math.ceil(counter.total / limit) } })
})

export const deleteAdminReview = asyncHandler(async (req, res) => {
  const errors = validationResult(req)
  if (!errors.isEmpty()) return res.status(422).json({ error: 'Invalid review ID.' })
  const reviewId = Number(req.params.id)
  const [rows] = await readQuery('SELECT id, movie_id FROM reviews WHERE id = ? LIMIT 1', [reviewId])
  if (!rows[0]) return res.status(404).json({ error: 'Review not found.' })
  const movieId = rows[0].movie_id
  await pool.execute('DELETE FROM reviews WHERE id = ?', [reviewId])
  await pool.execute(
    'UPDATE movies SET rating = COALESCE((SELECT ROUND(AVG(rating), 1) FROM reviews WHERE movie_id = ?), 0) WHERE id = ?',
    [movieId, movieId],
  )
  res.json({ data: { id: reviewId, deleted: true } })
})
