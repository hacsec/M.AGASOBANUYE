import { createHash, randomBytes, randomUUID } from 'node:crypto'
import bcrypt from 'bcrypt'
import { validationResult } from 'express-validator'
import { pool, readQuery, withTransaction } from '../config/db.js'
import { generateToken } from '../utils/generateToken.js'
import { passwordResetMailer } from '../services/passwordResetEmail.js'

const publicUser = (user) => ({
  id: user.id,
  fullName: user.full_name,
  email: user.email,
  role: user.role,
  profileImage: user.profile_image,
  createdAt: user.created_at,
})

export async function register(req, res) {
  const errors = validationResult(req)
  if (!errors.isEmpty()) return res.status(400).json({ error: 'Invalid registration request.' })

  const { fullName, email, password } = req.body
  const hash = await bcrypt.hash(password, 12)
  const id = randomUUID()
  try {
    await pool.execute(
      'INSERT INTO users (id, full_name, email, password, role) VALUES (?, ?, ?, ?, ?)',
      [id, fullName.trim(), email.toLowerCase(), hash, 'user'],
    )
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'An account with this email already exists.' })
    throw error
  }
  const [[user]] = await readQuery(
    'SELECT id, full_name, email, role, profile_image, created_at FROM users WHERE id = ?',
    [id],
  )
  res.status(201).json({ data: { token: generateToken(user), user: publicUser(user) } })
}

export async function login(req, res) {
  const errors = validationResult(req)
  if (!errors.isEmpty()) return res.status(400).json({ error: 'Invalid login request.' })
  const email = req.body.email.toLowerCase()
  const [rows] = await readQuery('SELECT * FROM users WHERE email = ? LIMIT 1', [email])
  const user = rows[0]
  if (!user || !(await bcrypt.compare(req.body.password, user.password))) {
    return res.status(401).json({ error: 'Email or password is incorrect.' })
  }
  res.json({ data: { token: generateToken(user), user: publicUser(user) } })
}

export async function forgotPassword(req, res) {
  const errors = validationResult(req)
  if (!errors.isEmpty()) return res.status(400).json({ error: 'Invalid password reset request.' })

  let mailConfiguration
  try {
    mailConfiguration = passwordResetMailer.getConfiguration()
  } catch (error) {
    if (error.code === 'PASSWORD_RESET_EMAIL_NOT_CONFIGURED') {
      return res.status(503).json({ error: 'Password recovery is not configured on the backend.' })
    }
    throw error
  }

  const email = req.body.email.toLowerCase()
  const [rows] = await readQuery('SELECT id, email FROM users WHERE email = ? LIMIT 1', [email])
  const user = rows[0]
  if (user) {
    const token = randomBytes(32).toString('hex')
    const tokenHash = createHash('sha256').update(token).digest('hex')
    const resetUrl = passwordResetMailer.buildResetUrl(token, mailConfiguration)
    await pool.execute(
      `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
       VALUES (?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 30 MINUTE))
       ON DUPLICATE KEY UPDATE token_hash = VALUES(token_hash), expires_at = VALUES(expires_at), created_at = CURRENT_TIMESTAMP`,
      [user.id, tokenHash],
    )
    try {
      await passwordResetMailer.send(user.email, resetUrl, mailConfiguration)
    } catch (error) {
      await pool.execute('DELETE FROM password_reset_tokens WHERE user_id = ? AND token_hash = ?', [user.id, tokenHash])
      console.error(`Password reset email delivery failed (${error?.code || error?.name || 'unknown'}).`)
    }
  }

  res.status(202).json({
    data: { message: 'If that email belongs to an account, password reset instructions will be sent.' },
  })
}

export async function resetPassword(req, res) {
  const errors = validationResult(req)
  if (!errors.isEmpty()) return res.status(422).json({ error: 'Invalid password reset details.' })

  const tokenHash = createHash('sha256').update(req.body.token).digest('hex')
  const passwordHash = await bcrypt.hash(req.body.password, 12)
  const reset = await withTransaction(async (connection) => {
    const [rows] = await connection.execute(
      'SELECT user_id FROM password_reset_tokens WHERE token_hash = ? AND expires_at > UTC_TIMESTAMP() FOR UPDATE',
      [tokenHash],
    )
    const userId = rows[0]?.user_id
    if (!userId) return false

    await connection.execute('UPDATE users SET password = ? WHERE id = ?', [passwordHash, userId])
    await connection.execute('DELETE FROM password_reset_tokens WHERE user_id = ?', [userId])
    return true
  })

  if (!reset) return res.status(400).json({ error: 'This password reset link is invalid or expired.' })
  res.json({ data: { message: 'Password reset. Sign in with your new password.' } })
}

export function logout(req, res) {
  res.json({ data: { message: 'Signed out. Remove the bearer token from the client.' } })
}

export async function me(req, res) {
  res.json({ data: { user: publicUser(req.user) } })
}

export async function updateProfile(req, res) {
  const errors = validationResult(req)
  if (!errors.isEmpty()) return res.status(422).json({ error: 'Invalid profile details.', details: errors.array() })
  const fullName = req.body.fullName?.trim()
  const profileImage = req.body.profileImage ?? null
  await pool.execute(
    'UPDATE users SET full_name = COALESCE(?, full_name), profile_image = COALESCE(?, profile_image) WHERE id = ?',
    [fullName || null, profileImage, req.user.id],
  )
  const [[user]] = await readQuery(
    'SELECT id, full_name, email, role, profile_image, created_at FROM users WHERE id = ?',
    [req.user.id],
  )
  res.json({ data: { user: publicUser(user) } })
}

export async function changePassword(req, res) {
  const errors = validationResult(req)
  if (!errors.isEmpty()) return res.status(422).json({ error: 'Invalid password change request.', details: errors.array() })
  const [[user]] = await readQuery('SELECT password FROM users WHERE id = ?', [req.user.id])
  if (!user || !(await bcrypt.compare(req.body.currentPassword, user.password))) {
    return res.status(400).json({ error: 'Current password is incorrect.' })
  }
  const hash = await bcrypt.hash(req.body.newPassword, 12)
  await pool.execute('UPDATE users SET password = ? WHERE id = ?', [hash, req.user.id])
  res.json({ data: { message: 'Password updated. Sign in again on other devices.' } })
}
