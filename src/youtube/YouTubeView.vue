<script setup lang="ts">
import { onMounted } from 'vue'
import PlaylistGrid from './PlaylistGrid.vue'
import PlaylistView from './PlaylistView.vue'
import { useYouTubeStore } from './store'

const store = useYouTubeStore()

onMounted(() => {
  if (!store.state.playlists) store.loadPlaylists()
})
</script>

<template>
  <div class="yt-wrap">
    <p class="fin-kicker">Media</p>
    <h1 class="fin-title">YouTube</h1>
    <p v-if="store.state.playlistsLoading && !store.state.playlists" class="yt-hint">Loading…</p>
    <PlaylistView
      v-if="store.state.selectedId"
      :playlist-id="store.state.selectedId"
      @back="store.closePlaylist()"
    />
    <PlaylistGrid v-else @open="(id) => store.openPlaylist(id)" />
  </div>
</template>

<style scoped>
.fin-kicker { font-family: var(--font-body); font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: var(--color-accent-700); margin: 0 0 var(--space-2); }
.fin-title { font-family: var(--font-heading); font-weight: 400; font-size: clamp(28px, 3.4vw, 44px); margin: 0 0 var(--space-6); }
.yt-wrap { max-width: 1180px; margin: 0 auto; padding: var(--space-8) var(--space-6) var(--space-9); }
.yt-hint { color: var(--color-neutral-500); }
</style>
