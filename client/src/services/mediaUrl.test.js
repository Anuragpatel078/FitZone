import assert from 'node:assert/strict'
import test from 'node:test'
import { resolveMediaUrl } from './mediaUrl.js'

test('legacy upload paths resolve against the API host', () => {
  assert.equal(
    resolveMediaUrl(
      '/uploads/legacy.webp',
      'https://api.example.test/api/v1',
      'https://app.example.test',
    ),
    'https://api.example.test/uploads/legacy.webp',
  )
})

test('same-origin API paths keep legacy uploads on the current host', () => {
  assert.equal(
    resolveMediaUrl(
      '/uploads/legacy.webp',
      '/api/v1',
      'http://localhost:8081',
    ),
    'http://localhost:8081/uploads/legacy.webp',
  )
})

test('Cloudinary and other absolute image URLs remain unchanged', () => {
  const imageUrl = 'https://res.cloudinary.com/example/image/upload/a.webp'
  assert.equal(resolveMediaUrl(imageUrl), imageUrl)
  assert.equal(resolveMediaUrl('/images/local.svg'), '/images/local.svg')
})

test('legacy upload paths cannot escape the uploads directory', () => {
  assert.equal(
    resolveMediaUrl(
      '/uploads/../api/v1/health',
      'https://api.example.test/api/v1',
      'https://app.example.test',
    ),
    '',
  )
})

test('legacy media rejects encoded traversal and missing browser origin', () => {
  for (const value of ['/uploads/%2e%2e/api', '/uploads/..%2fapi', '/uploads/..\\api']) {
    assert.equal(resolveMediaUrl(value, '/api/v1', 'https://app.example.test'), '')
  }
  assert.equal(resolveMediaUrl('/uploads/old.png', '/api/v1', undefined), '')
})
