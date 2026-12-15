import assert from 'node:assert/strict'
import test from 'node:test'
import { resolveApiBaseUrl } from './env.js'

test('production defaults to the same-origin API proxy, not localhost', () => {
  assert.equal(
    resolveApiBaseUrl({ isProduction: true }),
    '/api/v1',
  )
})

test('production rejects insecure absolute API URLs', () => {
  assert.throws(
    () =>
      resolveApiBaseUrl({
        configuredUrl: 'http://api.example.test/api/v1',
        isProduction: true,
      }),
    /Production API URLs must use HTTPS/,
  )
})

test('production rejects external HTTPS URLs to enforce same-origin proxying', () => {
  assert.throws(
    () =>
      resolveApiBaseUrl({
        configuredUrl: 'https://api.example.test/api/v1',
        isProduction: true,
      }),
    /same-origin \/api\/v1 proxy path/,
  )
})

test('development retains the localhost default', () => {
  assert.equal(
    resolveApiBaseUrl({
      developmentApiUrl: 'http://localhost:5000/api/v1',
    }),
    'http://localhost:5000/api/v1',
  )
})

test('trailing slash variants normalize without duplicating the API prefix', () => {
  assert.equal(
    resolveApiBaseUrl({
      configuredUrl: '/api/v1////',
      isProduction: true,
    }),
    '/api/v1',
  )
  assert.equal(
    resolveApiBaseUrl({
      configuredUrl: 'http://localhost:5000/api/v1///',
    }),
    'http://localhost:5000/api/v1',
  )
  assert.throws(
    () =>
      resolveApiBaseUrl({
        configuredUrl: '/api/v1/api/v1',
        isProduction: true,
      }),
    /same-origin API path/,
  )
})

test('existing API endpoint paths append once to the configured API base', () => {
  const baseUrl = resolveApiBaseUrl({
    configuredUrl: '/api/v1',
    isProduction: true,
  })

  assert.equal(new URL(`${baseUrl}/auth/login`, 'https://fitzone.vercel.app').pathname,
    '/api/v1/auth/login')
})
