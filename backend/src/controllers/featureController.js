import { validationResult } from 'express-validator'
import { pool } from '../config/db.js'
import { asyncHandler } from '../utils/asyncHandler.js'

const validationError = (req, res) => {
  const errors = validationResult(req)
  if (errors.isEmpty()) return false
  res.status(422).json({ error: 'Invalid request data.', details: errors.array() })
  return true
}

export const getFavorites = asyncHandler(async (req, res) => {
  const [rows] = await pool.execute(
    `SELECT m.id, m.title, m.release_year AS year, m.poster_url AS poster, m.backdrop_url AS backdrop
     FROM favorites f JOIN movies m ON m.id=f.movie_id
     WHERE f.user_id=? AND m.publication_status='published' AND m.upload_status='ready'
     ORDER BY f.created_at DESC`,
    [req.user.id],
  )
  res.json({ data: rows })
})

export const addFavorite = asyncHandler(async (req, res) => {
  if (validationError(req, res)) return
  const [movies] = await pool.execute(
    `SELECT id FROM movies WHERE id=? AND publication_status='published' AND upload_status='ready'`,
    [req.params.movieId],
  )
  if (!movies[0]) return res.status(404).json({ error: 'Movie not found.' })
  await pool.execute('INSERT IGNORE INTO favorites (user_id, movie_id) VALUES (?, ?)', [req.user.id, req.params.movieId])
  res.status(201).json({ data: { movieId: req.params.movieId, favorite: true } })
})

export const removeFavorite = asyncHandler(async (req, res) => {
  await pool.execute('DELETE FROM favorites WHERE user_id=? AND movie_id=?', [req.user.id, req.params.movieId])
  res.json({ data: { movieId: req.params.movieId, favorite: false } })
})

export const listReviews = asyncHandler(async (req, res) => {
  const [rows] = await pool.execute(
    `SELECT r.id, r.rating, r.comment, r.created_at AS createdAt, u.full_name AS name
     FROM reviews r JOIN users u ON u.id=r.user_id JOIN movies m ON m.id=r.movie_id
     WHERE r.movie_id=? AND m.publication_status='published' AND m.upload_status='ready'
     ORDER BY r.created_at DESC LIMIT 100`,
    [req.params.movieId],
  )
  res.json({ data: rows })
})

export const createReview = asyncHandler(async (req, res) => {
  if (validationError(req, res)) return
  const [movies] = await pool.execute(
    `SELECT id FROM movies WHERE id=? AND publication_status='published' AND upload_status='ready'`,
    [req.params.movieId],
  )
  if (!movies[0]) return res.status(404).json({ error: 'Movie not found.' })
  try {
    const [result] = await pool.execute(
      'INSERT INTO reviews (user_id, movie_id, rating, comment) VALUES (?, ?, ?, ?)',
      [req.user.id, req.params.movieId, req.body.rating, req.body.comment.trim()],
    )
    await pool.execute(
      'UPDATE movies SET rating=(SELECT ROUND(AVG(rating), 1) FROM reviews WHERE movie_id=?) WHERE id=?',
      [req.params.movieId, req.params.movieId],
    )
    res.status(201).json({ data: { id: result.insertId, movieId: req.params.movieId, rating: req.body.rating, comment: req.body.comment.trim() } })
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'You have already reviewed this movie.' })
    throw error
  }
})

export const upsertWatchHistory = asyncHandler(async (req, res) => {
  if (validationError(req, res)) return
  const [movies] = await pool.execute(
    `SELECT id FROM movies WHERE id=? AND publication_status='published' AND upload_status='ready'`,
    [req.params.movieId],
  )
  if (!movies[0]) return res.status(404).json({ error: 'Movie not found.' })
  await pool.execute(
    `INSERT INTO watch_history (user_id, movie_id, progress_seconds, completed)
     VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE
     progress_seconds=VALUES(progress_seconds), completed=VALUES(completed), updated_at=CURRENT_TIMESTAMP`,
    [req.user.id, req.params.movieId, req.body.progressSeconds, Boolean(req.body.completed)],
  )
  res.json({ data: { movieId: req.params.movieId, progressSeconds: req.body.progressSeconds, completed: Boolean(req.body.completed) } })
})

export const getWatchHistory = asyncHandler(async (req, res) => {
  const [rows] = await pool.execute(
    `SELECT m.id, m.title, m.release_year AS year, m.poster_url AS poster, m.backdrop_url AS backdrop,
     m.duration_minutes AS durationMinutes, wh.progress_seconds AS progressSeconds, wh.completed, wh.updated_at AS updatedAt
     FROM watch_history wh JOIN movies m ON m.id=wh.movie_id
     WHERE wh.user_id=? AND m.publication_status='published' AND m.upload_status='ready'
     ORDER BY wh.updated_at DESC LIMIT 50`,
    [req.user.id],
  )
  res.json({ data: rows })
})

export const getSubscriptions = asyncHandler(async (req, res) => {
  const [rows] = await pool.execute(
    'SELECT id, plan, status, start_date AS startDate, end_date AS endDate, created_at AS createdAt FROM subscriptions WHERE user_id=? ORDER BY created_at DESC',
    [req.user.id],
  )
  res.json({ data: rows })
})

export const getPayments = asyncHandler(async (req, res) => {
  const [rows] = await pool.execute(
    'SELECT id, amount, currency, payment_method AS paymentMethod, transaction_reference AS transactionReference, status, created_at AS createdAt FROM payments WHERE user_id=? ORDER BY created_at DESC LIMIT 50',
    [req.user.id],
  )
  res.json({ data: rows })
})
