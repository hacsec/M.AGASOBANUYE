import assert from 'node:assert/strict'
import test from 'node:test'
import { buildApiUrl, formatApiError, normalizeApiBaseUrl } from '../src/shared/sinema/apiUrl.mjs'

test('normalizes backend URLs with optional trailing or duplicate API prefixes', () => {
  assert.equal(normalizeApiBaseUrl('https://api.example.com/'), 'https://api.example.com/api')
  assert.equal(normalizeApiBaseUrl('https://api.example.com/api/'), 'https://api.example.com/api')
  assert.equal(normalizeApiBaseUrl('https://api.example.com/api/api'), 'https://api.example.com/api')
})

test('keeps API paths singular when a caller includes an API prefix', () => {
  const base = normalizeApiBaseUrl('https://api.example.com/api/')
  assert.equal(buildApiUrl(base, '/api/movies?page=1'), 'https://api.example.com/api/movies?page=1')
  assert.equal(buildApiUrl('/api', '/movies'), '/api/movies')
})

test('uses the Vite proxy only outside production and rejects missing production configuration', () => {
  assert.equal(normalizeApiBaseUrl(undefined), '/api')
  assert.equal(normalizeApiBaseUrl(undefined, true), '')
  assert.throws(() => buildApiUrl('', '/auth/login'), /VITE_API_BASE_URL/)
  assert.throws(() => normalizeApiBaseUrl('/api', true), /absolute backend URL/)
})

test('formats API failures by status without exposing server details', () => {
  assert.equal(formatApiError(400), 'Invalid request. Check the information and try again.')
  assert.equal(formatApiError(401), 'Invalid credentials or expired session.')
  assert.equal(formatApiError(403), 'Your account does not have permission to do that.')
  assert.equal(formatApiError(404), 'The requested API endpoint or resource was not found.')
  assert.equal(formatApiError(500, 'private database error'), 'The server encountered an error. Please try again later.')
  assert.equal(formatApiError(400, 'Invalid login request.'), 'Invalid login request.')
})
