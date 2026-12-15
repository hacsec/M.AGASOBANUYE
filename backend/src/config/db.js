
import mysql from 'mysql2/promise'
import dotenv from 'dotenv'

dotenv.config()

const required = ['DB_HOST', 'DB_USER', 'DB_PASSWORD', 'DB_NAME']

for (const name of required) {
  if (!process.env[name]) {
    throw new Error(`Missing required environment variable: ${name}`)
  }
}

const useTls = process.env.DB_SSL?.toLowerCase() !== 'false'

export const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  ssl: useTls ? { minVersion: 'TLSv1.2', rejectUnauthorized: true } : undefined,
  waitForConnections: true,
  connectionLimit: Number(process.env.DB_CONNECTION_LIMIT || 10),
  queueLimit: 0,
  enableKeepAlive: true,
  decimalNumbers: true,
})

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
      console.error('Database transaction rollback failed:', rollbackError)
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
