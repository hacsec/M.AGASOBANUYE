import { Router } from 'express'
import {
  getPublicMovie,
  listCategoryMovies,
  listLatestMovies,
  listPublicMovies,
  listTrendingMovies,
} from '../controllers/movieController.js'
import { asyncHandler } from '../utils/asyncHandler.js'

const router = Router()
router.get('/trending', asyncHandler(listTrendingMovies))
router.get('/latest', asyncHandler(listLatestMovies))
router.get('/recent', asyncHandler(listLatestMovies))
router.get('/category/:category', asyncHandler(listCategoryMovies))
router.get('/', asyncHandler(listPublicMovies))
router.get('/:id', asyncHandler(getPublicMovie))

export default router
