import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { listItems, startUpdateRun } from '../api'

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

describe('update runs', () => {
  it('starts a run for the chosen type, or null for all types', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 202, json: () => Promise.resolve({ status: 'requested' }) })
    vi.stubGlobal('fetch', fetchMock)
    await startUpdateRun('MANGA')
    await startUpdateRun(null)
    expect(fetchMock.mock.calls[0]![0]).toMatch(/\/media\/update-runs$/)
    expect(fetchMock.mock.calls[0]![1]).toMatchObject({ method: 'POST', body: '{"type":"MANGA"}' })
    expect(fetchMock.mock.calls[1]![1]).toMatchObject({ body: '{"type":null}' })
  })

  it("passes Homebase's explanation through", async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 409, json: () => Promise.resolve({ detail: 'An update is already running (Manga).' }) }))
    await expect(startUpdateRun(null)).rejects.toThrow('already running (Manga)')
  })
})
