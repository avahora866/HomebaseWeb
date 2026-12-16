<script setup lang="ts">
import { computed, ref } from 'vue'
import { markCaughtUp } from './api'
import { displayName, groupByType, newCount } from './logic'
import { useMediaStore } from './store'
import type { MediaItem } from './types'

defineProps<{ selectedId: number | null }>()
const emit = defineEmits<{ open: [item: MediaItem] }>()

const store = useMediaStore()
const busyId = ref<number | null>(null)
const error = ref<string | null>(null)

const groups = computed(() => groupByType(store.updated ?? [], store.types))

function progress(item: MediaItem): string {
  return `${item.currentProgress ?? '—'} / ${item.total ?? '—'}`
}

async function caughtUp(item: MediaItem) {
  busyId.value = item.id
  error.value = null
  try {
    store.replaceItem(await markCaughtUp(item.id))
  } catch (e) {
    error.value = (e as Error).message
  } finally {
    busyId.value = null
  }
}
</script>

<template>
  <div>
    <div class="ul-bar">
      <span class="media-count">{{ (store.updated ?? []).length }} with new chapters</span>
      <span v-if="store.updatedLoading && store.updated" class="ul-hint">Refreshing…</span>
      <button class="btn btn-secondary" :disabled="store.updatedLoading" @click="store.loadUpdated()">Refresh</button>
    </div>
    <p v-if="store.updatedError" class="ul-error">
      {{ store.updatedError }}
      <button class="btn btn-secondary" @click="store.loadUpdated()">Retry</button>
    </p>
    <p v-if="error" class="ul-error">{{ error }}</p>

    <p v-if="!store.updated && store.updatedLoading" class="ul-hint">Loading…</p>
    <p v-else-if="store.updated && !store.updated.length" class="ul-empty">Nothing new. You're caught up on everything.</p>

    <section v-for="g in groups" :key="g.type" class="ul-group">
      <h2 class="ul-heading">{{ g.label }} <span class="ul-n">{{ g.items.length }}</span></h2>
      <table class="table">
        <tbody>
          <tr
            v-for="item in g.items"
            :key="item.id"
            class="ul-row"
            :class="{ selected: item.id === selectedId }"
            @click="emit('open', item)"
          >
            <td :class="{ 'ul-muted': !item.name }">{{ displayName(item) ?? '—' }}</td>
            <td class="ul-new">{{ newCount(item) ? `${newCount(item)} new` : '' }}</td>
            <td class="ul-progress">{{ progress(item) }}</td>
            <td class="ul-action">
              <button class="btn btn-secondary" :disabled="busyId === item.id" @click.stop="caughtUp(item)">
                {{ busyId === item.id ? 'Saving…' : 'Caught Up' }}
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </section>
  </div>
</template>

<style scoped>
.ul-bar { display: flex; align-items: center; gap: var(--space-4); margin-bottom: var(--space-4); }
.media-count { font-size: 14px; color: var(--color-neutral-600); }
.ul-hint { font-size: 13px; color: var(--color-neutral-500); }
.ul-error { color: var(--color-accent-2-700); display: flex; align-items: center; gap: var(--space-3); }
.ul-empty { color: var(--color-neutral-500); }
.ul-group { margin-bottom: var(--space-6); }
.ul-heading { font-family: var(--font-heading); font-weight: 400; font-size: 20px; margin: 0 0 var(--space-2); }
.ul-n { font-size: 14px; color: var(--color-neutral-500); }
.ul-row { cursor: pointer; }
.ul-row.selected { background: color-mix(in srgb, var(--color-accent) 10%, transparent); }
.ul-muted { color: var(--color-neutral-500); }
.ul-new { color: var(--color-accent-700); font-weight: 600; white-space: nowrap; width: 90px; }
.ul-progress { color: var(--color-neutral-600); white-space: nowrap; width: 120px; }
.ul-action { text-align: right; width: 130px; }
</style>
