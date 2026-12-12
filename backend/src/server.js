import 'dotenv/config'
import app from './app.js'
import { closePool, pool } from './config/db.js'

const port = Number(process.env.PORT || 4000)

try {
  await pool.query('SELECT 1')
  const server = app.listen(port, () => {
    console.log(`M.AGASOBANUYE API listening on port ${port}`)
  })

  const shutdown = (signal) => {
    console.log(`${signal} received; shutting down.`)
    server.close(async (error) => {
      await closePool()
      if (error) {
        console.error(error)
        process.exitCode = 1
      }
    })
  }
  process.once('SIGINT', () => shutdown('SIGINT'))
  process.once('SIGTERM', () => shutdown('SIGTERM'))
} catch (error) {
  console.error('Backend startup failed: database connection is unavailable.', error.message)
  await closePool()
  process.exitCode = 1
}
