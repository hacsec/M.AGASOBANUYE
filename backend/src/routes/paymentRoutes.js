import { Router } from 'express'
import { getPayments } from '../controllers/featureController.js'
import { authenticate } from '../middleware/authMiddleware.js'
import { asyncHandler } from '../utils/asyncHandler.js'

const router = Router()
router.get('/me', authenticate, asyncHandler(getPayments))

export default router
