import assert from 'node:assert/strict'
import { after, before, mock, test } from 'node:test'
import { once } from 'node:events'
import jwt from 'jsonwebtoken'

const adminId = '11111111-1111-4111-8111-111111111111'
const userId = '22222222-2222-4222-8222-222222222222'
const movieId = '33333333-3333-4333-8333-333333333333'

process.env.NODE_ENV = 'test'
process.env.DB_HOST = '127.0.0.1'
process.env.DB_PORT = '3306'
process.env.DB_NAME = 'admin_crud_test'
process.env.DB_USER = 'admin_crud_test'
process.env.DB_PASSWORD = 'admin-crud-test-only'
process.env.DB_SSL = 'false'
process.env.JWT_SECRET = 'admin-crud-test-secret-not-for-production'

const [{ default: app }, { pool }] = await Promise.all([
  import('../src/app.js'),
  import('../src/config/db.js'),
])

const users = new Map([
  [adminId, { id: adminId, full_name: 'Admin One', email: 'admin@example.invalid', role: 'admin', profile_image: null, created_at: '2025-01-01T00:00:00.000Z' }],
  [userId, { id: userId, full_name: 'Member One', email: 'member@example.invalid', role: 'user', profile_image: null, created_at: '2025-01-02T00:00:00.000Z' }],
])
const genres = new Map([
  [1, { id: 1, name: 'Action' }],
  [2, { id: 2, name: 'Mystery' }],
])
let nextGenreId = 3
const movieGenres = new Set(['1'])
const reviews = new Map([
  [10, { id: 10, movie_id: movieId, user_id: userId, rating: 5, comment: 'Great!', created_at: '2025-01-03T00:00:00.000Z' }],
])
let lastMovieRating = 5
const watchHistoryCleared = { count: 0, deletedMovie: null }

const tokenFor = (id) => jwt.sign({ sub: id }, process.env.JWT_SECRET, {
  issuer: 'm-agasobanuye-api',
  audience: 'm-agasobanuye-client',
  expiresIn: '5m',
})

const adminHeaders = { authorization: `Bearer ${tokenFor(adminId)}` }
const userHeaders = { authorization: `Bearer ${tokenFor(userId)}` }

mock.method(pool, 'query', async (sql, params = []) => {
  const statement = String(sql).replace(/\s+/g, ' ').trim()
  if (statement.includes('FROM users u')) {
    return [[...users.values()].map((u) => ({
      id: u.id,
      fullName: u.full_name,
      email: u.email,
      role: u.role,
      profileImage: u.profile_image,
      createdAt: u.created_at,
      plan: null,
    })), []]
  }
  if (statement.includes('FROM reviews r')) {
    return [[...reviews.values()].map((r) => ({
      id: r.id,
      movieId: r.movie_id,
      rating: r.rating,
      comment: r.comment,
      createdAt: r.created_at,
      userName: 'Member One',
      userEmail: 'member@example.invalid',
      movieTitle: 'Sample Movie',
    })), []]
  }
  throw new Error(`Unexpected mocked query: ${statement}`)
})

mock.method(pool, 'execute', async (sql, params = []) => {
  const statement = String(sql).replace(/\s+/g, ' ').trim()
  if (statement.startsWith('SELECT id, full_name, email, role, profile_image, created_at FROM users WHERE id = ?')) {
    const user = users.get(params[0])
    return [user ? [user] : [], []]
  }
  if (statement === 'SELECT COUNT(*) AS count FROM users') return [[{ count: users.size }], []]
  if (statement === 'SELECT COUNT(*) AS total FROM users u') return [[{ total: users.size }], []]
  if (statement === 'SELECT COUNT(*) AS count FROM movies') return [[{ count: 1 }], []]
  if (statement.includes('publication_status=\'published\'') && statement.startsWith('SELECT COUNT(*)')) return [[{ count: 1 }], []]
  if (statement.includes('publication_status=\'draft\'')) return [[{ count: 0 }], []]
  if (statement === 'SELECT COUNT(*) AS count FROM reviews') return [[{ count: reviews.size }], []]
  if (statement === 'SELECT COUNT(*) AS total FROM reviews') return [[{ total: reviews.size }], []]
  if (statement.startsWith('SELECT COALESCE(SUM(views)')) return [[{ total: 42 }], []]
  if (statement.startsWith('SELECT COUNT(*) AS count FROM subscriptions')) return [[{ count: 1 }], []]
  if (statement.startsWith('SELECT COALESCE(SUM(amount)')) return [[{ total: 5000 }], []]
  if (statement.startsWith('SELECT id, full_name AS fullName, email, role, created_at AS createdAt FROM users ORDER BY')) return [[], []]
  if (statement.startsWith('SELECT id, title, publication_status AS status')) return [[], []]
  if (statement.startsWith('SELECT p.id, p.amount')) return [[], []]
  if (statement === 'SELECT id, role FROM users WHERE id = ? LIMIT 1') {
    const user = users.get(params[0])
    return [user ? [{ id: user.id, role: user.role }] : [], []]
  }
  if (statement === "SELECT COUNT(*) AS count FROM users WHERE role = 'admin'") {
    return [[{ count: [...users.values()].filter((u) => u.role === 'admin').length }], []]
  }
  if (statement === 'UPDATE users SET role = ? WHERE id = ?') {
    const user = users.get(params[1])
    if (user) user.role = params[0]
    return [{ affectedRows: user ? 1 : 0 }, []]
  }
  if (statement === 'SELECT id, full_name AS fullName, email, role, profile_image AS profileImage, created_at AS createdAt FROM users WHERE id = ? LIMIT 1') {
    const u = users.get(params[0])
    return [u ? [{ id: u.id, fullName: u.full_name, email: u.email, role: u.role, profileImage: u.profile_image, createdAt: u.created_at }] : [], []]
  }
  if (statement === 'INSERT INTO genres (name) VALUES (?)') {
    if ([...genres.values()].some((g) => g.name.toLowerCase() === params[0].toLowerCase())) {
      const err = new Error('Duplicate genre')
      err.code = 'ER_DUP_ENTRY'
      throw err
    }
    const id = nextGenreId++
    genres.set(id, { id, name: params[0] })
    return [{ insertId: id, affectedRows: 1 }, []]
  }
  if (statement === 'SELECT id, name FROM genres WHERE id = ? LIMIT 1') {
    const g = genres.get(params[0])
    return [g ? [g] : [], []]
  }
  if (statement === 'SELECT COUNT(*) AS count FROM movie_genres WHERE genre_id = ?') {
    return [[{ count: movieGenres.has(String(params[0])) ? 1 : 0 }], []]
  }
  if (statement === 'DELETE FROM genres WHERE id = ?') {
    const deleted = genres.delete(params[0])
    return [{ affectedRows: deleted ? 1 : 0 }, []]
  }
  if (statement === 'SELECT id, movie_id FROM reviews WHERE id = ? LIMIT 1') {
    const r = reviews.get(params[0])
    return [r ? [{ id: r.id, movie_id: r.movie_id }] : [], []]
  }
  if (statement === 'DELETE FROM reviews WHERE id = ?') {
    const deleted = reviews.delete(params[0])
    return [{ affectedRows: deleted ? 1 : 0 }, []]
  }
  if (statement.startsWith('UPDATE movies SET rating = COALESCE')) {
    const remaining = [...reviews.values()].filter((r) => r.movie_id === params[0])
    lastMovieRating = remaining.length ? remaining.reduce((a, b) => a + b.rating, 0) / remaining.length : 0
    return [{ affectedRows: 1 }, []]
  }
  if (statement === 'DELETE FROM watch_history WHERE user_id=? AND movie_id=?') {
    watchHistoryCleared.deletedMovie = params[1]
    return [{ affectedRows: 1 }, []]
  }
  if (statement === 'DELETE FROM watch_history WHERE user_id=?') {
    watchHistoryCleared.count += 1
    return [{ affectedRows: 1 }, []]
  }
  throw new Error(`Unexpected mocked execute: ${statement}`)
})

let server
let baseUrl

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
})

test('admin dashboard returns real aggregated totals including reviews and views', async () => {
  const res = await fetch(`${baseUrl}/api/admin/dashboard`, { headers: adminHeaders })
  const body = await res.json()
  assert.equal(res.status, 200)
  assert.equal(body.data.totals.users, 2)
  assert.equal(body.data.totals.movies, 1)
  assert.equal(body.data.totals.publishedMovies, 1)
  assert.equal(body.data.totals.reviews, 1)
  assert.equal(body.data.totals.views, 42)
  assert.equal(body.data.totals.subscriptions, 1)
  assert.equal(body.data.totals.revenue, 5000)
})

test('admin user list uses safe pagination query and role update guards self-demotion', async () => {
  const listRes = await fetch(`${baseUrl}/api/admin/users`, { headers: adminHeaders })
  const listBody = await listRes.json()
  assert.equal(listRes.status, 200)
  assert.equal(listBody.data.length, 2)

  const selfDemote = await fetch(`${baseUrl}/api/admin/users/${adminId}/role`, {
    method: 'PATCH',
    headers: { ...adminHeaders, 'content-type': 'application/json' },
    body: JSON.stringify({ role: 'user' }),
  })
  assert.equal(selfDemote.status, 409)

  const promote = await fetch(`${baseUrl}/api/admin/users/${userId}/role`, {
    method: 'PATCH',
    headers: { ...adminHeaders, 'content-type': 'application/json' },
    body: JSON.stringify({ role: 'admin' }),
  })
  const promoteBody = await promote.json()
  assert.equal(promote.status, 200)
  assert.equal(promoteBody.data.role, 'admin')
})

test('admin genres CRUD handles creation, duplicate check, and in-use guard', async () => {
  const create = await fetch(`${baseUrl}/api/admin/genres`, {
    method: 'POST',
    headers: { ...adminHeaders, 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Animation' }),
  })
  const created = await create.json()
  assert.equal(create.status, 201)
  assert.equal(created.data.name, 'Animation')

  const dup = await fetch(`${baseUrl}/api/admin/genres`, {
    method: 'POST',
    headers: { ...adminHeaders, 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Animation' }),
  })
  assert.equal(dup.status, 409)

  const deleteInUse = await fetch(`${baseUrl}/api/admin/genres/1`, {
    method: 'DELETE',
    headers: adminHeaders,
  })
  assert.equal(deleteInUse.status, 409)

  const deleteUnused = await fetch(`${baseUrl}/api/admin/genres/${created.data.id}`, {
    method: 'DELETE',
    headers: adminHeaders,
  })
  assert.equal(deleteUnused.status, 200)
})

test('admin reviews list and delete recalculates movie rating', async () => {
  const listRes = await fetch(`${baseUrl}/api/admin/reviews`, { headers: adminHeaders })
  const listBody = await listRes.json()
  assert.equal(listRes.status, 200)
  assert.equal(listBody.data.length, 1)

  const delRes = await fetch(`${baseUrl}/api/admin/reviews/10`, {
    method: 'DELETE',
    headers: adminHeaders,
  })
  assert.equal(delRes.status, 200)
  assert.equal(reviews.size, 0)
  assert.equal(lastMovieRating, 0)
})

test('user watch history delete single and clear endpoints work for authenticated users', async () => {
  const delOne = await fetch(`${baseUrl}/api/watch-history/${movieId}`, {
    method: 'DELETE',
    headers: userHeaders,
  })
  assert.equal(delOne.status, 200)
  assert.equal(watchHistoryCleared.deletedMovie, movieId)

  const clearAll = await fetch(`${baseUrl}/api/watch-history`, {
    method: 'DELETE',
    headers: userHeaders,
  })
  assert.equal(clearAll.status, 200)
  assert.equal(watchHistoryCleared.count, 1)
})
