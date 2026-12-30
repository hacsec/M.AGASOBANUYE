import dotenv from 'dotenv'
import { readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import mysql from 'mysql2/promise'

const here = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.resolve(here, '../.env') })
const connection = await mysql.createConnection({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD || '',
  multipleStatements: false,
  ssl: process.env.DB_SSL?.trim().toLowerCase() !== 'false'
    ? { minVersion: 'TLSv1.2', rejectUnauthorized: true }
    : undefined,
})

try {
  const dbName = process.env.DB_NAME || 'm_agasobanuye'
  if (!/^[a-zA-Z0-9_]+$/.test(dbName)) throw new Error('DB_NAME may contain only letters, numbers, and underscores.')
  await connection.query(`CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci`)
  await connection.changeUser({ database: dbName })
  await connection.execute(
    `CREATE TABLE IF NOT EXISTS schema_migrations (
      migration VARCHAR(190) NOT NULL PRIMARY KEY,
      applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB`,
  )

  const migrationsDir = path.resolve(here, '../database/migrations')
  const migrations = (await readdir(migrationsDir)).filter((name) => name.endsWith('.sql')).sort()
  for (const migration of migrations) {
    const [[applied]] = await connection.execute('SELECT migration FROM schema_migrations WHERE migration=?', [migration])
    if (applied) continue
    const sql = await readFile(path.join(migrationsDir, migration), 'utf8')
    const statements = sql.split(/;\s*(?:\r?\n|$)/).map((text) => text.trim()).filter(Boolean)
    await connection.beginTransaction()
    try {
      for (const statement of statements) await connection.query(statement)
      await connection.execute('INSERT INTO schema_migrations (migration) VALUES (?)', [migration])
      await connection.commit()
      console.log(`Applied ${migration}`)
    } catch (error) {
      await connection.rollback()
      throw error
    }
  }
  console.log(`Database ${dbName} is initialized. Existing rows were not dropped.`)
} finally {
  await connection.end()
}
