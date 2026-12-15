import { unlink } from 'node:fs/promises'
import { validationResult } from 'express-validator'
import { getCloudinary } from '../config/cloudinary.js'

export async function uploadMedia(req, res) {
  if (!req.file) return res.status(400).json({ error: 'Select a file to upload.' })
  try {
    const cloudinary = getCloudinary()
    const isVideo = req.uploadKind === 'video' || req.uploadKind === 'trailer'
    const options = {
      folder: `m-agasobanuye/${req.uploadKind}s`,
      resource_type: isVideo ? 'video' : 'image',
      use_filename: false,
      unique_filename: true,
      overwrite: false,
    }
    const uploaded = isVideo
      ? await cloudinary.uploader.upload_large(req.file.path, {
          ...options,
          chunk_size: 20 * 1024 * 1024,
          timeout: 600_000,
        })
      : await cloudinary.uploader.upload(req.file.path, options)

    res.status(201).json({
      data: {
        url: uploaded.secure_url,
        publicId: uploaded.public_id,
        resourceType: uploaded.resource_type,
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
