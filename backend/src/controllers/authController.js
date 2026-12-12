import { randomUUID } from 'node:crypto'
import bcrypt from 'bcrypt'
import { validationResult } from 'express-validator'
import { pool } from '../config/db.js'
import { generateToken } from '../utils/generateToken.js'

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
  if (!errors.isEmpty()) return res.status(422).json({ error: 'Invalid registration details.', details: errors.array() })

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
  const [[user]] = await pool.execute(
    'SELECT id, full_name, email, role, profile_image, created_at FROM users WHERE id = ?',
    [id],
  )
  res.status(201).json({ data: { token: generateToken(user), user: publicUser(user) } })
}

export async function login(req, res) {
  const errors = validationResult(req)
  if (!errors.isEmpty()) return res.status(422).json({ error: 'Invalid login details.', details: errors.array() })
  const email = req.body.email.toLowerCase()
  const [rows] = await pool.execute('SELECT * FROM users WHERE email = ? LIMIT 1', [email])
  const user = rows[0]
  if (!user || !(await bcrypt.compare(req.body.password, user.password))) {
    return res.status(401).json({ error: 'Email or password is incorrect.' })
  }
  res.json({ data: { token: generateToken(user), user: publicUser(user) } })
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
  const [[user]] = await pool.execute(
    'SELECT id, full_name, email, role, profile_image, created_at FROM users WHERE id = ?',
    [req.user.id],
  )
  res.json({ data: { user: publicUser(user) } })
}

export async function changePassword(req, res) {
  const errors = validationResult(req)
  if (!errors.isEmpty()) return res.status(422).json({ error: 'Invalid password change request.', details: errors.array() })
  const [[user]] = await pool.execute('SELECT password FROM users WHERE id = ?', [req.user.id])
  if (!user || !(await bcrypt.compare(req.body.currentPassword, user.password))) {
    return res.status(400).json({ error: 'Current password is incorrect.' })
  }
  const hash = await bcrypt.hash(req.body.newPassword, 12)
  await pool.execute('UPDATE users SET password = ? WHERE id = ?', [hash, req.user.id])
  res.json({ data: { message: 'Password updated. Sign in again on other devices.' } })
}
