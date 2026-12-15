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
  assert.ok(
    apiRewrites.every(
      ({ destination }) =>
        destination.startsWith('https://your-render-service.onrender.com/api/v1'),
    ),
  )
  assert.ok(
    config.rewrites.some(
      ({ source, destination }) =>
        source === '/uploads/:path*' &&
        destination ===
          'https://your-render-service.onrender.com/uploads/:path*',
    ),
  )
  assert.equal(config.rewrites.at(-1).destination, '/index.html')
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
    ["'self'", 'https://*.razorpay.com'],
  )
  assert.ok(directives['script-src'].includes('https://*.razorpay.com'))
  assert.ok(directives['frame-src'].includes('https://*.razorpay.com'))
  assert.ok(directives['form-action'].includes('https://*.razorpay.com'))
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
