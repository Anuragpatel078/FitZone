import apiClient from './apiClient.js'
import { withCsrf } from './csrf.service.js'

export const uploadImage = async (file, { context, resourceId } = {}) => {
  const formData = new FormData()
  formData.append('image', file)
  formData.append('context', context)

  if (resourceId) {
    formData.append('resourceId', resourceId)
  }

  const response = await withCsrf((token) =>
    apiClient.post('/media/images', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
        'X-CSRF-Token': token,
      },
    }),
  )

  return response.data.media
}

export const deleteImage = async (mediaId) => withCsrf((token) =>
  apiClient.delete(`/media/images/${encodeURIComponent(mediaId)}`, {
    headers: { 'X-CSRF-Token': token },
  }),
)
