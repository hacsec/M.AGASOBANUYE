import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import rateLimit from 'express-rate-limit'
import { readQuery } from './config/db.js'
import authRoutes from './routes/authRoutes.js'
import userRoutes from './routes/userRoutes.js'
import movieRoutes from './routes/movieRoutes.js'
import adminRoutes from './routes/adminRoutes.js'
import uploadRoutes from './routes/uploadRoutes.js'
import genreRoutes from './routes/genreRoutes.js'
import categoryRoutes from './routes/categoryRoutes.js'
import favoriteRoutes from './routes/favoriteRoutes.js'
import reviewRoutes from './routes/reviewRoutes.js'
import watchHistoryRoutes from './routes/watchHistoryRoutes.js'
import subscriptionRoutes from './routes/subscriptionRoutes.js'
import paymentRoutes from './routes/paymentRoutes.js'
import { errorHandler, notFound } from './middleware/errorMiddleware.js'

const app = express()
const configuredOrigins = (process.env.CLIENT_ORIGIN || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)
  .map((origin) => {
    try {
      return new URL(origin.includes('://') ? origin : `https://${origin}`).origin
    } catch {
      return origin.replace(/\/+$/, '')
    }
  })
const origins = new Set([
  ...configuredOrigins,
  'https://m-agasobanuye.vercel.app',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
])

if (process.env.NODE_ENV === 'production' && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)) {
  throw new Error('Production requires a JWT_SECRET with at least 32 characters.')
}

app.disable('x-powered-by')
app.set('trust proxy', process.env.NODE_ENV === 'production' ? 1 : false)
app.use(helmet())
app.use(cors({
  origin(origin, callback) {
    if (!origin || origins.has(origin)) return callback(null, true)
    const error = new Error('Origin is not allowed by CORS.')
    error.status = 403
    callback(error)
  },
  credentials: false,
}))
app.use(express.json({ limit: '1mb' }))
app.use(express.urlencoded({ extended: false, limit: '1mb' }))

app.get('/api/health/live', (_req, res) => {
  res.json({ status: 'ok', api: 'ok' })
})

app.get('/api/health', async (_req, res) => {
  const startedAt = performance.now()
  try {
    await readQuery('SELECT 1')
    res.json({
      status: 'ok',
      api: 'ok',
      database: 'connected',
      databaseResponseTimeMs: Math.round(performance.now() - startedAt),
      environment: process.env.NODE_ENV || 'development',
    })
  } catch (error) {
    console.error(`Database health check failed (${error?.code || 'unknown'}).`)
    res.status(503).json({
      status: 'degraded',
      api: 'ok',
      database: 'disconnected',
      databaseResponseTimeMs: Math.round(performance.now() - startedAt),
      environment: process.env.NODE_ENV || 'development',
      error: 'Database connection is unavailable.',
    })
  }
})

app.use('/api', rateLimit({
  windowMs: 60 * 1000,
  limit: 300,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
}))
app.use('/api/auth', authRoutes)
app.use('/api/users', userRoutes)
app.use('/api/movies', movieRoutes)
app.use('/api/genres', genreRoutes)
app.use('/api/categories', categoryRoutes)
app.use('/api/favorites', favoriteRoutes)
app.use('/api/reviews', reviewRoutes)
app.use('/api/watch-history', watchHistoryRoutes)
app.use('/api/subscriptions', subscriptionRoutes)
app.use('/api/payments', paymentRoutes)
app.use('/api/admin', adminRoutes)
app.use('/api/upload', uploadRoutes)
app.use(notFound)
app.use(errorHandler)

export default app
