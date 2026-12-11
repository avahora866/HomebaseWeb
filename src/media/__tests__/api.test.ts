import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { listItems } from '../api'

beforeEach(() => vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} }))
afterEach(() => vi.unstubAllGlobals())

describe('api', () => {
  it("reports network failures as Couldn't reach Homebase", async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    await expect(listItems('NOVEL')).rejects.toThrow("Couldn't reach Homebase")
  })

  it('keeps the HTTP status fallback for error responses', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 500, json: () => Promise.reject(new Error('x')) }))
    await expect(listItems('NOVEL')).rejects.toThrow('failed: 500')
  })
})
