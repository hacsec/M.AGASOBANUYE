import { mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import multer from 'multer'

const imageTypes = new Set(['image/jpeg', 'image/png', 'image/webp'])
const videoTypes = new Set(['video/mp4', 'video/webm', 'video/quicktime'])
const imageExtensions = new Set(['.jpg', '.jpeg', '.png', '.webp'])
const videoExtensions = new Set(['.mp4', '.webm', '.mov'])

const uploadDirectory = path.resolve(process.env.UPLOAD_TMP_DIR || path.join(tmpdir(), 'm-agasobanuye-uploads'))
await mkdir(uploadDirectory, { recursive: true })

const storage = multer.diskStorage({
  destination: (_req, _file, callback) => callback(null, uploadDirectory),
  filename: (_req, file, callback) => callback(null, `${randomUUID()}${path.extname(file.originalname).toLowerCase()}`),
})

function fileFilter(req, file, callback) {
  const isVideo = req.uploadKind === 'video' || req.uploadKind === 'trailer'
  const allowed = isVideo
    ? videoTypes.has(file.mimetype) && videoExtensions.has(path.extname(file.originalname).toLowerCase())
    : imageTypes.has(file.mimetype) && imageExtensions.has(path.extname(file.originalname).toLowerCase())
  if (!allowed) {
    const error = new Error('Unsupported media type or extension for this upload kind.')
    error.status = 415
    return callback(error)
  }
  callback(null, true)
}

export function receiveUpload(req, res, next) {
  const kind = req.query.kind
  if (!['video', 'trailer', 'poster', 'banner'].includes(kind)) {
    return res.status(422).json({ error: 'Choose a valid upload kind.' })
  }
  req.uploadKind = kind
  req.uploadLimit = ['video', 'trailer'].includes(kind)
    ? Number(process.env.CLOUDINARY_VIDEO_MAX_BYTES || 2 * 1024 ** 3)
    : Number(process.env.CLOUDINARY_IMAGE_MAX_BYTES || 15 * 1024 ** 2)
  if (!Number.isSafeInteger(req.uploadLimit) || req.uploadLimit <= 0) {
    return next(new Error('The configured upload size limit is invalid.'))
  }
  multer({
    storage,
    limits: { fileSize: req.uploadLimit, files: 1 },
    fileFilter,
  }).single('file')(req, res, (error) => {
    if (error) return next(error)
    next()
  })
}
