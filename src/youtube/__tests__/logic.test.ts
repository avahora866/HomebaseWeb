import { describe, expect, it } from 'vitest'
import {
  areasOf, filterPlaylists, filterVideos, formatCount, formatDuration, parseWatchLaterFile, pickRandom,
  sortVideos, topicsOf,
} from '../logic'
import type { Playlist, Video } from '../types'

function pl(id: string, displayTitle: string, area: string | null = null, topic: string | null = null): Playlist {
  return { id, title: displayTitle, description: '', thumbnailUrl: null, itemCount: 1, area, topic, displayTitle, notice: null }
}
function vid(id: string, title: string, durationSeconds: number | null, channelTitle = 'Chan'): Video {
  return {
    id, title, channelTitle, description: '', thumbnailUrl: null, durationSeconds, publishedAt: null,
    viewCount: null, likeCount: null, url: `https://www.youtube.com/watch?v=${id}`,
  }
}

const playlists = [
  pl('watch-later', 'Watch Later'),
  pl('1', 'Habits', 'Inner Growth', 'Habits'),
  pl('2', 'Stocks', 'Money', 'Stocks'),
  pl('3', 'Budget', 'Money', 'Budget'),
  pl('4', 'Cooking'),
]

describe('playlist filters', () => {
  it('areasOf lists Zettle areas A–Z once', () => {
    expect(areasOf(playlists)).toEqual(['Inner Growth', 'Money'])
  })
  it('topicsOf lists only the chosen area', () => {
    expect(topicsOf(playlists, 'Money')).toEqual(['Budget', 'Stocks'])
    expect(topicsOf(playlists, '')).toEqual(['Budget', 'Habits', 'Stocks'])
  })
  it('search matches the display title, any case', () => {
    expect(filterPlaylists(playlists, { search: 'COOK', area: '', topic: '' }).map((p) => p.id)).toEqual(['4'])
  })
  it('choosing an area hides non-Zettle playlists', () => {
    expect(filterPlaylists(playlists, { search: '', area: 'Money', topic: '' }).map((p) => p.id)).toEqual(['2', '3'])
  })
  it('a topic narrows further', () => {
    expect(filterPlaylists(playlists, { search: '', area: 'Money', topic: 'Stocks' }).map((p) => p.id)).toEqual(['2'])
  })
})

describe('video filters and sorting', () => {
  const videos = [vid('a', 'Zeta', 599), vid('b', 'alpha', 600), vid('c', 'Mid', 1800, 'Cooks'), vid('d', 'Long', 1801), vid('e', 'Live', null)]
  it('length buckets are <10, 10–30 inclusive, >30 minutes; unknown only matches Any', () => {
    expect(filterVideos(videos, { search: '', length: 'short' }).map((v) => v.id)).toEqual(['a'])
    expect(filterVideos(videos, { search: '', length: 'medium' }).map((v) => v.id)).toEqual(['b', 'c'])
    expect(filterVideos(videos, { search: '', length: 'long' }).map((v) => v.id)).toEqual(['d'])
    expect(filterVideos(videos, { search: '', length: '' })).toHaveLength(5)
  })
  it('search matches title or channel', () => {
    expect(filterVideos(videos, { search: 'cook', length: '' }).map((v) => v.id)).toEqual(['c'])
    expect(filterVideos(videos, { search: 'ALP', length: '' }).map((v) => v.id)).toEqual(['b'])
  })
  it('sorts by title A–Z or length (unknown last) without changing the input', () => {
    expect(sortVideos(videos, 'title').map((v) => v.id)).toEqual(['b', 'e', 'd', 'c', 'a'])
    expect(sortVideos(videos, 'length').map((v) => v.id)).toEqual(['a', 'b', 'c', 'd', 'e'])
    expect(sortVideos(videos, '').map((v) => v.id)).toEqual(['a', 'b', 'c', 'd', 'e'])
    expect(videos[0]?.id).toBe('a')
  })
})

describe('formatting', () => {
  it('formatDuration', () => {
    expect(formatDuration(3723)).toBe('1:02:03')
    expect(formatDuration(65)).toBe('1:05')
    expect(formatDuration(0)).toBe('0:00')
    expect(formatDuration(null)).toBe('—')
  })
  it('formatCount', () => {
    expect(formatCount(999)).toBe('999')
    expect(formatCount(1200)).toBe('1.2K')
    expect(formatCount(3_400_000)).toBe('3.4M')
    expect(formatCount(null)).toBe('—')
  })
})

describe('pickRandom', () => {
  it('picks by the random number and is null for nothing', () => {
    expect(pickRandom(['a', 'b', 'c'], () => 0.99)).toBe('c')
    expect(pickRandom(['a', 'b', 'c'], () => 0)).toBe('a')
    expect(pickRandom([], () => 0.5)).toBeNull()
  })
})

describe('parseWatchLaterFile', () => {
  it('accepts a JSON list of strings', () => {
    expect(parseWatchLaterFile('["sW9PM9eO-s4", "TEDCHgZKXSY"]')).toEqual(['sW9PM9eO-s4', 'TEDCHgZKXSY'])
  })
  it('refuses anything else', () => {
    for (const bad of ['[1]', '{}', 'not json', '"x"', '[["a"]]']) {
      expect(() => parseWatchLaterFile(bad)).toThrow('The file must be a JSON list of video IDs')
    }
  })
})
