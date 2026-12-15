import assert from 'node:assert/strict'
import test from 'node:test'
import apiClient from './apiClient.js'

test('API client keeps credentialed requests and the versioned base path', () => {
  assert.equal(apiClient.defaults.withCredentials, true)
  assert.match(apiClient.defaults.baseURL, /\/api\/v1$/)
  assert.equal(
    apiClient.getUri({ url: '/auth/login' }),
    `${apiClient.defaults.baseURL}/auth/login`,
  )
})
