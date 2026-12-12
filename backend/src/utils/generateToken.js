import jwt from 'jsonwebtoken'

export function generateToken(user) {
  const secret = process.env.JWT_SECRET
  if (!secret || secret.length < 32) {
    throw new Error('JWT_SECRET must be configured with at least 32 characters.')
  }

  return jwt.sign({ role: user.role }, secret, {
    subject: String(user.id),
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    issuer: 'm-agasobanuye-api',
    audience: 'm-agasobanuye-client',
  })
}
