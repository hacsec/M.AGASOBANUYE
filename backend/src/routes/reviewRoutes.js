import { Router } from 'express'
import { body, param } from 'express-validator'
import { createReview, listReviews } from '../controllers/featureController.js'
import { authenticate } from '../middleware/authMiddleware.js'
import { asyncHandler } from '../utils/asyncHandler.js'

const router = Router()
router.get('/:movieId', param('movieId').isUUID(), asyncHandler(listReviews))
router.post('/:movieId', authenticate, param('movieId').isUUID(), body('rating').isInt({ min: 1, max: 5 }), body('comment').isString().trim().isLength({ min: 1, max: 2000 }), asyncHandler(createReview))

export default router
