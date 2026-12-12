import { Router } from 'express'
import { body, param } from 'express-validator'
import { getWatchHistory, upsertWatchHistory } from '../controllers/featureController.js'
import { authenticate } from '../middleware/authMiddleware.js'
import { asyncHandler } from '../utils/asyncHandler.js'

const router = Router()
router.use(authenticate)
router.get('/', asyncHandler(getWatchHistory))
router.put('/:movieId',
  param('movieId').isUUID(),
  body('progressSeconds').isInt({ min: 0, max: 86400 }),
  body('completed').optional().isBoolean(),
  asyncHandler(upsertWatchHistory),
)

export default router
