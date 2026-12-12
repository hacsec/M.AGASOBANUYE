import { pool } from '../config/db.js'
import { asyncHandler } from '../utils/asyncHandler.js'

export const dashboard = asyncHandler(async (_req, res) => {
  const [[users]] = await pool.execute('SELECT COUNT(*) AS count FROM users')
  const [[movies]] = await pool.execute('SELECT COUNT(*) AS count FROM movies')
  const [[published]] = await pool.execute("SELECT COUNT(*) AS count FROM movies WHERE publication_status='published' AND upload_status='ready'")
  const [[drafts]] = await pool.execute("SELECT COUNT(*) AS count FROM movies WHERE publication_status='draft'")
  const [[subscriptions]] = await pool.execute("SELECT COUNT(*) AS count FROM subscriptions WHERE status='active'")
  const [[revenue]] = await pool.execute("SELECT COALESCE(SUM(amount),0) AS total FROM payments WHERE status='completed'")
  const [recentUsers] = await pool.execute('SELECT id, full_name AS fullName, email, role, created_at AS createdAt FROM users ORDER BY created_at DESC LIMIT 10')
  const [recentMovies] = await pool.execute('SELECT id, title, publication_status AS status, created_at AS createdAt FROM movies ORDER BY created_at DESC LIMIT 10')
  const [recentPayments] = await pool.execute(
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
  const [[counter]] = await pool.execute('SELECT COUNT(*) AS total FROM users')
  const [rows] = await pool.execute(
    'SELECT id, full_name AS fullName, email, role, profile_image AS profileImage, created_at AS createdAt FROM users ORDER BY created_at DESC LIMIT ? OFFSET ?',
    [limit, (page - 1) * limit],
  )
  res.json({ data: rows, pagination: { page, limit, total: Number(counter.total), pages: Math.ceil(counter.total / limit) } })
})
