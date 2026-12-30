import { Router } from 'express'
import { body } from 'express-validator'
import rateLimit from 'express-rate-limit'
import {
  changePassword,
  forgotPassword,
  login,
  logout,
  me,
  register,
  resetPassword,
  updateProfile,
} from '../controllers/authController.js'
import { authenticate } from '../middleware/authMiddleware.js'
import { asyncHandler } from '../utils/asyncHandler.js'

const router = Router()
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Try again later.' },
})

router.post('/register',
  authLimiter,
  body('fullName').isString().trim().isLength({ min: 2, max: 120 }),
  body('email').isEmail().normalizeEmail(),
  body('password').isString().isLength({ min: 10, max: 128 }),
  asyncHandler(register),
)
router.post('/login',
  authLimiter,
  body('email').isEmail().normalizeEmail(),
  body('password').isString().isLength({ min: 1, max: 128 }),
  asyncHandler(login),
)
router.post('/forgot-password',
  authLimiter,
  body('email').isEmail().normalizeEmail(),
  asyncHandler(forgotPassword),
)
router.post('/reset-password',
  authLimiter,
  body('token').isString().isHexadecimal().isLength({ min: 64, max: 64 }),
  body('password').isString().isLength({ min: 10, max: 128 }),
  asyncHandler(resetPassword),
)
router.post('/logout', authenticate, logout)
router.get('/me', authenticate, asyncHandler(me))
router.put('/me',
  authenticate,
  body('fullName').optional().isString().trim().isLength({ min: 2, max: 120 }),
  body('profileImage').optional({ nullable: true }).isURL({ protocols: ['https'], require_protocol: true }),
  asyncHandler(updateProfile),
)
router.put('/password',
  authenticate,
  body('currentPassword').isString().isLength({ min: 1, max: 128 }),
  body('newPassword').isString().isLength({ min: 10, max: 128 }),
  asyncHandler(changePassword),
)

export default router
