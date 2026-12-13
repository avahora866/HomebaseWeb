<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { getLatestUpdateRun, startUpdateRun } from './api'
import { isRunActive, runSummary } from './logic'
import type { MediaTypeInfo, MediaTypeKey, UpdateRun } from './types'

const POLL_MS = 15_000

const props = defineProps<{ types: MediaTypeInfo[]; selectedType: MediaTypeKey | null }>()
/** A run finished; `type` is the type it covered ('ALL' or a media type, null if unknown). */
const emit = defineEmits<{ completed: [type: MediaTypeKey | 'ALL' | null] }>()

const choice = ref<MediaTypeKey | 'ALL'>(props.selectedType ?? 'ALL')
const run = ref<UpdateRun | null>(null)
const error = ref<string | null>(null)
const starting = ref(false)
let timer: ReturnType<typeof setTimeout> | null = null
let alive = true

// Follow the type being viewed until the user picks something else here.
const touched = ref(false)
watch(
  () => props.selectedType,
  (t) => {
    if (!touched.value && t) choice.value = t
  },
)

const labels = computed(() => Object.fromEntries(props.types.map((t) => [t.type, t.label])))
const active = computed(() => !!run.value && isRunActive(run.value))
const summary = computed(() => (run.value ? runSummary(run.value, labels.value) : ''))
const failed = computed(() => run.value?.status === 'completed' && !!run.value.conclusion && run.value.conclusion !== 'success')

function schedule() {
  if (timer) clearTimeout(timer)
  timer = alive && active.value ? setTimeout(() => void refresh(), POLL_MS) : null
}

const loaded = ref(false)

/** `keepError`: a failed start's explanation stays visible after this refresh. */
async function refresh(keepError = false) {
  const wasActive = active.value
  try {
    run.value = await getLatestUpdateRun()
    if (!keepError) error.value = null
    if (wasActive && run.value.status === 'completed') emit('completed', run.value.type)
  } catch (e) {
    if (!keepError) error.value = (e as Error).message
  }
  loaded.value = true
  schedule()
}

async function start() {
  starting.value = true
  error.value = null
  try {
    run.value = await startUpdateRun(choice.value === 'ALL' ? null : choice.value)
  } catch (e) {
    error.value = (e as Error).message
    // A 409 means something is already running: show it, keeping the explanation.
    void refresh(true)
  } finally {
    starting.value = false
  }
  schedule()
}

onMounted(() => void refresh())
onBeforeUnmount(() => {
  alive = false
  if (timer) clearTimeout(timer)
})
</script>

<template>
  <div class="ur">
    <span class="ur-title">Update from sources</span>
    <select v-model="choice" class="input ur-select" aria-label="Media type to update" @change="touched = true">
      <option value="ALL">All types</option>
      <option v-for="t in types" :key="t.type" :value="t.type">{{ t.label }}</option>
    </select>
    <button class="btn btn-secondary" :disabled="!loaded || starting || active" @click="start">
      {{ starting ? 'Starting…' : 'Run update' }}
    </button>
    <span v-if="summary" class="ur-status" :class="{ 'ur-failed': failed, 'ur-active': active }">{{ summary }}</span>
    <a v-if="run?.url" class="ur-link" :href="run.url" target="_blank" rel="noopener">View on GitHub</a>
    <span v-if="error" class="ur-error">{{ error }}</span>
  </div>
</template>

<style scoped>
.ur { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-3); margin-bottom: var(--space-4); font-size: 14px; }
.ur-title { color: var(--color-neutral-600); }
.ur-select { width: auto; }
.ur-status { color: var(--color-neutral-600); }
.ur-active { color: var(--color-accent-700); }
.ur-failed { color: var(--color-accent-2-700); }
.ur-link { font-size: 13px; color: var(--color-accent-700); }
.ur-error { color: var(--color-accent-2-700); flex-basis: 100%; }
</style>
