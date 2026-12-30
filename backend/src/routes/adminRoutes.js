import { Router } from 'express'
import { body, param } from 'express-validator'
import {
  createMovie,
  auditMovieVisibility,
  deleteMovie,
  getAdminMovie,
  listAdminMovies,
  publishMovie,
  unpublishMovie,
  updateMovie,
} from '../controllers/movieController.js'
import {
  createGenre,
  dashboard,
  deleteAdminReview,
  deleteGenre,
  listAdminReviews,
  listUsers,
  updateUserRole,
} from '../controllers/adminController.js'
import { authenticate } from '../middleware/authMiddleware.js'
import { requireAdmin } from '../middleware/adminMiddleware.js'
import { asyncHandler } from '../utils/asyncHandler.js'

const router = Router()
const movieValidation = [
  body('title').isString().trim().isLength({ min: 1, max: 200 }),
  body('description').isString().trim().isLength({ min: 1, max: 10000 }),
  body('year').optional().isInt({ min: 1888, max: 2200 }),
  body('releaseYear').optional().isInt({ min: 1888, max: 2200 }),
  body('durationMinutes').optional().isInt({ min: 1, max: 2000 }),
  body('duration').optional().isString().isLength({ max: 30 }),
  body('language').isString().trim().isLength({ min: 1, max: 80 }),
  body('genres').isArray({ min: 1, max: 10 }),
  body('genres.*').isString().trim().isLength({ min: 1, max: 80 }),
  body('cast').optional().custom((value) => Array.isArray(value) || typeof value === 'string'),
  body('region').optional().isIn(['international', 'african', 'agasobanuye']),
  body('category').optional().isIn(['international', 'african', 'agasobanuye']),
  body('kind').optional().isIn(['movie', 'series']),
  body('type').optional().isIn(['movie', 'series', 'african', 'agasobanuye', 'international']),
  body('accessType').optional().isIn(['free', 'rent', 'subscription']),
  body('publicationStatus').optional().isIn(['published', 'draft']),
  body('poster').optional({ nullable: true }).isURL({ protocols: ['https'], require_protocol: true }),
  body('backdrop').optional({ nullable: true }).isURL({ protocols: ['https'], require_protocol: true }),
  body('videoUrl').optional({ nullable: true }).isURL({ protocols: ['https'], require_protocol: true }),
  body('trailerUrl').optional({ nullable: true }).isURL({ protocols: ['https'], require_protocol: true }),
]

router.use(authenticate, requireAdmin)
router.get('/dashboard', asyncHandler(dashboard))
router.get('/users', asyncHandler(listUsers))
router.patch('/users/:id/role', param('id').isUUID(), body('role').isIn(['admin', 'user']), asyncHandler(updateUserRole))
router.post('/genres', body('name').isString().trim().isLength({ min: 1, max: 80 }), asyncHandler(createGenre))
router.delete('/genres/:id', param('id').isInt({ min: 1 }), asyncHandler(deleteGenre))
router.get('/reviews', asyncHandler(listAdminReviews))
router.delete('/reviews/:id', param('id').isInt({ min: 1 }), asyncHandler(deleteAdminReview))
router.get('/movies', asyncHandler(listAdminMovies))
router.get('/movies/audit/visibility', asyncHandler(auditMovieVisibility))
router.post('/movies', movieValidation, asyncHandler(createMovie))
router.get('/movies/:id', param('id').isUUID(), asyncHandler(getAdminMovie))
router.put('/movies/:id', param('id').isUUID(), movieValidation, asyncHandler(updateMovie))
router.delete('/movies/:id', param('id').isUUID(), asyncHandler(deleteMovie))
router.patch('/movies/:id/publish', param('id').isUUID(), asyncHandler(publishMovie))
router.patch('/movies/:id/unpublish', param('id').isUUID(), asyncHandler(unpublishMovie))

export default router
