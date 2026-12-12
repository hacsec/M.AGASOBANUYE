import 'dotenv/config'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import mysql from 'mysql2/promise'

const here = path.dirname(fileURLToPath(import.meta.url))
const connection = await mysql.createConnection({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 3306),
  database: process.env.DB_NAME || 'm_agasobanuye',
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD || '',
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: true } : undefined,
})
try {
  const sql = await readFile(path.resolve(here, '../database/seed.sql'), 'utf8')
  for (const statement of sql.split(/;\s*(?:\r?\n|$)/).map((text) => text.trim()).filter(Boolean)) {
    await connection.query(statement)
  }
  console.log('Development genre and category lookups are seeded.')
} finally {
  await connection.end()
}
