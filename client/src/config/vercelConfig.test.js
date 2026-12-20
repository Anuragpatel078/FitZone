import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

const config = JSON.parse(
  await readFile(new URL('../../vercel.json', import.meta.url), 'utf8'),
)

const apiRewrites = config.rewrites.filter((rewrite) =>
  rewrite.source.startsWith('/api/v1'),
)

test('API and legacy uploads proxy to a fixed HTTPS Render host before the SPA fallback', () => {
  assert.deepEqual(
    apiRewrites.map(({ source }) => source),
    ['/api/v1', '/api/v1/:path*'],
  )
  const origin = new URL(apiRewrites[0].destination).origin
  assert.match(origin, /^https:\/\/[a-z0-9][a-z0-9-]*\.onrender\.com$/)
  assert.deepEqual(config.rewrites, [
    { source: '/api/v1', destination: origin + '/api/v1' },
    { source: '/api/v1/:path*', destination: origin + '/api/v1/:path*' },
    { source: '/uploads/:path*', destination: origin + '/uploads/:path*' },
    { source: '/(.*)', destination: '/index.html' },
  ])
  assert.ok(
    config.rewrites.every(({ destination }) => !destination.includes('*.' )),
  )
})

test('CSP uses same-origin API connections and retains Razorpay directives', () => {
  const csp = config.headers
    .flatMap(({ headers }) => headers)
    .find(({ key }) => key === 'Content-Security-Policy')?.value
  const directives = Object.fromEntries(
    csp.split(';').filter(Boolean).map((directive) => {
      const [name, ...sources] = directive.trim().split(/\s+/)
      return [name, sources]
    }),
  )

  assert.deepEqual(
    directives['connect-src'],
    ["'self'", 'https://api.razorpay.com', 'https://checkout.razorpay.com', 'https://lumberjack.razorpay.com'],
  )
  assert.deepEqual(directives['script-src'], ["'self'", 'https://checkout.razorpay.com'])
  const frames = ['https://api.razorpay.com', 'https://checkout.razorpay.com']
  assert.deepEqual(directives['frame-src'], frames)
  assert.deepEqual(directives['form-action'], ["'self'", ...frames])
  assert.ok(!csp.includes('*'))
  assert.deepEqual(directives['img-src'], [
    "'self'",
    'data:',
    'blob:',
    'https://lh3.googleusercontent.com',
    'https://res.cloudinary.com',
  ])
  assert.ok(!directives['img-src'].includes('https:'))
  assert.ok(!directives['connect-src'].includes('https:'))
  assert.ok(
    config.headers
      .flatMap(({ headers }) => headers)
      .some(
        ({ key, value }) =>
          key === 'x-vercel-enable-rewrite-caching' && value === '0',
      ),
  )
})

test('both API routes bypass proxy caching', () => {
  for (const { source } of apiRewrites) {
    const { headers } = config.headers.find((entry) => entry.source === source)
    const values = Object.fromEntries(headers.map(({ key, value }) => [key, value]))
    assert.equal(values['Cache-Control'], 'no-store')
    assert.equal(values['x-vercel-enable-rewrite-caching'], '0')
  }
})
