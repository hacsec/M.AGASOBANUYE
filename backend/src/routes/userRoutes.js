import { Router } from 'express'
import { getUserActivity } from '../controllers/userController.js'
import { authenticate } from '../middleware/authMiddleware.js'
import { asyncHandler } from '../utils/asyncHandler.js'

const router = Router()
router.use(authenticate)
router.get('/me/activity', asyncHandler(getUserActivity))

export default router
