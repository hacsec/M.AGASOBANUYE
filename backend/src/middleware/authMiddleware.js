import jwt from 'jsonwebtoken'
import { readQuery } from '../config/db.js'
import { asyncHandler } from '../utils/asyncHandler.js'

export const authenticate = asyncHandler(async (req, res, next) => {
  const [scheme, token] = (req.get('authorization') || '').split(' ')
  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'Authentication required.' })
  }

  let claims
  try {
    claims = jwt.verify(token, process.env.JWT_SECRET, {
      issuer: 'm-agasobanuye-api',
      audience: 'm-agasobanuye-client',
    })
  } catch {
    return res.status(401).json({ error: 'Invalid or expired access token.' })
  }

  const [rows] = await readQuery(
    'SELECT id, full_name, email, role, profile_image, created_at FROM users WHERE id = ? LIMIT 1',
    [claims.sub],
  )
  if (!rows[0]) return res.status(401).json({ error: 'Account no longer exists.' })
  req.user = rows[0]
  next()
})
