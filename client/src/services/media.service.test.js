import assert from 'node:assert/strict'
import test from 'node:test'
import apiClient from './apiClient.js'
import { clearCsrfToken } from './csrf.service.js'
import { deleteImage, uploadImage } from './media.service.js'

test('image upload uses CSRF, a multipart file, and the scoped context', async () => {
  const originalGet = apiClient.get
  const originalPost = apiClient.post
  let request

  clearCsrfToken()
  apiClient.get = async () => ({ data: { csrfToken: 'test-csrf-token' } })
  apiClient.post = async (path, formData, config) => {
    request = { path, formData, config }
    return {
      data: {
        media: { id: 'media-id', url: 'https://cdn.test/image.webp' },
      },
    }
  }

  try {
    const file = new Blob(['image-bytes'], { type: 'image/png' })
    const result = await uploadImage(file, {
      context: 'cms',
      resourceId: '507f1f77bcf86cd799439011',
    })

    assert.equal(request.path, '/media/images')
    assert.equal(request.formData.get('image').type, file.type)
    assert.equal(request.formData.get('image').size, file.size)
    assert.equal(request.formData.get('context'), 'cms')
    assert.equal(
      request.formData.get('resourceId'),
      '507f1f77bcf86cd799439011',
    )
    assert.equal(
      request.config.headers['X-CSRF-Token'],
      'test-csrf-token',
    )
    assert.equal(
      request.config.headers['Content-Type'],
      'multipart/form-data',
    )
    assert.deepEqual(result, {
      id: 'media-id',
      url: 'https://cdn.test/image.webp',
    })
  } finally {
    apiClient.get = originalGet
    apiClient.post = originalPost
    clearCsrfToken()
  }
})

test('image deletion uses a CSRF-protected media identifier', async () => {
  const originalGet = apiClient.get
  const originalDelete = apiClient.delete
  let request

  clearCsrfToken()
  apiClient.get = async () => ({ data: { csrfToken: 'delete-csrf-token' } })
  apiClient.delete = async (path, config) => {
    request = { path, config }
    return { data: { success: true } }
  }

  try {
    await deleteImage('media-id')
    assert.equal(request.path, '/media/images/media-id')
    assert.equal(
      request.config.headers['X-CSRF-Token'],
      'delete-csrf-token',
    )
  } finally {
    apiClient.get = originalGet
    apiClient.delete = originalDelete
    clearCsrfToken()
  }
})
