import assert from 'node:assert/strict'
import { after, afterEach, before, mock, test } from 'node:test'
import { once } from 'node:events'
import { readdir, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import jwt from 'jsonwebtoken'
import { v2 as cloudinary } from 'cloudinary'

const adminId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const uploadDirectory = path.join(os.tmpdir(), `m-agasobanuye-persistence-tests-${process.pid}`)
const movieInsertColumns = [
  'title', 'description', 'release_year', 'duration_minutes', 'type', 'language', 'country', 'director',
  'narrator', 'cast_json', 'subtitles_json', 'age_rating', 'poster_url', 'poster_public_id', 'backdrop_url',
  'backdrop_public_id', 'video_url', 'video_public_id', 'trailer_url', 'trailer_public_id', 'source_file_name',
  'source_file_size', 'access_type', 'publication_status', 'upload_status', 'is_featured', 'published_at', 'id',
]

process.env.NODE_ENV = 'test'
process.env.DB_HOST = '127.0.0.1'
process.env.DB_PORT = '3306'
process.env.DB_NAME = 'persistence_test'
process.env.DB_USER = 'persistence_test'
process.env.DB_PASSWORD = 'persistence-test-only'
process.env.DB_SSL = 'false'
process.env.JWT_SECRET = 'persistence-test-only-secret-not-for-production'
process.env.UPLOAD_TMP_DIR = uploadDirectory
process.env.CLOUDINARY_VIDEO_MAX_BYTES = '1048576'
process.env.CLOUDINARY_IMAGE_MAX_BYTES = '1048576'
process.env.CLOUDINARY_CLOUD_NAME = ''
process.env.CLOUDINARY_API_KEY = ''
process.env.CLOUDINARY_API_SECRET = ''

const [{ default: app }, { pool }] = await Promise.all([
  import('../src/app.js'),
  import('../src/config/db.js'),
])

const committedMovies = new Map()
const committedRelations = new Map()
const transactions = []
const transactionOptions = { failure: null }
const testUser = {
  id: adminId,
  full_name: 'Persistence Test Admin',
  email: 'persistence-admin@example.invalid',
  role: 'admin',
  profile_image: null,
  created_at: new Date('2025-01-01T00:00:00.000Z'),
}

let server
let baseUrl

function isPublic(movie) {
  return movie.publication_status === 'published'
    && typeof movie.video_url === 'string'
    && movie.video_url.trim() !== ''
    && typeof movie.poster_url === 'string'
    && movie.poster_url.trim() !== ''
}

function allMovies() {
  return [...committedMovies.values()]
}

function parseMovieInsert(sql, values) {
  const match = sql.match(/INSERT INTO movies\s*\(([\s\S]*?)\)\s*VALUES/i)
  if (!match) throw new Error('Mock received a malformed movie INSERT.')
  const columns = match[1].split(',').map((column) => column.trim())
  const row = Object.fromEntries(columns.map((column, index) => [column, values[index]]))
  Object.assign(row, {
    rating: 0,
    views: 0,
    failure_reason: null,
    created_at: new Date('2025-01-01T00:00:00.000Z'),
    updated_at: new Date('2025-01-01T00:00:00.000Z'),
  })
  return { row, columns }
}

function makeConnection() {
  const transaction = {
    events: [],
    stagedMovie: null,
    genres: [],
    category: null,
    currentGenre: null,
    insertSql: null,
    insertValues: null,
    insertColumns: null,
  }
  transactions.push(transaction)

  return {
    transaction,
    async beginTransaction() {
      transaction.events.push('begin')
    },
    async execute(sql, values = []) {
      const statement = String(sql).replace(/\s+/g, ' ').trim()

      if (statement.startsWith('SELECT id FROM movies WHERE source_file_name = ?')) {
        const duplicate = allMovies().find((movie) =>
          movie.source_file_name === values[0]
          && Number(movie.source_file_size) === Number(values[1])
          && movie.id !== values[2],
        )
        return [duplicate ? [{ id: duplicate.id }] : [], []]
      }

      if (statement.startsWith('INSERT INTO movies')) {
        transaction.events.push('insert-movie')
        transaction.insertSql = statement
        transaction.insertValues = values
        const parsed = parseMovieInsert(statement, values)
        transaction.insertColumns = parsed.columns
        if (transactionOptions.failure === 'movie-insert') throw new Error('Mock movie insert failure.')
        transaction.stagedMovie = parsed.row
        return [{ affectedRows: 1 }, []]
      }

      if (statement.startsWith('DELETE FROM movie_genres')) {
        transaction.genres = []
        return [{ affectedRows: 0 }, []]
      }
      if (statement.startsWith('DELETE FROM movie_categories')) {
        transaction.category = null
        return [{ affectedRows: 0 }, []]
      }
      if (statement.startsWith('INSERT INTO genres')) {
        transaction.currentGenre = values[0]
        return [{ affectedRows: 1, insertId: 1 }, []]
      }
      if (statement.startsWith('SELECT id FROM genres WHERE name = ?')) {
        return [[{ id: 1 }], []]
      }
      if (statement.startsWith('INSERT INTO movie_genres')) {
        if (transactionOptions.failure === 'relation-insert') throw new Error('Mock relation insert failure.')
        transaction.genres.push(transaction.currentGenre)
        return [{ affectedRows: 1 }, []]
      }
      if (statement.startsWith('INSERT INTO categories')) {
        transaction.category = values[1]
        return [{ affectedRows: 1, insertId: 1 }, []]
      }
      if (statement.startsWith('SELECT id FROM categories WHERE slug = ?')) {
        return [[{ id: 1 }], []]
      }
      if (statement.startsWith('INSERT INTO movie_categories')) {
        return [{ affectedRows: 1 }, []]
      }
      if (statement.startsWith('SELECT * FROM movies WHERE id = ? LIMIT 1')) {
        const movie = transaction.stagedMovie?.id === values[0]
          ? transaction.stagedMovie
          : committedMovies.get(values[0])
        transaction.events.push('read-movie')
        return [movie ? [movie] : [], []]
      }
      if (statement.startsWith('SELECT mg.movie_id, g.name FROM movie_genres')) {
        const id = values[0]
        const names = transaction.stagedMovie?.id === id
          ? transaction.genres
          : committedRelations.get(id)?.genres ?? []
        return [names.map((name) => ({ movie_id: id, name })), []]
      }
      if (statement.startsWith('SELECT mc.movie_id, c.slug FROM movie_categories')) {
        const id = values[0]
        const category = transaction.stagedMovie?.id === id
          ? transaction.category
          : committedRelations.get(id)?.category
        return [category ? [{ movie_id: id, slug: category }] : [], []]
      }

      throw new Error('Unexpected mocked transaction query.')
    },
    async commit() {
      if (transactionOptions.failure === 'commit') throw new Error('Mock transaction commit failure.')
      if (transaction.stagedMovie) {
        committedMovies.set(transaction.stagedMovie.id, transaction.stagedMovie)
        committedRelations.set(transaction.stagedMovie.id, {
          genres: [...transaction.genres],
          category: transaction.category,
        })
      }
      transaction.events.push('commit')
    },
    async rollback() {
      transaction.stagedMovie = null
      transaction.events.push('rollback')
    },
    release() {
      transaction.events.push('release')
    },
  }
}

mock.method(pool, 'getConnection', async () => makeConnection())
mock.method(pool, 'query', async (sql, values = []) => {
  const statement = String(sql).replace(/\s+/g, ' ').trim()
  if (statement === 'SELECT 1') return [[{ 1: 1 }], []]
  if (statement.startsWith('SELECT m.* FROM movies m WHERE')) {
    const movies = allMovies().filter(isPublic)
    const limit = Number(values.at(-2))
    const offset = Number(values.at(-1))
    return [movies.slice(offset, offset + limit), []]
  }
  throw new Error('Unexpected mocked pooled query.')
})
mock.method(pool, 'execute', async (sql, values = []) => {
  const statement = String(sql).replace(/\s+/g, ' ').trim()
  if (statement.startsWith('SELECT id, full_name, email, role, profile_image, created_at FROM users WHERE id = ?')) {
    return [values[0] === adminId ? [testUser] : [], []]
  }
  if (statement.startsWith('SELECT COUNT(*) AS total FROM movies m WHERE')) {
    return [[{ total: allMovies().filter(isPublic).length }], []]
  }
  if (statement.startsWith('SELECT mg.movie_id, g.name FROM movie_genres')) {
    const ids = values
    return [ids.flatMap((id) => (committedRelations.get(id)?.genres ?? []).map((name) => ({ movie_id: id, name }))), []]
  }
  if (statement.startsWith('SELECT mc.movie_id, c.slug FROM movie_categories')) {
    const ids = values
    return [ids.flatMap((id) => {
      const category = committedRelations.get(id)?.category
      return category ? [{ movie_id: id, slug: category }] : []
    }), []]
  }
  if (statement.startsWith('SELECT * FROM movies WHERE id = ? AND')) {
    const movie = committedMovies.get(values[0])
    return [movie && isPublic(movie) ? [movie] : [], []]
  }
  if (statement.startsWith('UPDATE movies SET views = views + 1')) return [{ affectedRows: 1 }, []]
  throw new Error('Unexpected mocked pooled execution.')
})

function adminToken() {
  return jwt.sign({ sub: adminId }, process.env.JWT_SECRET, {
    issuer: 'm-agasobanuye-api',
    audience: 'm-agasobanuye-client',
    expiresIn: '5m',
  })
}

function adminHeaders(extra = {}) {
  return { authorization: `Bearer ${adminToken()}`, ...extra }
}

function moviePayload(assets = {}, sourceName = 'movie-upload.mp4', sourceSize = 1024) {
  return {
    title: 'Persistence Test Movie',
    description: 'A sufficiently long description for the persistence test movie.',
    year: 2025,
    durationMinutes: 100,
    kind: 'movie',
    region: 'african',
    language: 'English',
    country: 'Rwanda',
    director: 'Test Director',
    cast: ['Test Actor'],
    subtitles: ['English'],
    ageRating: '13+',
    genres: ['Drama'],
    accessType: 'free',
    featured: false,
    publicationStatus: 'published',
    poster: assets.posterUrl ?? 'https://res.cloudinary.com/test-cloud/image/upload/poster.webp',
    posterPublicId: assets.posterPublicId ?? 'm-agasobanuye/posters/test-poster',
    backdrop: assets.backdropUrl ?? 'https://res.cloudinary.com/test-cloud/image/upload/banner.webp',
    backdropPublicId: assets.backdropPublicId ?? 'm-agasobanuye/banners/test-banner',
    videoUrl: assets.videoUrl ?? 'https://res.cloudinary.com/test-cloud/video/upload/movie.mp4',
    videoPublicId: assets.videoPublicId ?? 'm-agasobanuye/videos/test-movie',
    sourceFile: { name: sourceName, size: sourceSize },
  }
}

async function postMovie(body) {
  return fetch(`${baseUrl}/api/admin/movies`, {
    method: 'POST',
    headers: adminHeaders({ 'content-type': 'application/json' }),
    body: JSON.stringify(body),
  })
}

async function uploadAsset(kind, filename, contentType) {
  const form = new FormData()
  form.append('file', new Blob(['mock media bytes'], { type: contentType }), filename)
  const response = await fetch(`${baseUrl}/api/upload?kind=${kind}`, {
    method: 'POST',
    headers: adminHeaders(),
    body: form,
  })
  return { response, body: await response.json() }
}

function setMockCloudinaryConfig() {
  const names = ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET']
  const previous = Object.fromEntries(names.map((name) => [name, process.env[name]]))
  process.env.CLOUDINARY_CLOUD_NAME = 'test-cloud'
  process.env.CLOUDINARY_API_KEY = 'test-api-key'
  process.env.CLOUDINARY_API_SECRET = 'test-api-secret'
  return () => names.forEach((name) => {
    if (previous[name] === undefined) delete process.env[name]
    else process.env[name] = previous[name]
  })
}

function mockCloudinarySuccess(t) {
  const imageUpload = t.mock.method(cloudinary.uploader, 'upload', async (_filePath, options) => ({
    secure_url: `https://res.cloudinary.com/test-cloud/image/upload/${options.folder}/asset.webp`,
    public_id: `${options.folder}/asset`,
    resource_type: 'image',
    format: 'webp',
    bytes: 16,
  }))
  const videoUpload = t.mock.method(cloudinary.uploader, 'upload_large', async (_filePath, options) => ({
    secure_url: `https://res.cloudinary.com/test-cloud/video/upload/${options.folder}/asset.mp4`,
    public_id: `${options.folder}/asset`,
    resource_type: 'video',
    format: 'mp4',
    bytes: 32,
    duration: 100,
  }))
  return { imageUpload, videoUpload }
}

before(async () => {
  server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  baseUrl = `http://127.0.0.1:${server.address().port}`
})

afterEach(() => {
  committedMovies.clear()
  committedRelations.clear()
  transactionOptions.failure = null
})

after(async () => {
  if (server) {
    const closed = once(server, 'close')
    server.close()
    server.closeAllConnections()
    await closed
  }
  mock.restoreAll()
  await pool.end()
  await rm(uploadDirectory, { recursive: true, force: true })
})

test('Cloudinary video and images persist in TiDB and a published movie is public', async (t) => {
  const restoreCloudinaryEnv = setMockCloudinaryConfig()
  try {
    const cloud = mockCloudinarySuccess(t)
    const poster = await uploadAsset('poster', 'poster.webp', 'image/webp')
    const banner = await uploadAsset('banner', 'banner.webp', 'image/webp')
    const video = await uploadAsset('video', 'movie.mp4', 'video/mp4')

    for (const result of [poster, banner, video]) {
      assert.equal(result.response.status, 201)
      assert.ok(result.body.data.url.startsWith('https://res.cloudinary.com/'))
      assert.ok(result.body.data.publicId.startsWith('m-agasobanuye/'))
      assert.equal(result.body.data.url.includes(uploadDirectory), false)
    }
    assert.equal(poster.body.data.resourceType, 'image')
    assert.equal(banner.body.data.resourceType, 'image')
    assert.equal(video.body.data.resourceType, 'video')
    assert.equal(cloud.imageUpload.mock.callCount(), 2)
    assert.equal(cloud.videoUpload.mock.callCount(), 1)

    const payload = moviePayload({
      posterUrl: poster.body.data.url,
      posterPublicId: poster.body.data.publicId,
      backdropUrl: banner.body.data.url,
      backdropPublicId: banner.body.data.publicId,
      videoUrl: video.body.data.url,
      videoPublicId: video.body.data.publicId,
    })
    const createResponse = await postMovie(payload)
    const createBody = await createResponse.json()

    assert.equal(createResponse.status, 201)
    assert.ok(createBody.data.id)
    assert.equal(createBody.data.published, true)
    assert.equal(createBody.data.uploadStatus, 'ready')
    assert.equal(createBody.data.poster, poster.body.data.url)
    assert.equal(createBody.data.backdrop, banner.body.data.url)
    assert.equal(createBody.data.videoUrl, video.body.data.url)
    assert.ok(committedMovies.has(createBody.data.id), 'the record must be committed before 201 is returned')

    const transaction = transactions.at(-1)
    assert.ok(transaction.events.indexOf('commit') > transaction.events.indexOf('read-movie'))
    assert.equal(transaction.events.includes('rollback'), false)
    assert.deepEqual(transaction.insertColumns, movieInsertColumns)
    assert.equal((transaction.insertSql.match(/\?/g) ?? []).length, transaction.insertValues.length)
    assert.equal(transaction.insertValues[movieInsertColumns.indexOf('poster_url')], poster.body.data.url)
    assert.equal(transaction.insertValues[movieInsertColumns.indexOf('video_url')], video.body.data.url)
    assert.equal(transaction.insertValues[movieInsertColumns.indexOf('publication_status')], 'published')

    const catalogResponse = await fetch(`${baseUrl}/api/movies`)
    const catalogBody = await catalogResponse.json()
    assert.equal(catalogResponse.status, 200)
    assert.ok(catalogBody.data.some((movie) => movie.id === createBody.data.id))

    const detailResponse = await fetch(`${baseUrl}/api/movies/${createBody.data.id}`)
    const detailBody = await detailResponse.json()
    assert.equal(detailResponse.status, 200)
    assert.equal(detailBody.data.videoUrl, video.body.data.url)
  } finally {
    restoreCloudinaryEnv()
  }
})

test('missing required movie fields are rejected before opening a transaction', async () => {
  const transactionCount = transactions.length
  const response = await postMovie({})
  const body = await response.json()

  assert.equal(response.status, 422)
  assert.equal(body.error, 'Invalid movie data.')
  assert.equal(transactions.length, transactionCount)
})

test('movies cannot be published with invalid media URLs', async () => {
  const transactionCount = transactions.length
  const payload = moviePayload()
  delete payload.poster
  payload.posterUrl = 'file:///tmp/poster.jpg'
  const response = await postMovie(payload)
  const body = await response.json()

  assert.equal(response.status, 409)
  assert.match(body.error, /uploaded video and poster/)
  assert.equal(transactions.length, transactionCount + 1)
  assert.ok(transactions.at(-1).events.includes('rollback'))
  assert.equal(transactions.at(-1).events.includes('commit'), false)
})

test('Cloudinary upload failure returns an error and does not start movie persistence', async (t) => {
  const restoreCloudinaryEnv = setMockCloudinaryConfig()
  const errorLog = t.mock.method(console, 'error', () => {})
  const transactionCount = transactions.length
  try {
    const upload = t.mock.method(cloudinary.uploader, 'upload_large', async () => {
      throw new Error('Mock Cloudinary failure.')
    })
    const result = await uploadAsset('video', 'failed.mp4', 'video/mp4')

    assert.equal(upload.mock.callCount(), 1)
    assert.equal(result.response.status, 502)
    assert.equal(result.body.error, 'Cloudinary could not store the uploaded media. Check the backend media-storage configuration and retry.')
    assert.equal(transactions.length, transactionCount)
    assert.equal(errorLog.mock.callCount(), 1)
    assert.deepEqual(await readdir(uploadDirectory), [])
  } finally {
    restoreCloudinaryEnv()
  }
})

test('invalid Cloudinary upload metadata is rejected and the orphaned asset is removed', async (t) => {
  const restoreCloudinaryEnv = setMockCloudinaryConfig()
  try {
    t.mock.method(cloudinary.uploader, 'upload_large', async () => ({
      secure_url: 'https://res.cloudinary.com/test-cloud/image/upload/asset.webp',
      public_id: 'm-agasobanuye/videos/asset',
      resource_type: 'image',
    }))
    const destroy = t.mock.method(cloudinary.uploader, 'destroy', async () => ({ result: 'ok' }))
    const result = await uploadAsset('video', 'invalid-response.mp4', 'video/mp4')

    assert.equal(result.response.status, 502)
    assert.match(result.body.error, /could not store/)
    assert.equal(destroy.mock.callCount(), 1)
    assert.deepEqual(await readdir(uploadDirectory), [])
  } finally {
    restoreCloudinaryEnv()
  }
})

test('database insert failure after Cloudinary uploads rolls back and permits asset cleanup', async (t) => {
  const restoreCloudinaryEnv = setMockCloudinaryConfig()
  const errorLog = t.mock.method(console, 'error', () => {})
  try {
    const cloud = mockCloudinarySuccess(t)
    const destroy = t.mock.method(cloudinary.uploader, 'destroy', async () => ({ result: 'ok' }))
    const poster = await uploadAsset('poster', 'rollback.webp', 'image/webp')
    const video = await uploadAsset('video', 'rollback.mp4', 'video/mp4')
    assert.equal(poster.response.status, 201)
    assert.equal(video.response.status, 201)

    transactionOptions.failure = 'movie-insert'
    const response = await postMovie(moviePayload({
      posterUrl: poster.body.data.url,
      posterPublicId: poster.body.data.publicId,
      videoUrl: video.body.data.url,
      videoPublicId: video.body.data.publicId,
    }, 'rollback.mp4', 32))
    const body = await response.json()
    const transaction = transactions.at(-1)

    assert.equal(response.status, 500)
    assert.equal(body.error, 'An unexpected server error occurred.')
    assert.ok(transaction.events.includes('rollback'))
    assert.ok(transaction.events.includes('release'))
    assert.equal(transaction.events.includes('commit'), false)
    assert.equal(committedMovies.size, 0)
    assert.equal(errorLog.mock.callCount(), 1)

    for (const asset of [poster.body.data, video.body.data]) {
      const cleanup = await fetch(`${baseUrl}/api/upload`, {
        method: 'DELETE',
        headers: adminHeaders({ 'content-type': 'application/json' }),
        body: JSON.stringify({ publicId: asset.publicId, resourceType: asset.resourceType }),
      })
      assert.equal(cleanup.status, 200)
    }
    assert.equal(destroy.mock.callCount(), 2)
    assert.equal(cloud.imageUpload.mock.callCount(), 1)
    assert.equal(cloud.videoUpload.mock.callCount(), 1)
  } finally {
    transactionOptions.failure = null
    restoreCloudinaryEnv()
  }
})

test('a relation write failure rolls back a staged movie before it can persist', async (t) => {
  const errorLog = t.mock.method(console, 'error', () => {})
  transactionOptions.failure = 'relation-insert'

  const response = await postMovie(moviePayload({}, 'relation-failure.mp4', 2048))
  const body = await response.json()
  const transaction = transactions.at(-1)

  assert.equal(response.status, 500)
  assert.equal(body.error, 'An unexpected server error occurred.')
  assert.ok(transaction.events.includes('insert-movie'))
  assert.ok(transaction.events.includes('rollback'))
  assert.equal(transaction.events.includes('commit'), false)
  assert.equal(committedMovies.size, 0)
  assert.equal(errorLog.mock.callCount(), 1)
})

test('duplicate source files are rejected without a second movie insert', async () => {
  const duplicateId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
  committedMovies.set(duplicateId, {
    id: duplicateId,
    source_file_name: 'duplicate-source.mp4',
    source_file_size: 4096,
  })
  const response = await postMovie(moviePayload({}, 'duplicate-source.mp4', 4096))
  const body = await response.json()
  const transaction = transactions.at(-1)

  assert.equal(response.status, 409)
  assert.match(body.error, /already been uploaded/)
  assert.equal(transaction.events.includes('insert-movie'), false)
  assert.ok(transaction.events.includes('rollback'))
  assert.equal(committedMovies.size, 1)
})
