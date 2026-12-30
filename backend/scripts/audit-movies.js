import dotenv from 'dotenv'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import mysql from 'mysql2/promise'
import { getCloudinary } from '../src/config/cloudinary.js'

const here = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.resolve(here, '../.env') })

const connection = await mysql.createConnection({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 4000),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD || '',
  ssl: process.env.DB_SSL?.trim().toLowerCase() !== 'false'
    ? { minVersion: 'TLSv1.2', rejectUnauthorized: true }
    : undefined,
})

try {
  let rows
  try {
    ;[rows] = await connection.execute(`
      SELECT id, title, publication_status, upload_status,
             video_url, video_public_id, poster_url, poster_public_id
      FROM movies
    `)
  } catch (error) {
    if (error.code === 'ER_NO_SUCH_TABLE') {
      console.log(JSON.stringify({
        mode: 'read-only',
        inspected: 0,
        inconsistent: 0,
        records: [],
        databaseNote: 'movies table is not present in the configured database.',
      }, null, 2))
      await connection.end()
      process.exit(0)
    }
    throw error
  }

  let cloudinary = null
  try {
    cloudinary = getCloudinary()
  } catch {
    cloudinary = null
  }

  const records = []
  for (const row of rows) {
    const issues = []
    const hasVideo = typeof row.video_url === 'string' && row.video_url.trim() !== ''
    const hasPoster = typeof row.poster_url === 'string' && row.poster_url.trim() !== ''

    if (row.publication_status === 'published' && !hasVideo) issues.push('missing_video_url')
    if (row.publication_status === 'published' && !hasPoster) issues.push('missing_poster_url')
    if (row.publication_status === 'published' && row.upload_status !== 'ready' && hasVideo && hasPoster) {
      issues.push('published_with_non_ready_status')
    }
    if (row.publication_status === 'draft' && row.upload_status === 'ready' && hasVideo && hasPoster) {
      issues.push('draft_with_ready_assets')
    }
    if (row.publication_status !== 'published' && row.upload_status === 'ready' && (!hasVideo || !hasPoster)) {
      issues.push('inconsistent_unpublished_upload_status')
    }

    let assetVerification = 'not_checked'
    if (cloudinary) {
      const assets = [
        [row.video_public_id, 'video'],
        [row.poster_public_id, 'image'],
      ].filter(([publicId]) => publicId)
      if (!assets.length) {
        assetVerification = hasVideo || hasPoster ? 'missing_public_id' : 'no_assets'
      } else {
        const checks = await Promise.allSettled(assets.map(([publicId, resourceType]) =>
          cloudinary.api.resource(publicId, { resource_type: resourceType }),
        ))
        if (checks.every((check) => check.status === 'fulfilled')) assetVerification = 'verified'
        else if (checks.some((check) => check.status === 'fulfilled')) assetVerification = 'partially_verified'
        else assetVerification = 'not_found_or_inaccessible'
      }
    }

    if (issues.length) {
      records.push({
        id: row.id,
        title: row.title,
        publicationStatus: row.publication_status,
        uploadStatus: row.upload_status,
        issues,
        assetVerification,
      })
    }
  }

  console.log(JSON.stringify({
    mode: 'read-only',
    inspected: rows.length,
    inconsistent: records.length,
    records,
  }, null, 2))
} finally {
  await connection.end()
}
