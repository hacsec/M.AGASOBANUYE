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

const upload = multer({
  storage,
  limits: {
    fileSize: Number(process.env.CLOUDINARY_VIDEO_MAX_BYTES || 2 * 1024 ** 3),
    files: 1,
  },
  fileFilter: (req, file, callback) => {
    const kind = req.query.kind
    const isVideo = kind === 'video' || kind === 'trailer'
    const allowed = isVideo
      ? videoTypes.has(file.mimetype) && videoExtensions.has(path.extname(file.originalname).toLowerCase())
      : ['poster', 'banner'].includes(kind) &&
        imageTypes.has(file.mimetype) &&
        imageExtensions.has(path.extname(file.originalname).toLowerCase())
    if (!allowed) return callback(new Error('Unsupported media type or extension for this upload kind.'))

    const imageLimit = Number(process.env.CLOUDINARY_IMAGE_MAX_BYTES || 15 * 1024 ** 2)
    const videoLimit = Number(process.env.CLOUDINARY_VIDEO_MAX_BYTES || 2 * 1024 ** 3)
    req.uploadKind = kind
    req.uploadLimit = isVideo ? videoLimit : imageLimit
    callback(null, true)
  },
})

export function receiveUpload(req, res, next) {
  upload.single('file')(req, res, (error) => {
    if (error) return next(error)
    if (req.file && req.file.size > req.uploadLimit) {
      return import('node:fs/promises').then(({ unlink }) =>
        unlink(req.file.path).finally(() => {
          const tooLarge = new Error(`File exceeds the ${Math.floor(req.uploadLimit / 1024 / 1024)} MB limit.`)
          tooLarge.status = 413
          next(tooLarge)
        }),
      )
    }
    next()
  })
}
