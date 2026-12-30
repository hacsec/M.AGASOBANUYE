import dotenv from 'dotenv'
import mysql from 'mysql2/promise'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.resolve(here, '../.env') })

const required = ['DB_HOST', 'DB_USER', 'DB_PASSWORD', 'DB_NAME']
for (const name of required) {
  if (!process.env[name]) throw new Error(`Missing required environment variable: ${name}`)
}

const useTls = process.env.DB_SSL?.toLowerCase() !== 'false'
let connection

try {
  connection = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    ssl: useTls ? { minVersion: 'TLSv1.2', rejectUnauthorized: true } : undefined,
  })

  const [[identity]] = await connection.query(
    'SELECT DATABASE() AS database_name, VERSION() AS server_version',
  )
  const [tlsRows] = await connection.query("SHOW STATUS LIKE 'Ssl_cipher'")
  const [tableRows] = await connection.execute(
    'SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_TYPE = ? ORDER BY TABLE_NAME',
    [process.env.DB_NAME, 'BASE TABLE'],
  )
  const tables = tableRows.map(({ TABLE_NAME }) => TABLE_NAME)
  const requiredTables = [
    'users', 'genres', 'categories', 'movies', 'movie_genres', 'movie_categories',
    'favorites', 'reviews', 'watch_history', 'subscriptions', 'payments', 'password_reset_tokens',
  ]
  const result = {
    configuredDatabase: process.env.DB_NAME,
    connectedDatabase: identity.database_name,
    serverVersion: identity.server_version,
    configuredPort: Number(process.env.DB_PORT || 3306),
    tlsConfigured: useTls,
    tlsActive: Boolean(tlsRows[0]?.Value),
    tables,
    missingRequiredTables: requiredTables.filter((table) => !tables.includes(table)),
  }

  result.appliedMigrations = tables.includes('schema_migrations')
    ? (await connection.query('SELECT migration FROM schema_migrations ORDER BY migration'))[0].map(({ migration }) => migration)
    : []

  if (tables.includes('movies')) {
    const [[count]] = await connection.query('SELECT COUNT(*) AS count FROM movies')
    const [smile2] = await connection.execute(
      'SELECT id, title, publication_status, upload_status FROM movies WHERE title LIKE ?',
      ['%SMILE 2%'],
    )
    result.movieCount = Number(count.count)
    result.smile2Matches = smile2
  }

  console.log(JSON.stringify(result, null, 2))
} catch (error) {
  console.error('Database inspection failed:', error.code || error.name)
  process.exitCode = 1
} finally {
  if (connection) await connection.end()
}
