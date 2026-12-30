import assert from 'node:assert/strict'
import { after, before, mock, test } from 'node:test'
import { once } from 'node:events'
import { readdir, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'

const adminId = '11111111-1111-4111-8111-111111111111'
const userId = '22222222-2222-4222-8222-222222222222'
const movieId = '33333333-3333-4333-8333-333333333333'
const draftId = '44444444-4444-4444-8444-444444444444'
const incompleteId = '55555555-5555-4555-8555-555555555555'
const uploadDirectory = path.join(os.tmpdir(), `m-agasobanuye-api-tests-${process.pid}`)

process.env.NODE_ENV = 'test'
process.env.DB_HOST = '127.0.0.1'
process.env.DB_PORT = '3306'
process.env.DB_NAME = 'api_test'
process.env.DB_USER = 'api_test'
process.env.DB_PASSWORD = 'api-test-only'
process.env.DB_SSL = 'false'
process.env.JWT_SECRET = 'api-test-only-secret-not-for-production'
process.env.CLIENT_ORIGIN = 'https://configured.example/,m-agasobanuye-frontend.onrender.com'
process.env.SMTP_HOST = 'smtp.example.invalid'
process.env.SMTP_PORT = '587'
process.env.SMTP_USER = 'smtp-test-user'
process.env.SMTP_PASSWORD = 'smtp-test-password'
process.env.MAIL_FROM = 'no-reply@example.invalid'
process.env.UPLOAD_TMP_DIR = uploadDirectory
process.env.CLOUDINARY_CLOUD_NAME = ''
process.env.CLOUDINARY_API_KEY = ''
process.env.CLOUDINARY_API_SECRET = ''

const [{ default: app }, { pool }, { buildPublicMovieFilter, deriveUploadStatus }] = await Promise.all([
  import('../src/app.js'),
  import('../src/config/db.js'),
  import('../src/controllers/movieController.js'),
])

const fixtures = [
  {
    id: movieId,
    title: 'SMILE 2',
    description: 'A thriller test fixture',
    release_year: 2024,
    duration_minutes: 127,
    type: 'movie',
    language: 'English',
    country: 'US',
    director: 'Test Director',
    narrator: null,
    cast_json: '["Test Actor"]',
    subtitles_json: '["English"]',
    age_rating: 'R',
    rating: 7.5,
    views: 10,
    poster_url: 'https://example.invalid/poster.jpg',
    poster_public_id: null,
    backdrop_url: null,
    backdrop_public_id: null,
    video_url: 'https://example.invalid/video.mp4',
    video_public_id: null,
    trailer_url: null,
    trailer_public_id: null,
    source_file_name: null,
    source_file_size: null,
    access_type: 'free',
    publication_status: 'published',
    upload_status: 'ready',
    failure_reason: null,
    is_featured: false,
    published_at: '2025-01-02T00:00:00.000Z',
    created_at: '2025-01-01T00:00:00.000Z',
    updated_at: '2025-01-02T00:00:00.000Z',
  },
  {
    id: draftId,
    title: 'Draft Movie',
    description: 'A hidden draft',
    release_year: 2023,
    duration_minutes: 90,
    type: 'movie',
    language: 'English',
    country: null,
    director: null,
    narrator: null,
    cast_json: '[]',
    subtitles_json: '[]',
    age_rating: null,
    rating: 0,
    views: 0,
    poster_url: 'https://example.invalid/draft.jpg',
    poster_public_id: null,
    backdrop_url: null,
    backdrop_public_id: null,
    video_url: 'https://example.invalid/draft.mp4',
    video_public_id: null,
    trailer_url: null,
    trailer_public_id: null,
    source_file_name: null,
    source_file_size: null,
    access_type: 'free',
    publication_status: 'draft',
    upload_status: 'ready',
    failure_reason: null,
    is_featured: false,
    published_at: null,
    created_at: '2025-01-01T00:00:00.000Z',
    updated_at: '2025-01-02T00:00:00.000Z',
  },
  {
    id: incompleteId,
    title: 'Incomplete Movie',
    description: 'A published item without complete assets',
    release_year: 2022,
    duration_minutes: 80,
    type: 'movie',
    language: 'English',
    country: null,
    director: null,
    narrator: null,
    cast_json: '[]',
    subtitles_json: '[]',
    age_rating: null,
    rating: 0,
    views: 0,
    poster_url: null,
    poster_public_id: null,
    backdrop_url: null,
    backdrop_public_id: null,
    video_url: 'https://example.invalid/incomplete.mp4',
    video_public_id: null,
    trailer_url: null,
    trailer_public_id: null,
    source_file_name: null,
    source_file_size: null,
    access_type: 'free',
    publication_status: 'published',
    upload_status: 'processing',
    failure_reason: null,
    is_featured: false,
    published_at: '2025-01-02T00:00:00.000Z',
    created_at: '2025-01-01T00:00:00.000Z',
    updated_at: '2025-01-02T00:00:00.000Z',
  },
]

const testPasswordHash = await bcrypt.hash('valid-password-123', 4)
const users = new Map([
  [adminId, { id: adminId, full_name: 'Test Admin', email: 'admin@example.invalid', role: 'admin', profile_image: null, created_at: '2025-01-01T00:00:00.000Z' }],
  [userId, { id: userId, full_name: 'Test User', email: 'user@example.invalid', role: 'user', profile_image: null, created_at: '2025-01-01T00:00:00.000Z' }],
])
const listQueries = []
let failHealthQuery = false
let failMovieQuery = false
let failAuthQuery = false
let authQueryErrorCode = 'ECONNRESET'
let healthQueryCalls = 0
let server
let baseUrl

function connectionError(code) {
  const error = new Error(`test-only failure ${code}`)
  error.code = code
  return error
}

function isPublic(movie) {
  return movie.publication_status === 'published'
    && typeof movie.video_url === 'string'
    && movie.video_url.trim() !== ''
    && typeof movie.poster_url === 'string'
    && movie.poster_url.trim() !== ''
}

function filteredMovies(sql, params) {
  let index = 0
  let rows = fixtures.filter(isPublic)

  if (sql.includes('LOWER(m.title) LIKE LOWER(?)')) {
    const search = String(params[index] || '').replace(/^%|%$/g, '').toLowerCase()
    index += 7
    rows = rows.filter((movie) => [
      movie.title,
      movie.description,
      movie.director,
      movie.narrator,
      movie.cast_json,
      movie.language,
      movie.country,
    ].some((value) => String(value || '').toLowerCase().includes(search)))
  }
  if (sql.includes('g.name = ?')) {
    const genre = params[index++]
    if (genre !== 'Thriller') rows = []
  }
  if (sql.includes('m.language = ?') && rows.some((movie) => movie.language !== params[index])) {
    rows = rows.filter((movie) => movie.language === params[index])
    index++
  } else if (sql.includes('m.language = ?')) {
    index++
  }
  if (sql.includes('m.release_year = ?')) rows = rows.filter((movie) => movie.release_year === Number(params[index++]))
  if (sql.includes('m.access_type = ?')) rows = rows.filter((movie) => movie.access_type === params[index++])
  if (sql.includes('c.slug = ?')) {
    const category = params[index++]
    if (category !== 'african') rows = []
  }
  if (sql.includes("m.type = 'movie'")) rows = rows.filter((movie) => movie.type === 'movie')
  if (sql.includes("m.type = 'series'")) rows = rows.filter((movie) => movie.type === 'series')
  return rows
}

function tokenFor(id) {
  return jwt.sign({ sub: id }, process.env.JWT_SECRET, {
    issuer: 'm-agasobanuye-api',
    audience: 'm-agasobanuye-client',
    expiresIn: '5m',
  })
}

const adminHeaders = { authorization: `Bearer ${tokenFor(adminId)}` }
const userHeaders = { authorization: `Bearer ${tokenFor(userId)}` }

mock.method(pool, 'query', async (sql, params = []) => {
  const statement = String(sql).replace(/\s+/g, ' ').trim()
  if (statement.startsWith('SELECT m.* FROM movies m WHERE')) {
    if (failMovieQuery) throw connectionError('ECONNRESET')
    listQueries.push({ sql: statement, params })
    const rows = filteredMovies(statement, params)
    const limit = Number(params.at(-2))
    const offset = Number(params.at(-1))
    return [rows.slice(offset, offset + limit), []]
  }
  throw new Error('Unexpected mocked database query')
})

mock.method(pool, 'execute', async (sql, params = []) => {
  const statement = String(sql).replace(/\s+/g, ' ').trim()
  if (statement === 'SELECT 1') {
    healthQueryCalls += 1
    if (failHealthQuery) throw connectionError('ETIMEDOUT')
    return [[{ 1: 1 }], []]
  }
  if (statement.startsWith('SELECT id, full_name, email, role, profile_image, created_at FROM users WHERE id = ? LIMIT 1')) {
    if (failAuthQuery) throw connectionError(authQueryErrorCode)
    const user = users.get(params[0])
    return [user ? [user] : [], []]
  }
  if (statement.startsWith('SELECT * FROM movies WHERE publication_status =')) {
    const rows = fixtures.filter(isPublic)
    if (statement.includes('ORDER BY views DESC')) rows.sort((a, b) => b.views - a.views)
    else rows.sort((a, b) => new Date(b.published_at) - new Date(a.published_at))
    return [rows.slice(0, 20), []]
  }
  if (statement.startsWith('SELECT m.* FROM movies m JOIN movie_categories')) {
    return [fixtures.filter(isPublic), []]
  }
  if (statement.startsWith('SELECT * FROM users WHERE email = ? LIMIT 1')) {
    const user = [...users.values()].find((item) => item.email === params[0])
    return [user ? [{ ...user, password: user.password ?? testPasswordHash }] : [], []]
  }
  if (statement.startsWith('INSERT INTO users')) {
    const [id, fullName, email, password, role] = params
    users.set(id, {
      id,
      full_name: fullName,
      email,
      password,
      role,
      profile_image: null,
      created_at: '2025-01-01T00:00:00.000Z',
    })
    return [{ affectedRows: 1 }, []]
  }
  if (statement.startsWith('SELECT COUNT(*) AS total FROM movies m WHERE')) {
    return [[{ total: filteredMovies(statement, params).length }], []]
  }
  if (statement.startsWith('SELECT mg.movie_id, g.name FROM movie_genres')) {
    return [[{ movie_id: movieId, name: 'Thriller' }], []]
  }
  if (statement.startsWith('SELECT mc.movie_id, c.slug FROM movie_categories')) {
    return [[{ movie_id: movieId, slug: 'african' }], []]
  }
  if (statement.startsWith('SELECT * FROM movies WHERE id = ?')) {
    const movie = fixtures.find((item) => item.id === params[0] && isPublic(item))
    return [movie ? [movie] : [], []]
  }
  if (statement.startsWith('UPDATE movies SET views = views + 1')) {
    return [{ affectedRows: 1 }, []]
  }
  if (statement.startsWith('SELECT id, full_name, email, role, profile_image, created_at FROM users WHERE id = ?')) {
    const user = users.get(params[0])
    return [user ? [user] : [], []]
  }
  throw new Error('Unexpected mocked database execution')
})

before(async () => {
  server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  baseUrl = `http://127.0.0.1:${server.address().port}`
})

after(async () => {
  if (server) {
    server.close()
    server.closeAllConnections()
    await once(server, 'close')
  }
  mock.restoreAll()
  await pool.end()
  await rm(uploadDirectory, { recursive: true, force: true })
})

test('public movie filter builds case-insensitive search and safe filters', () => {
  const { where, params } = buildPublicMovieFilter({
    q: '  SmIlE 2  ',
    genre: 'Thriller',
    language: 'English',
    year: '2024',
    accessType: 'free',
    category: 'african',
  })

  assert.match(where, /LOWER\(m\.title\) LIKE LOWER\(\?\)/)
  assert.match(where, /m\.release_year = \?/)
  assert.match(where, /c\.slug = \?/)
  assert.deepEqual(params, [
    '%SmIlE 2%', '%SmIlE 2%', '%SmIlE 2%', '%SmIlE 2%', '%SmIlE 2%', '%SmIlE 2%', '%SmIlE 2%',
    'Thriller', 'English', 2024, 'free', 'african',
  ])
})

test('movie visibility only includes published movies with both playable assets', async () => {
  const response = await fetch(`${baseUrl}/api/movies`)
  const body = await response.json()

  assert.equal(response.status, 200)
  assert.deepEqual(body.data.map((movie) => movie.title), ['SMILE 2'])
  assert.equal(body.pagination.total, 1)
  assert.equal(body.data[0].genres[0], 'Thriller')
  assert.equal(body.data[0].region, 'african')
})

test('latest and trending movie routes return hydrated published movies', async () => {
  for (const route of ['/api/movies/latest', '/api/movies/trending']) {
    const response = await fetch(`${baseUrl}${route}`)
    const body = await response.json()
    assert.equal(response.status, 200)
    assert.deepEqual(body.data.map((movie) => movie.title), ['SMILE 2'])
    assert.equal(body.data[0].genres[0], 'Thriller')
  }
})

test('movie search supports partial, case-insensitive matching and filters', async () => {
  const partial = await fetch(`${baseUrl}/api/movies?q=mIlE`)
  const partialBody = await partial.json()
  assert.equal(partial.status, 200)
  assert.deepEqual(partialBody.data.map((movie) => movie.title), ['SMILE 2'])

  const filtered = await fetch(`${baseUrl}/api/movies?q=smile&genre=Thriller&language=English&year=2024&accessType=free&category=african`)
  const filteredBody = await filtered.json()
  assert.equal(filtered.status, 200)
  assert.deepEqual(filteredBody.data.map((movie) => movie.title), ['SMILE 2'])

  const query = listQueries.at(-1)
  assert.match(query.sql, /g\.name = \?/)
  assert.match(query.sql, /m\.language = \?/)
  assert.match(query.sql, /m\.release_year = \?/)
  assert.match(query.sql, /m\.access_type = \?/)
  assert.match(query.sql, /c\.slug = \?/)
  assert.ok(query.params.includes('Thriller'))
  assert.ok(query.params.includes('English'))
  assert.ok(query.params.includes(2024))
  assert.ok(query.params.includes('free'))
  assert.ok(query.params.includes('african'))

  const noMatch = await fetch(`${baseUrl}/api/movies?q=missing-title`)
  const noMatchBody = await noMatch.json()
  assert.deepEqual(noMatchBody.data, [])
})

test('movie detail returns public movies and hides invalid, missing, draft, and incomplete items', async () => {
  const found = await fetch(`${baseUrl}/api/movies/${movieId}`)
  assert.equal(found.status, 200)
  assert.equal((await found.json()).data.title, 'SMILE 2')

  for (const id of ['not-a-uuid', '66666666-6666-4666-8666-666666666666', draftId, incompleteId]) {
    const response = await fetch(`${baseUrl}/api/movies/${id}`)
    assert.equal(response.status, 404, `expected ${id} not to be publicly visible`)
  }
})

test('authentication validates input, hashes registrations, and issues tokens for existing accounts', async () => {
  const invalid = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'not-an-email', password: 'valid-password-123' }),
  })
  assert.equal(invalid.status, 400)
  assert.deepEqual(await invalid.json(), { error: 'Invalid login request.' })

  const rejected = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'user@example.invalid', password: 'incorrect-password' }),
  })
  assert.equal(rejected.status, 401)
  assert.equal((await rejected.json()).error, 'Email or password is incorrect.')

  const existingLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'user@example.invalid', password: 'valid-password-123' }),
  })
  assert.equal(existingLogin.status, 200)
  assert.equal((await existingLogin.json()).data.user.id, userId)

  const adminLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'admin@example.invalid', password: 'valid-password-123' }),
  })
  const adminSession = await adminLogin.json()
  assert.equal(adminLogin.status, 200)
  assert.equal(adminSession.data.user.role, 'admin')
  assert.equal(jwt.verify(adminSession.data.token, process.env.JWT_SECRET).role, 'admin')

  const registered = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      fullName: 'New Test User',
      email: 'new-user@example.invalid',
      password: 'new-user-password',
      role: 'admin',
    }),
  })
  const registration = await registered.json()
  assert.equal(registered.status, 201)
  assert.equal(registration.data.user.role, 'user')
  assert.equal('password' in registration.data.user, false)
  const created = [...users.values()].find((user) => user.email === 'new-user@example.invalid')
  assert.notEqual(created.password, 'new-user-password')
  assert.equal(await bcrypt.compare('new-user-password', created.password), true)

  const authenticated = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'new-user@example.invalid', password: 'new-user-password' }),
  })
  const login = await authenticated.json()
  assert.equal(authenticated.status, 200)
  assert.equal(login.data.user.id, registration.data.user.id)
  assert.equal(jwt.verify(login.data.token, process.env.JWT_SECRET).sub, registration.data.user.id)
})

test('admin endpoints reject missing and non-admin authorization', async () => {
  const anonymous = await fetch(`${baseUrl}/api/admin/movies`)
  assert.equal(anonymous.status, 401)

  const regularUser = await fetch(`${baseUrl}/api/admin/movies`, { headers: userHeaders })
  assert.equal(regularUser.status, 403)

  const listing = await fetch(`${baseUrl}/api/admin/movies?page=1&limit=10`, { headers: adminHeaders })
  const listingBody = await listing.json()
  assert.equal(listing.status, 200)
  assert.equal(listingBody.pagination.page, 1)
  assert.equal(listingBody.data[0].title, 'SMILE 2')
})

test('health reports API and database status, including bounded response time', async () => {
  const response = await fetch(`${baseUrl}/api/health`)
  const body = await response.json()
  assert.equal(response.status, 200)
  assert.equal(body.status, 'ok')
  assert.equal(body.api, 'ok')
  assert.equal(body.database, 'connected')
  assert.equal(typeof body.databaseResponseTimeMs, 'number')
  assert.equal(body.environment, 'test')
})

test('health liveness remains available when the database is not checked', async () => {
  const response = await fetch(`${baseUrl}/api/health/live`)
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { status: 'ok', api: 'ok' })
})

test('transient database failures return safe 503 responses without crashing the API', async () => {
  failMovieQuery = true
  try {
    const movieResponse = await fetch(`${baseUrl}/api/movies`)
    const movieBody = await movieResponse.json()
    assert.equal(movieResponse.status, 503)
    assert.deepEqual(movieBody, { error: 'Database connection is unavailable.' })
    assert.equal(JSON.stringify(movieBody).includes('test-only'), false)
  } finally {
    failMovieQuery = false
  }

  for (const code of ['ECONNRESET', 'ENOTFOUND']) {
    failAuthQuery = true
    authQueryErrorCode = code
    try {
      const authResponse = await fetch(`${baseUrl}/api/auth/me`, { headers: userHeaders })
      assert.equal(authResponse.status, 503)
      assert.deepEqual(await authResponse.json(), { error: 'Database connection is unavailable.' })
    } finally {
      failAuthQuery = false
    }
  }
  authQueryErrorCode = 'ECONNRESET'
})

test('CORS allows the deployed frontend, configured origin, localhost, and upload preflight', async () => {
  for (const origin of [
    'https://m-agasobanuye.vercel.app',
    'https://configured.example',
    'https://m-agasobanuye-frontend.onrender.com',
    'http://localhost:5173',
  ]) {
    const response = await fetch(`${baseUrl}/api/health`, { headers: { origin } })
    assert.equal(response.headers.get('access-control-allow-origin'), origin)
  }

  const preflight = await fetch(`${baseUrl}/api/upload?kind=poster`, {
    method: 'OPTIONS',
    headers: {
      origin: 'https://m-agasobanuye.vercel.app',
      'access-control-request-method': 'POST',
      'access-control-request-headers': 'authorization,content-type',
    },
  })
  assert.equal(preflight.status, 204)
  assert.equal(preflight.headers.get('access-control-allow-origin'), 'https://m-agasobanuye.vercel.app')
  assert.match(preflight.headers.get('access-control-allow-methods'), /POST/)
  assert.match(preflight.headers.get('access-control-allow-headers'), /authorization/i)

  const denied = await fetch(`${baseUrl}/api/health`, { headers: { origin: 'https://untrusted.example' } })
  assert.equal(denied.status, 403)
})

test('admin movie validation reports missing required fields before any write', async () => {
  const response = await fetch(`${baseUrl}/api/admin/movies`, {
    method: 'POST',
    headers: { ...adminHeaders, 'content-type': 'application/json' },
    body: JSON.stringify({}),
  })
  const body = await response.json()

  assert.equal(response.status, 422)
  assert.equal(body.error, 'Invalid movie data.')
  const invalidFields = body.details.map(({ path: field }) => field)
  assert.ok(invalidFields.includes('title'))
  assert.ok(invalidFields.includes('description'))
  assert.ok(invalidFields.includes('language'))
  assert.ok(invalidFields.includes('genres'))
})

test('upload endpoints reject invalid kinds, missing files, and unsupported media safely', async (t) => {
  const unauthorized = await fetch(`${baseUrl}/api/upload?kind=poster`, { method: 'POST' })
  assert.equal(unauthorized.status, 401)

  const invalidKind = await fetch(`${baseUrl}/api/upload?kind=unknown`, {
    method: 'POST',
    headers: adminHeaders,
  })
  assert.equal(invalidKind.status, 422)

  const missingFile = await fetch(`${baseUrl}/api/upload?kind=poster`, {
    method: 'POST',
    headers: adminHeaders,
  })
  assert.equal(missingFile.status, 400)

  const form = new FormData()
  form.append('file', new Blob(['not an image'], { type: 'image/svg+xml' }), 'vector.svg')
  const unsupported = await fetch(`${baseUrl}/api/upload?kind=poster`, {
    method: 'POST',
    headers: adminHeaders,
    body: form,
  })
  assert.equal(unsupported.status, 415)
  assert.match((await unsupported.json()).error, /Unsupported media type/)

  const errorLog = t.mock.method(console, 'error', () => {})
  const validForm = new FormData()
  validForm.append('file', new Blob(['test image'], { type: 'image/png' }), 'image.png')
  const cloudinaryUnavailable = await fetch(`${baseUrl}/api/upload?kind=poster`, {
    method: 'POST',
    headers: adminHeaders,
    body: validForm,
  })
  const failureBody = await cloudinaryUnavailable.json()

  assert.equal(cloudinaryUnavailable.status, 503)
  assert.equal(failureBody.error, 'Cloudinary media storage is not configured on the backend.')
  assert.equal('detail' in failureBody, false)
  assert.equal(errorLog.mock.callCount(), 1)
  assert.deepEqual(await readdir(uploadDirectory), [])
})

test('health reports database connection failures safely with HTTP 503', async (t) => {
  const errorLog = t.mock.method(console, 'error', () => {})
  failHealthQuery = true
  const callsBefore = healthQueryCalls
  try {
    const response = await fetch(`${baseUrl}/api/health`)
    const body = await response.json()
    assert.equal(response.status, 503)
    assert.equal(body.status, 'degraded')
    assert.equal(body.api, 'ok')
    assert.equal(body.database, 'disconnected')
    assert.equal(typeof body.databaseResponseTimeMs, 'number')
    assert.equal(body.environment, 'test')
    assert.equal(body.error, 'Database connection is unavailable.')
    assert.equal(JSON.stringify(body).includes('test-only'), false)
    assert.equal(healthQueryCalls - callsBefore, 2)
    assert.equal(errorLog.mock.callCount(), 1)
  } finally {
    failHealthQuery = false
  }
})

test('upload status follows video and poster readiness', () => {
  assert.equal(deriveUploadStatus(false, false), 'uploading')
  assert.equal(deriveUploadStatus(true, false), 'processing')
  assert.equal(deriveUploadStatus(false, true), 'uploading')
  assert.equal(deriveUploadStatus(true, true), 'ready')
})
