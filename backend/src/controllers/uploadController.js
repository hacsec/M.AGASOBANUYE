import { unlink } from 'node:fs/promises'
import { validationResult } from 'express-validator'
import { getCloudinary } from '../config/cloudinary.js'

function isSecureUrl(value) {
  if (typeof value !== 'string') return false
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && Boolean(url.hostname)
  } catch {
    return false
  }
}

export async function uploadMedia(req, res) {
  if (!req.file) return res.status(400).json({ error: 'Select a file to upload.' })
  try {
    const cloudinary = getCloudinary()
    const isVideo = req.uploadKind === 'video' || req.uploadKind === 'trailer'
    const resourceType = isVideo ? 'video' : 'image'
    const options = {
      folder: `m-agasobanuye/${req.uploadKind}s`,
      resource_type: resourceType,
      use_filename: false,
      unique_filename: true,
      overwrite: false,
    }
    let uploaded
    try {
      uploaded = isVideo
        ? await cloudinary.uploader.upload_large(req.file.path, {
            ...options,
            chunk_size: 20 * 1024 * 1024,
            timeout: 600_000,
          })
        : await cloudinary.uploader.upload(req.file.path, {
            ...options,
            timeout: 120_000,
          })
    } catch (cause) {
      const error = new Error('Cloudinary media storage failed.')
      error.code = 'CLOUDINARY_UPLOAD_FAILED'
      error.status = 502
      error.cause = cause
      throw error
    }

    if (!isSecureUrl(uploaded?.secure_url)
      || typeof uploaded.public_id !== 'string'
      || !uploaded.public_id.trim()
      || uploaded.resource_type !== resourceType) {
      if (typeof uploaded?.public_id === 'string'
        && uploaded.public_id.trim()
        && ['image', 'video'].includes(uploaded.resource_type)) {
        try {
          const cleanup = await cloudinary.uploader.destroy(uploaded.public_id, {
            resource_type: uploaded.resource_type,
            invalidate: true,
          })
          if (!['ok', 'not found'].includes(cleanup.result)) {
            console.error(`Invalid Cloudinary upload response cleanup returned ${cleanup.result}.`)
          }
        } catch (error) {
          console.error(`Invalid Cloudinary upload response cleanup failed (${error?.code || error?.name || 'unknown'}).`)
        }
      }
      const error = new Error('Cloudinary returned incomplete media metadata.')
      error.code = 'CLOUDINARY_UPLOAD_FAILED'
      error.cause = { code: 'INVALID_UPLOAD_RESPONSE' }
      throw error
    }

    res.status(201).json({
      data: {
        url: uploaded.secure_url,
        publicId: uploaded.public_id,
        resourceType,
        format: uploaded.format,
        bytes: uploaded.bytes,
        duration: uploaded.duration,
      },
    })
  } finally {
    await unlink(req.file.path).catch((error) => {
      if (error.code !== 'ENOENT') console.error('Unable to remove temporary upload:', error)
    })
  }
}

export async function deleteMedia(req, res) {
  const errors = validationResult(req)
  if (!errors.isEmpty()) return res.status(422).json({ error: 'A valid publicId and resourceType are required.' })
  const { publicId, resourceType } = req.body
  if (typeof publicId !== 'string' || !publicId.startsWith('m-agasobanuye/') || !['image', 'video'].includes(resourceType)) {
    return res.status(422).json({ error: 'A valid publicId and resourceType are required.' })
  }
  const result = await getCloudinary().uploader.destroy(publicId, {
    resource_type: resourceType,
    invalidate: true,
  })
  if (!['ok', 'not found'].includes(result.result)) {
    return res.status(502).json({ error: 'Cloudinary did not confirm asset deletion.' })
  }
  res.json({ data: { result: result.result } })
}
