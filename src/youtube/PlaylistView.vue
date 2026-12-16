<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { filterVideos, formatDuration, pickRandom, sortVideos } from './logic'
import { useYouTubeStore } from './store'
import type { LengthFilter, Video, VideoSort } from './types'
import VideoDrawer from './VideoDrawer.vue'

const props = defineProps<{ playlistId: string }>()
const emit = defineEmits<{ back: [] }>()
const store = useYouTubeStore()

const search = ref('')
const length = ref<LengthFilter>('')
const sort = ref<VideoSort>('')
const selected = ref<Video | null>(null)

watch(() => props.playlistId, () => {
  search.value = ''
  length.value = ''
  sort.value = ''
  selected.value = null
})

const playlist = computed(() => store.state.playlists?.find((p) => p.id === props.playlistId) ?? null)
const loaded = computed(() => store.state.videosById[props.playlistId] ?? null)
const all = computed(() => loaded.value?.videos ?? [])
const shown = computed(() => sortVideos(filterVideos(all.value, { search: search.value, length: length.value }), sort.value))

function toggleSort(key: Exclude<VideoSort, ''>) {
  sort.value = sort.value === key ? '' : key
}
function randomPick() {
  selected.value = pickRandom(shown.value)
}
function openRandom() {
  const v = pickRandom(shown.value)
  if (v) window.open(v.url, '_blank', 'noopener')
}
const excerpt = (s: string) => (s.length > 120 ? `${s.slice(0, 120)}…` : s)
</script>

<template>
  <div>
    <button class="yp-back" @click="emit('back')">← All playlists</button>
    <h2 class="yp-title">{{ playlist?.displayTitle ?? 'Playlist' }}</h2>

    <div class="yp-bar">
      <div class="field yp-search">
        <label for="yp-search">Search</label>
        <input id="yp-search" v-model="search" class="input" placeholder="Title or channel…" />
      </div>
      <div class="field">
        <label for="yp-length">Length</label>
        <select id="yp-length" v-model="length" class="input">
          <option value="">Any</option>
          <option value="short">Short (&lt; 10 min)</option>
          <option value="medium">Medium (10–30 min)</option>
          <option value="long">Long (&gt; 30 min)</option>
        </select>
      </div>
      <span class="yp-count">
        {{ shown.length }} of {{ all.length }}<span v-if="loaded?.missing"> · {{ loaded.missing }} unavailable</span>
      </span>
      <button class="btn btn-secondary" :disabled="!shown.length" @click="randomPick">Random pick</button>
      <button class="btn btn-secondary" :disabled="!shown.length" @click="openRandom">Open random</button>
      <button class="btn btn-secondary" :disabled="store.state.videosLoading" @click="store.openPlaylist(playlistId, true)">Refresh</button>
    </div>

    <p v-if="store.state.videosError" class="yp-error">
      {{ store.state.videosError }}
      <button class="btn btn-secondary" @click="store.openPlaylist(playlistId, true)">Retry</button>
    </p>
    <p v-if="store.state.videosLoading && !loaded" class="yp-hint">Loading videos…</p>

    <table v-if="loaded" class="table">
      <thead>
        <tr>
          <th class="yp-col-thumb"></th>
          <th><button class="yp-sort" @click="toggleSort('title')">Title{{ sort === 'title' ? ' ▲' : '' }}</button></th>
          <th><button class="yp-sort" @click="toggleSort('length')">Length{{ sort === 'length' ? ' ▲' : '' }}</button></th>
          <th>Description</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="v in shown" :key="v.id" class="yp-row" @click="selected = v">
          <td><img v-if="v.thumbnailUrl" class="yp-thumb" :src="v.thumbnailUrl" alt="" /></td>
          <td>
            <div class="yp-name">{{ v.title || 'Untitled video' }}</div>
            <div class="yp-channel">{{ v.channelTitle }}</div>
          </td>
          <td class="yp-length">{{ formatDuration(v.durationSeconds) }}</td>
          <td class="yp-desc">{{ excerpt(v.description) }}</td>
        </tr>
        <tr v-if="!shown.length">
          <td colspan="4" class="yp-empty">{{ all.length ? 'Nothing matches.' : 'No videos in this list.' }}</td>
        </tr>
      </tbody>
    </table>

    <VideoDrawer v-if="selected" :video="selected" @close="selected = null" />
  </div>
</template>

<style scoped>
.yp-back { background: none; border: none; padding: 0; cursor: pointer; font: inherit; font-size: 13px; color: var(--color-accent-700); }
.yp-back:hover { text-decoration: underline; }
.yp-title { font-family: var(--font-heading); font-weight: 400; font-size: 28px; margin: var(--space-2) 0 var(--space-4); }
.yp-bar { display: flex; flex-wrap: wrap; align-items: flex-end; gap: var(--space-3); margin-bottom: var(--space-3); }
.yp-search { min-width: 220px; }
.yp-count { font-size: 14px; color: var(--color-neutral-600); margin-left: auto; align-self: center; }
.yp-error { color: var(--color-accent-2-700); display: flex; align-items: center; gap: var(--space-3); }
.yp-hint { color: var(--color-neutral-500); }
.yp-col-thumb { width: 130px; }
.yp-thumb { width: 120px; border-radius: var(--radius-sm, 4px); display: block; }
.yp-row { cursor: pointer; }
.yp-name { font-weight: 600; overflow-wrap: anywhere; }
.yp-channel { font-size: 13px; color: var(--color-neutral-600); }
.yp-length { white-space: nowrap; }
.yp-desc { font-size: 13px; color: var(--color-neutral-600); overflow-wrap: anywhere; }
.yp-sort { background: none; border: none; padding: 0; font: inherit; font-weight: inherit; cursor: pointer; color: inherit; }
.yp-empty { text-align: center; color: var(--color-neutral-500); }
</style>
