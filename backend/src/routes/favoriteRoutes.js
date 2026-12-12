import { Router } from 'express'
import { param } from 'express-validator'
import { addFavorite, getFavorites, removeFavorite } from '../controllers/featureController.js'
import { authenticate } from '../middleware/authMiddleware.js'
import { asyncHandler } from '../utils/asyncHandler.js'

const router = Router()
router.use(authenticate)
router.get('/', asyncHandler(getFavorites))
router.post('/:movieId', param('movieId').isUUID(), asyncHandler(addFavorite))
router.delete('/:movieId', param('movieId').isUUID(), asyncHandler(removeFavorite))

export default router
