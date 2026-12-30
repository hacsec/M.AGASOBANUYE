import dotenv from 'dotenv'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import mysql from 'mysql2/promise'

const here = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.resolve(here, '../.env') })
const useTls = process.env.DB_SSL?.trim().toLowerCase() !== 'false'
const connection = await mysql.createConnection({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 3306),
  database: process.env.DB_NAME || 'm_agasobanuye',
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD || '',
  ssl: useTls ? { minVersion: 'TLSv1.2', rejectUnauthorized: true } : undefined,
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
