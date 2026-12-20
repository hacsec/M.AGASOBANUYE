
import mysql from 'mysql2/promise'
import dotenv from 'dotenv'

dotenv.config()

const required = ['DB_HOST', 'DB_USER', 'DB_PASSWORD', 'DB_NAME']

for (const name of required) {
  if (!process.env[name]) {
    throw new Error(`Missing required environment variable: ${name}`)
  }
}

const dbSsl = process.env.DB_SSL?.trim().toLowerCase()
if (dbSsl && !['true', 'false'].includes(dbSsl)) {
  throw new Error('DB_SSL must be set to true or false.')
}

const useTls = dbSsl !== 'false'
if (process.env.DB_HOST.endsWith('.tidbcloud.com') && !useTls) {
  throw new Error('TLS is required for TiDB Cloud connections.')
}

const connectionLimit = Number(process.env.DB_CONNECTION_LIMIT || 10)
const queueLimit = Number(process.env.DB_QUEUE_LIMIT || 100)
const connectTimeout = Number(process.env.DB_CONNECT_TIMEOUT_MS || 10000)

for (const [name, value] of Object.entries({ connectionLimit, queueLimit, connectTimeout })) {
  if (!Number.isInteger(value) || value < (name === 'queueLimit' ? 0 : 1)) {
    throw new Error(`${name} must be a valid positive integer.`)
  }
}

export const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  ssl: useTls ? { minVersion: 'TLSv1.2', rejectUnauthorized: true } : undefined,
  waitForConnections: true,
  connectionLimit,
  connectTimeout,
  queueLimit,
  enableKeepAlive: true,
  decimalNumbers: true,
})

const transientConnectionErrors = new Set([
  'ECONNRESET',
  'ETIMEDOUT',
  'ENOTFOUND',
  'ECONNREFUSED',
  'EHOSTUNREACH',
  'EPIPE',
  'PROTOCOL_CONNECTION_LOST',
  'PROTOCOL_ENQUEUE_AFTER_FATAL_ERROR',
  'PROTOCOL_ENQUEUE_AFTER_QUIT',
  'ER_CON_COUNT_ERROR',
])

export function isTransientConnectionError(error) {
  return transientConnectionErrors.has(error?.code)
}

export async function readQuery(sql, params = [], executor = pool, method = 'execute') {
  if (!/^\s*SELECT\b/i.test(sql)) {
    throw new TypeError('readQuery only accepts SELECT statements.')
  }

  const run = () => executor[method](sql, params)
  if (executor !== pool) return run()

  for (let attempt = 0; ; attempt += 1) {
    try {
      return await run()
    } catch (error) {
      if (attempt > 0 || !isTransientConnectionError(error)) throw error
      await new Promise((resolve) => setTimeout(resolve, 100))
    }
  }
}

export async function withTransaction(work) {
  const connection = await pool.getConnection()
  try {
    await connection.beginTransaction()
    const result = await work(connection)
    await connection.commit()
    return result
  } catch (error) {
    try {
      await connection.rollback()
    } catch (rollbackError) {
      console.error(`Database transaction rollback failed (${rollbackError?.code || 'unknown'}).`)
    }
    throw error
  } finally {
    connection.release()
  }
}

export async function closePool() {
  await pool.end()
}

export default pool
