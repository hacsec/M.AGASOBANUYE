import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { after, before, mock, test } from 'node:test'
import { once } from 'node:events'
import bcrypt from 'bcrypt'

const userId = '22222222-2222-4222-8222-222222222222'
const originalPassword = 'valid-password-123'
const user = {
  id: userId,
  email: 'user@example.invalid',
  full_name: 'Test User',
  role: 'user',
  profile_image: null,
  created_at: '2025-01-01T00:00:00.000Z',
}
const users = new Map([[user.email, { ...user, password: await bcrypt.hash(originalPassword, 4) }]])
const resetTokens = new Map()
const sentEmails = []
let failEmailDelivery = false

process.env.NODE_ENV = 'test'
process.env.DB_HOST = '127.0.0.1'
process.env.DB_PORT = '3306'
process.env.DB_NAME = 'password_reset_test'
process.env.DB_USER = 'password_reset_test'
process.env.DB_PASSWORD = 'password-reset-test-only'
process.env.DB_SSL = 'false'
process.env.JWT_SECRET = 'password-reset-test-secret-not-for-production'
process.env.CLIENT_ORIGIN = 'https://frontend.example.invalid'
process.env.SMTP_HOST = 'smtp.example.invalid'
process.env.SMTP_PORT = '587'
process.env.SMTP_USER = 'smtp-test-user'
process.env.SMTP_PASSWORD = 'smtp-test-password'
process.env.MAIL_FROM = 'no-reply@example.invalid'

const [{ default: app }, { pool }, { passwordResetMailer }] = await Promise.all([
  import('../src/app.js'),
  import('../src/config/db.js'),
  import('../src/services/passwordResetEmail.js'),
])

let server
let baseUrl

mock.method(pool, 'execute', async (sql, params = []) => {
  const statement = String(sql).replace(/\s+/g, ' ').trim()
  if (statement === 'SELECT id, email FROM users WHERE email = ? LIMIT 1') {
    const account = users.get(params[0])
    return [account ? [{ id: account.id, email: account.email }] : [], []]
  }
  if (statement.startsWith('INSERT INTO password_reset_tokens')) {
    resetTokens.set(params[0], { tokenHash: params[1], expiresAt: Date.now() + 30 * 60 * 1000 })
    return [{ affectedRows: 1 }, []]
  }
  if (statement === 'DELETE FROM password_reset_tokens WHERE user_id = ? AND token_hash = ?') {
    const token = resetTokens.get(params[0])
    if (token?.tokenHash === params[1]) resetTokens.delete(params[0])
    return [{ affectedRows: token ? 1 : 0 }, []]
  }
  throw new Error(`Unexpected mocked database execution: ${statement}`)
})

mock.method(pool, 'getConnection', async () => ({
  beginTransaction: async () => {},
  commit: async () => {},
  rollback: async () => {},
  release: () => {},
  execute: async (sql, params = []) => {
    const statement = String(sql).replace(/\s+/g, ' ').trim()
    if (statement.startsWith('SELECT user_id FROM password_reset_tokens')) {
      const token = [...resetTokens.entries()].find(([, value]) =>
        value.tokenHash === params[0] && value.expiresAt > Date.now())
      return [token ? [{ user_id: token[0] }] : [], []]
    }
    if (statement === 'UPDATE users SET password = ? WHERE id = ?') {
      const account = [...users.values()].find((candidate) => candidate.id === params[1])
      if (account) account.password = params[0]
      return [{ affectedRows: account ? 1 : 0 }, []]
    }
    if (statement === 'DELETE FROM password_reset_tokens WHERE user_id = ?') {
      const existed = resetTokens.delete(params[0])
      return [{ affectedRows: existed ? 1 : 0 }, []]
    }
    throw new Error(`Unexpected mocked transaction execution: ${statement}`)
  },
}))

mock.method(passwordResetMailer, 'send', async (to, resetUrl) => {
  if (failEmailDelivery) throw Object.assign(new Error('test email delivery failure'), { code: 'ETIMEDOUT' })
  sentEmails.push({ to, resetUrl })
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
})

async function post(path, body) {
  return fetch(`${baseUrl}/api/auth/${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

test('password reset emails are generic, hashed, expiring, and single-use', async () => {
  const invalid = await post('forgot-password', { email: 'not-an-email' })
  assert.equal(invalid.status, 400)

  const unknownAccount = await post('forgot-password', { email: 'missing@example.invalid' })
  const unknownBody = await unknownAccount.json()
  assert.equal(unknownAccount.status, 202)
  assert.equal(sentEmails.length, 0)

  const requested = await post('forgot-password', { email: user.email })
  const requestedBody = await requested.json()
  assert.equal(requested.status, 202)
  assert.deepEqual(requestedBody, unknownBody)
  assert.equal(sentEmails.length, 1)
  assert.equal(sentEmails[0].to, user.email)

  const token = new URL(sentEmails[0].resetUrl).searchParams.get('resetToken')
  assert.match(token, /^[a-f0-9]{64}$/)
  assert.equal(resetTokens.get(userId).tokenHash, createHash('sha256').update(token).digest('hex'))
  assert.notEqual(resetTokens.get(userId).tokenHash, token)

  const changed = await post('reset-password', { token, password: 'a-new-valid-password' })
  assert.equal(changed.status, 200)
  assert.equal(await bcrypt.compare('a-new-valid-password', users.get(user.email).password), true)
  assert.equal(resetTokens.has(userId), false)

  const reused = await post('reset-password', { token, password: 'another-valid-password' })
  assert.equal(reused.status, 400)
  assert.equal(await bcrypt.compare('a-new-valid-password', users.get(user.email).password), true)
})

test('expired reset links cannot change the account password', async () => {
  const requested = await post('forgot-password', { email: user.email })
  assert.equal(requested.status, 202)
  const token = new URL(sentEmails.at(-1).resetUrl).searchParams.get('resetToken')
  resetTokens.get(userId).expiresAt = 0

  const expired = await post('reset-password', { token, password: 'another-valid-password' })
  assert.equal(expired.status, 400)
  assert.equal(await bcrypt.compare('a-new-valid-password', users.get(user.email).password), true)
})

test('email delivery failures do not expose account existence or leave reset tokens active', async (context) => {
  const errorLog = context.mock.method(console, 'error', () => {})
  failEmailDelivery = true
  try {
    const response = await post('forgot-password', { email: user.email })
    assert.equal(response.status, 202)
    assert.equal(resetTokens.has(userId), false)
    assert.equal(errorLog.mock.callCount(), 1)
  } finally {
    failEmailDelivery = false
  }
})

test('password reset is unavailable when SMTP is not configured', async () => {
  const configuredHost = process.env.SMTP_HOST
  delete process.env.SMTP_HOST
  try {
    const response = await post('forgot-password', { email: user.email })
    assert.equal(response.status, 503)
    assert.deepEqual(await response.json(), { error: 'Password recovery is not configured on the backend.' })
  } finally {
    process.env.SMTP_HOST = configuredHost
  }
})
