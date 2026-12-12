import { Router } from 'express'
import { listCategories } from '../controllers/movieController.js'
import { asyncHandler } from '../utils/asyncHandler.js'

const router = Router()
router.get('/', asyncHandler(listCategories))

export default router
