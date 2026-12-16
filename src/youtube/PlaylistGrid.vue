<script setup lang="ts">
import { computed, watch } from 'vue'
import { areasOf, filterPlaylists, setupNotice, topicsOf } from './logic'
import { useYouTubeStore } from './store'
import { WATCH_LATER, type Playlist } from './types'
import WatchLaterUpload from './WatchLaterUpload.vue'

const emit = defineEmits<{ open: [id: string] }>()
const store = useYouTubeStore()
const filters = store.state.playlistFilters
const notice = computed(() => setupNotice(playlists.value))

const playlists = computed<Playlist[]>(() => store.state.playlists ?? [])
const areas = computed(() => areasOf(playlists.value))
const topics = computed(() => topicsOf(playlists.value, filters.area))
const shown = computed(() => filterPlaylists(playlists.value, filters))

watch(() => filters.area, () => {
  if (filters.topic && !topics.value.includes(filters.topic)) filters.topic = ''
})

function clear() {
  filters.search = ''
  filters.area = ''
  filters.topic = ''
}

const excerpt = (s: string) => (s.length > 80 ? `${s.slice(0, 80)}…` : s)
</script>

<template>
  <div>
    <div class="yg-bar">
      <div class="field yg-search">
        <label for="yg-search">Search</label>
        <input id="yg-search" v-model="filters.search" class="input" placeholder="Playlist name…" />
      </div>
      <div v-if="areas.length" class="field">
        <label for="yg-area">Area</label>
        <select id="yg-area" v-model="filters.area" class="input">
          <option value="">Any</option>
          <option v-for="a in areas" :key="a" :value="a">{{ a }}</option>
        </select>
      </div>
      <div v-if="areas.length" class="field">
        <label for="yg-topic">Topic</label>
        <select id="yg-topic" v-model="filters.topic" class="input" :disabled="!filters.area">
          <option value="">Any</option>
          <option v-for="t in topics" :key="t" :value="t">{{ t }}</option>
        </select>
      </div>
      <button class="btn btn-ghost" @click="clear">Clear</button>
      <span class="yg-count">{{ shown.length }} of {{ playlists.length }}</span>
      <button class="btn btn-secondary" :disabled="store.state.playlistsLoading" @click="store.loadPlaylists(true)">Refresh</button>
    </div>

    <p v-if="notice" class="yg-notice">{{ notice }}</p>

    <p v-if="store.state.playlistsError" class="yg-error">
      {{ store.state.playlistsError }}
      <button class="btn btn-secondary" @click="store.loadPlaylists(true)">Retry</button>
    </p>

    <div class="yg-grid">
      <div
        v-for="p in shown"
        :key="p.id"
        class="yg-card"
        role="button"
        tabindex="0"
        @click="emit('open', p.id)"
        @keydown.enter="emit('open', p.id)"
      >
        <img v-if="p.thumbnailUrl" class="yg-thumb" :src="p.thumbnailUrl" alt="" />
        <div v-else class="yg-thumb yg-placeholder">{{ p.id === WATCH_LATER ? '⏱' : '▶' }}</div>
        <div class="yg-body">
          <h3 class="yg-name">{{ p.displayTitle }}</h3>
          <p class="yg-meta">{{ p.itemCount }} video{{ p.itemCount === 1 ? '' : 's' }}<span v-if="p.area"> · {{ p.area }}</span></p>
          <p v-if="p.description" class="yg-desc">{{ excerpt(p.description) }}</p>
          <WatchLaterUpload v-if="p.id === WATCH_LATER" />
        </div>
      </div>
      <p v-if="!shown.length && store.state.playlists" class="yg-empty">Nothing matches.</p>
    </div>
  </div>
</template>

<style scoped>
.yg-bar { display: flex; flex-wrap: wrap; align-items: flex-end; gap: var(--space-3); margin-bottom: var(--space-4); }
.yg-search { min-width: 220px; }
.yg-count { font-size: 14px; color: var(--color-neutral-600); margin-left: auto; align-self: center; }
.yg-notice { font-size: 14px; color: var(--color-accent-700); margin: 0 0 var(--space-3); }
.yg-error { color: var(--color-accent-2-700); display: flex; align-items: center; gap: var(--space-3); }
.yg-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: var(--space-4); }
.yg-card {
  border: 1px solid var(--color-divider); border-radius: var(--radius-md); overflow: hidden; cursor: pointer;
  background: var(--color-surface); display: flex; flex-direction: column;
}
.yg-card:hover, .yg-card:focus-visible { border-color: var(--color-accent); }
.yg-thumb { width: 100%; aspect-ratio: 16 / 9; object-fit: cover; display: block; }
.yg-placeholder { display: grid; place-items: center; font-size: 32px; background: color-mix(in srgb, var(--color-accent) 10%, transparent); }
.yg-body { padding: var(--space-3); display: flex; flex-direction: column; gap: var(--space-2); }
.yg-name { font-size: 16px; margin: 0; overflow-wrap: anywhere; }
.yg-meta { font-size: 13px; color: var(--color-neutral-600); margin: 0; }
.yg-desc { font-size: 13px; color: var(--color-neutral-600); margin: 0; overflow-wrap: anywhere; }
.yg-empty { color: var(--color-neutral-500); }
</style>
