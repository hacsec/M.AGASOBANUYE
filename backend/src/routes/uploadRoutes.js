import { Router } from 'express'
import { body } from 'express-validator'
import { deleteMedia, uploadMedia } from '../controllers/uploadController.js'
import { authenticate } from '../middleware/authMiddleware.js'
import { requireAdmin } from '../middleware/adminMiddleware.js'
import { receiveUpload } from '../middleware/uploadMiddleware.js'
import { asyncHandler } from '../utils/asyncHandler.js'

const router = Router()
router.use(authenticate, requireAdmin)
router.post('/', receiveUpload, asyncHandler(uploadMedia))
router.delete('/', body('publicId').isString().trim().isLength({ min: 1, max: 255 }), body('resourceType').isIn(['image', 'video']), asyncHandler(deleteMedia))

export default router
