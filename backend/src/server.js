import 'dotenv/config'
import app from './app.js'
import { closePool, pool } from './config/db.js'

const configuredPort = process.env.PORT?.trim()
const port = configuredPort ? Number(configuredPort) : 4000

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535.')
}

const server = app.listen(port, () => {
  console.log(`M.AGASOBANUYE API listening on port ${port}`)
})

const handleStartupError = (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`Port ${port} is already in use. If it belongs to another application, set PORT in backend/.env to an available port.`)
  } else {
    console.error(`M.AGASOBANUYE API failed to start (${error.code || 'unknown'}): ${error.message}`)
  }
  process.exitCode = 1
  closePool().catch((closeError) => {
    console.error(`Database pool shutdown failed (${closeError?.code || 'unknown'}).`)
  })
}
server.once('error', handleStartupError)
server.once('listening', () => server.off('error', handleStartupError))

pool.query('SELECT 1').then(
  () => console.log('Database connectivity check succeeded.'),
  (error) => console.error(`Database connectivity check failed (${error?.code || 'unknown'}).`),
)

const shutdown = (signal) => {
  console.log(`${signal} received; shutting down.`)
  server.close(async (error) => {
    await closePool()
    if (error) {
      console.error(`HTTP server shutdown failed (${error?.code || 'unknown'}).`)
      process.exitCode = 1
    }
  })
}
process.once('SIGINT', () => shutdown('SIGINT'))
process.once('SIGTERM', () => shutdown('SIGTERM'))
