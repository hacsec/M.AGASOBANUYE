import { pool } from '../config/db.js'
import { asyncHandler } from '../utils/asyncHandler.js'

export const getUserActivity = asyncHandler(async (req, res) => {
  const [favorites] = await pool.execute(
    `SELECT m.id, m.title, m.poster_url FROM favorites f JOIN movies m ON m.id=f.movie_id
     WHERE f.user_id=? AND m.publication_status='published'
       AND m.video_url IS NOT NULL AND TRIM(m.video_url) <> ''
       AND m.poster_url IS NOT NULL AND TRIM(m.poster_url) <> ''
     ORDER BY f.created_at DESC LIMIT 50`,
    [req.user.id],
  )
  const [history] = await pool.execute(
    `SELECT m.id, m.title, m.poster_url, m.backdrop_url, wh.progress_seconds, wh.completed, wh.updated_at
     FROM watch_history wh JOIN movies m ON m.id=wh.movie_id
     WHERE wh.user_id=? AND m.publication_status='published'
       AND m.video_url IS NOT NULL AND TRIM(m.video_url) <> ''
       AND m.poster_url IS NOT NULL AND TRIM(m.poster_url) <> ''
     ORDER BY wh.updated_at DESC LIMIT 50`,
    [req.user.id],
  )
  const [[subscription]] = await pool.execute(
    `SELECT plan, status, start_date, end_date FROM subscriptions WHERE user_id=? ORDER BY created_at DESC LIMIT 1`,
    [req.user.id],
  )
  res.json({ data: { favorites, watchHistory: history, subscription: subscription || null } })
})
