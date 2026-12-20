import assert from 'node:assert/strict'
import test from 'node:test'
import apiClient, { onSessionExpired } from './apiClient.js'

test('API client keeps credentialed requests and the versioned base path', () => {
  assert.equal(apiClient.defaults.withCredentials, true)
  assert.equal(apiClient.defaults.allowAbsoluteUrls, false)
  assert.match(apiClient.defaults.baseURL, /\/api\/v1$/)
  assert.equal(
    apiClient.getUri({ url: '/auth/login' }),
    `${apiClient.defaults.baseURL}/auth/login`,
  )
})

test('concurrent session rejections clear once, credential errors never do', async () => {
  let cleared = 0
  const unsubscribe = onSessionExpired(() => { cleared++ })
  const reject = (message) => apiClient.get('/auth/me', {
    adapter: async (config) => { throw { config, response: { status: 401, data: { message } } } },
  })
  try {
    await assert.rejects(reject('Invalid email or password.'))
    assert.equal(cleared, 0)
    await Promise.all([1, 2].map(() =>
      assert.rejects(reject('Authentication token is no longer valid.'))))
    assert.equal(cleared, 1)
  } finally {
    unsubscribe()
  }
})
