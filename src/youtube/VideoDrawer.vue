<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'
import { formatCount, formatDuration } from './logic'
import type { Video } from './types'

const props = defineProps<{ video: Video }>()
const emit = defineEmits<{ close: [] }>()

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') emit('close')
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))

function openOnYouTube() {
  window.open(props.video.url, '_blank', 'noopener')
}

const published = () => (props.video.publishedAt ? new Date(props.video.publishedAt).toLocaleDateString() : '—')
</script>

<template>
  <div class="yt-layer">
    <div class="yt-backdrop" @click="emit('close')"></div>
    <aside class="yt-drawer" aria-label="Video details">
      <div class="yt-head">
        <h2 class="yt-title">{{ video.title || 'Untitled video' }}</h2>
        <button class="btn btn-ghost" aria-label="Close" @click="emit('close')">✕</button>
      </div>
      <img v-if="video.thumbnailUrl" class="yt-thumb" :src="video.thumbnailUrl" alt="" />
      <dl class="yt-fields">
        <dt>Channel</dt><dd>{{ video.channelTitle || '—' }}</dd>
        <dt>Length</dt><dd>{{ formatDuration(video.durationSeconds) }}</dd>
        <dt>Views</dt><dd>{{ formatCount(video.viewCount) }}</dd>
        <dt>Likes</dt><dd>{{ formatCount(video.likeCount) }}</dd>
        <dt>Published</dt><dd>{{ published() }}</dd>
      </dl>
      <p v-if="video.description" class="yt-desc">{{ video.description }}</p>
      <div class="yt-foot">
        <button class="btn btn-primary" @click="openOnYouTube">Open on YouTube</button>
      </div>
    </aside>
  </div>
</template>

<style scoped>
@keyframes yt-in {
  from { transform: translateX(24px); opacity: 0; }
  to { transform: translateX(0); opacity: 1; }
}
.yt-layer { position: fixed; inset: 0; z-index: 100; display: flex; justify-content: flex-end; }
.yt-backdrop { position: absolute; inset: 0; background: color-mix(in srgb, var(--color-neutral-900) 28%, transparent); }
.yt-drawer {
  position: relative; width: min(460px, 100%); height: 100%; overflow-y: auto;
  background: var(--color-surface); box-shadow: var(--shadow-lg); padding: var(--space-5);
  display: flex; flex-direction: column; gap: var(--space-4); animation: yt-in 180ms ease-out;
}
.yt-head { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--space-2); }
.yt-title { font-family: var(--font-heading); font-weight: 400; font-size: 24px; line-height: 1.2; margin: 0; overflow-wrap: anywhere; }
.yt-thumb { width: 100%; border-radius: var(--radius-md); }
.yt-fields { display: grid; grid-template-columns: 100px 1fr; gap: var(--space-2) var(--space-3); margin: 0; }
.yt-fields dt { font-size: 12px; color: var(--color-neutral-600); }
.yt-fields dd { margin: 0; font-size: 14px; overflow-wrap: anywhere; }
.yt-desc { white-space: pre-wrap; font-size: 14px; margin: 0; overflow-wrap: anywhere; }
.yt-foot { margin-top: auto; padding-top: var(--space-3); border-top: 1px solid var(--color-divider); }
</style>
