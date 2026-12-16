<script setup lang="ts">
import { ref } from 'vue'
import { parseWatchLaterFile } from './logic'
import { useYouTubeStore } from './store'

const store = useYouTubeStore()
const input = ref<HTMLInputElement | null>(null)
const busy = ref(false)
const result = ref<string | null>(null)
const error = ref<string | null>(null)

async function onFile(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (input.value) input.value.value = ''
  if (!file) return
  result.value = null
  error.value = null
  let ids: string[]
  try {
    ids = parseWatchLaterFile(await file.text())
  } catch (err) {
    error.value = err instanceof Error ? err.message : String(err)
    return
  }
  busy.value = true
  try {
    const r = await store.upload(ids)
    const extras = [
      r.duplicates ? `${r.duplicates} duplicate${r.duplicates === 1 ? '' : 's'}` : '',
      r.invalid.length ? `skipped: ${r.invalid.join(', ')}` : '',
    ].filter(Boolean)
    result.value = `Saved ${r.saved} video${r.saved === 1 ? '' : 's'}` + (extras.length ? ` (${extras.join('; ')})` : '')
  } catch (err) {
    error.value = err instanceof Error ? err.message : String(err)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="wl-upload" @click.stop>
    <input ref="input" type="file" accept=".json,application/json" hidden @change="onFile" />
    <button class="btn btn-secondary" :disabled="busy" @click="input?.click()">
      {{ busy ? 'Uploading…' : 'Upload list' }}
    </button>
    <p v-if="result" class="wl-ok">{{ result }}</p>
    <p v-if="error" class="wl-error">{{ error }}</p>
  </div>
</template>

<style scoped>
.wl-upload { display: flex; flex-direction: column; gap: var(--space-1); align-items: flex-start; }
.wl-ok { font-size: 13px; color: var(--color-accent-700); margin: 0; overflow-wrap: anywhere; }
.wl-error { font-size: 13px; color: var(--color-accent-2-700); margin: 0; }
</style>
