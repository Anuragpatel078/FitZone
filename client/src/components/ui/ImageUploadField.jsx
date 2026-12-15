import { useState } from 'react'
import { uploadImage } from '../../services/media.service'
import './ImageUploadField.css'

const MAX_IMAGE_BYTES = 5 * 1024 * 1024
const SUPPORTED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
])

function ImageUploadField({
  id,
  label,
  value,
  onChange,
  context,
  resourceId,
  help,
  error,
  disabled = false,
  required = false,
  className = '',
}) {
  const [uploadError, setUploadError] = useState('')
  const [isUploading, setIsUploading] = useState(false)

  const handleUpload = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    setUploadError('')

    if (!file) {
      return
    }

    if (!SUPPORTED_IMAGE_TYPES.has(file.type)) {
      setUploadError('Choose a JPEG, PNG, or WebP image.')
      return
    }

    if (file.size > MAX_IMAGE_BYTES) {
      setUploadError('Images must be 5 MB or smaller.')
      return
    }

    setIsUploading(true)
    try {
      const media = await uploadImage(file, { context, resourceId })
      onChange(media.url)
    } catch (uploadFailure) {
      setUploadError(
        uploadFailure?.message || 'Image upload failed. Please try again.',
      )
    } finally {
      setIsUploading(false)
    }
  }

  return (
    <div className={`image-upload-field ${className}`.trim()}>
      <label className="image-upload-field__url" htmlFor={id}>
        <span>{label}</span>
        <input
          aria-describedby={`${id}-help${error || uploadError ? ` ${id}-error` : ''}`}
          aria-invalid={Boolean(error || uploadError)}
          disabled={disabled || isUploading}
          id={id}
          maxLength={2048}
          onChange={(event) => onChange(event.target.value)}
          required={required}
          inputMode="url"
          type="text"
          value={value ?? ''}
        />
      </label>
      <label className="image-upload-field__file">
        <span>{isUploading ? 'Uploading image…' : 'Upload image'}</span>
        <input
          accept="image/jpeg,image/png,image/webp"
          disabled={disabled || isUploading}
          onChange={handleUpload}
          type="file"
        />
      </label>
      <small id={`${id}-help`}>
        {help || 'JPEG, PNG, or WebP; maximum 5 MB. Save this form to apply the uploaded image.'}
      </small>
      {error || uploadError ? (
        <small className="image-upload-field__error" id={`${id}-error`} role="alert">
          {error || uploadError}
        </small>
      ) : null}
    </div>
  )
}

export default ImageUploadField
