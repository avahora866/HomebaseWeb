<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { deleteItem, getItem, markCaughtUp, patchItem } from './api'
import EditMediaDialog from './EditMediaDialog.vue'
import RatingStars from './RatingStars.vue'
import { deleteConfirmText, displayName, nextProgress } from './logic'
import { useMediaStore } from './store'
import type { FieldInfo, MediaItem, MediaTypeInfo } from './types'

const props = defineProps<{ id: number; info: MediaTypeInfo; notice?: string | null }>()
const emit = defineEmits<{ close: [] }>()

const store = useMediaStore()
const item = ref<MediaItem | null>(null)
/** Set while a child is open, so the drawer can go back to it. */
const parent = ref<MediaItem | null>(null)
const loading = ref(false)
const error = ref<string | null>(null)
const editing = ref(false)
const quickSaving = ref(false)
const busy = ref(false)
/** Quick saves, caught-up and delete run one at a time, so a late response can't overwrite a newer change. */
const locked = computed(() => quickSaving.value || busy.value)
let saveToken = 0
let loadSeq = 0
let lastId = props.id

async function load(id: number) {
  const seq = ++loadSeq
  lastId = id
  loading.value = true
  error.value = null
  try {
    const loaded = await getItem(id)
    if (seq === loadSeq) item.value = loaded
  } catch (e) {
    if (seq === loadSeq) error.value = e instanceof Error ? e.message : 'Failed to load'
  } finally {
    if (seq === loadSeq) loading.value = false
  }
}

watch(
  () => props.id,
  (id) => {
    item.value = null
    parent.value = null
    editing.value = false
    quickSaving.value = false
    saveToken++
    void load(id)
  },
  { immediate: true },
)

const hasProgress = computed(() => props.info.fields.some((f) => f.key === 'currentProgress'))
const shownFields = computed(() => [...props.info.fields, ...props.info.readOnly])

function valueOf(key: string): unknown {
  return item.value ? (item.value as unknown as Record<string, unknown>)[key] : null
}
function isEmpty(v: unknown): boolean {
  return v === null || v === undefined || v === '' || (Array.isArray(v) && v.length === 0)
}
function text(f: FieldInfo): string {
  const v = valueOf(f.key)
  if (isEmpty(v)) return '—'
  if (typeof v === 'boolean') return v ? 'Yes' : 'No'
  return String(v)
}

/** Apply a change at once, send it, and put the old value back if the server refuses. */
async function quickSave(patch: Record<string, unknown>) {
  const current = item.value
  if (!current || locked.value) return
  const previous = Object.fromEntries(Object.keys(patch).map((k) => [k, (current as unknown as Record<string, unknown>)[k]]))
  const id = current.id
  item.value = { ...current, ...patch }
  quickSaving.value = true
  const token = ++saveToken
  error.value = null
  try {
    const updated = await patchItem(id, patch)
    store.replaceItem(updated)
    if (item.value?.id === id) item.value = { ...updated, children: updated.children ?? item.value.children }
  } catch (e) {
    if (item.value?.id === id) item.value = { ...item.value, ...previous }
    error.value = e instanceof Error ? e.message : 'Failed to save'
  } finally {
    if (token === saveToken) quickSaving.value = false
  }
}

const setStatus = (e: Event) => quickSave({ status: (e.target as HTMLSelectElement).value })
const setRating = (rating: number | null) => quickSave({ rating })
const stepProgress = (delta: number) =>
  quickSave({ currentProgress: nextProgress(item.value?.currentProgress ?? null, delta) })
function typeProgress(e: Event) {
  const input = e.target as HTMLInputElement
  const n = Math.floor(Number(input.value))
  if (input.value === '' || !Number.isFinite(n) || n < 0) {
    input.value = String(item.value?.currentProgress ?? '')
    return
  }
  void quickSave({ currentProgress: n })
}

async function run(action: () => Promise<void>, failure: string) {
  if (locked.value) return
  busy.value = true
  error.value = null
  try {
    await action()
  } catch (e) {
    error.value = e instanceof Error ? e.message : failure
  } finally {
    busy.value = false
  }
}

function caughtUp() {
  const id = item.value?.id
  if (id === undefined) return
  void run(async () => {
    const updated = await markCaughtUp(id)
    store.replaceItem(updated)
    if (item.value?.id === id) item.value = { ...updated, children: updated.children ?? item.value.children }
  }, 'Failed to mark caught up')
}

function openChild(childId: number) {
  if (!item.value) return
  parent.value = item.value
  item.value = null
  void load(childId)
}

function backToParent() {
  const p = parent.value
  if (!p) return
  parent.value = null
  item.value = p
  void load(p.id)
}

function remove() {
  const current = item.value
  if (!current || !window.confirm(deleteConfirmText(current, props.info.childKind))) return
  void run(async () => {
    await deleteItem(current.id)
    store.removeItem(current.mediaType, current.id)
    if (parent.value) backToParent()
    else emit('close')
  }, 'Failed to delete')
}

function onEdited(updated: MediaItem) {
  item.value = { ...updated, children: updated.children ?? item.value?.children ?? null }
  editing.value = false
}
</script>

<template>
  <div class="md-layer">
    <div class="md-backdrop" @click="emit('close')"></div>
    <aside class="md-drawer" aria-label="Media details">
      <div class="md-head">
        <div class="md-titles">
          <button v-if="parent" class="md-back" @click="backToParent">Back to {{ parent.name ?? 'parent' }}</button>
          <p class="md-kind">{{ info.label }}</p>
          <h2 class="md-title" :class="{ 'md-title-muted': item && !item.name }">
            {{ (item && displayName(item)) ?? (loading ? 'Loading…' : '—') }}
          </h2>
          <p v-if="notice && !parent" class="md-notice">{{ notice }}</p>
        </div>
        <button class="btn btn-ghost" aria-label="Close" @click="emit('close')">✕</button>
      </div>

      <p v-if="error" class="md-error">{{ error }}</p>

      <template v-if="item">
        <dl class="md-fields">
          <template v-for="f in shownFields" :key="f.key">
            <dt>{{ f.label }}</dt>
            <dd v-if="f.key === 'status' && info.statuses.length">
              <select class="input" :value="item.status ?? ''" :disabled="locked" @change="setStatus">
                <option v-if="item.status === null" value="" disabled>—</option>
                <option v-for="s in info.statuses" :key="s" :value="s">{{ s }}</option>
              </select>
            </dd>
            <dd v-else-if="f.key === 'rating'">
              <RatingStars
                :model-value="item.rating"
                :whole-stars-only="info.wholeStarsOnly"
                :disabled="locked"
                @update:model-value="setRating"
              />
            </dd>
            <dd v-else-if="f.key === 'currentProgress' && hasProgress" class="md-progress">
              <button class="btn btn-secondary" :disabled="locked" aria-label="Decrease progress" @click="stepProgress(-1)">−</button>
              <input
                class="input md-progress-input" type="number" min="0" step="1"
                :value="item.currentProgress ?? ''" :disabled="locked" @change="typeProgress"
              />
              <button class="btn btn-secondary" :disabled="locked" aria-label="Increase progress" @click="stepProgress(1)">+</button>
              <span v-if="item.total !== null" class="md-total">/ {{ item.total }}</span>
            </dd>
            <dd v-else-if="f.input === 'url' && !isEmpty(valueOf(f.key))">
              <a :href="String(valueOf(f.key))" target="_blank" rel="noopener">{{ valueOf(f.key) }}</a>
            </dd>
            <dd v-else-if="f.input === 'labels' && !isEmpty(valueOf(f.key))" class="md-tags">
              <span v-for="l in (valueOf(f.key) as string[])" :key="l" class="tag tag-neutral">{{ l }}</span>
            </dd>
            <dd v-else :class="{ 'md-long': f.input === 'longtext' }">{{ text(f) }}</dd>
          </template>
        </dl>

        <div v-if="info.childKind && item.parentId === null" class="md-children">
          <h3 class="md-sub">{{ info.childKind }}s</h3>
          <p v-if="!item.children?.length" class="md-muted">None yet.</p>
          <ul v-else class="md-child-list">
            <li v-for="c in item.children" :key="c.id">
              <button class="md-child" @click="openChild(c.id)">
                <span class="md-child-name">{{ c.name ?? '—' }}</span>
                <span class="md-muted">{{ c.status ?? '—' }}</span>
                <span class="md-muted">{{ c.currentProgress ?? '—' }} / {{ c.total ?? '—' }}</span>
              </button>
            </li>
          </ul>
        </div>

        <div class="md-foot">
          <button v-if="info.hasCaughtUp" class="btn btn-secondary" :disabled="locked" @click="caughtUp">Caught up</button>
          <button class="btn btn-secondary" :disabled="locked" @click="editing = true">Edit</button>
          <button class="btn btn-ghost md-delete" :disabled="locked" @click="remove">Delete</button>
        </div>
      </template>
      <p v-else-if="loading" class="md-muted">Loading…</p>
      <button v-else-if="error" class="btn btn-secondary md-retry" @click="load(lastId)">Retry</button>

      <EditMediaDialog v-if="editing && item" :item="item" :info="info" @close="editing = false" @saved="onEdited" />
    </aside>
  </div>
</template>

<style scoped>
@keyframes md-in {
  from { transform: translateX(24px); opacity: 0; }
  to { transform: translateX(0); opacity: 1; }
}
.md-layer { position: fixed; inset: 0; z-index: 100; display: flex; justify-content: flex-end; }
.md-backdrop { position: absolute; inset: 0; background: color-mix(in srgb, var(--color-neutral-900) 28%, transparent); }
.md-drawer {
  position: relative; width: min(460px, 100%); height: 100%; overflow-y: auto;
  background: var(--color-surface); box-shadow: var(--shadow-lg); padding: var(--space-5);
  display: flex; flex-direction: column; gap: var(--space-4); animation: md-in 180ms ease-out;
}
.md-head { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--space-2); }
.md-titles { min-width: 0; flex: 1; }
.md-back { background: none; border: none; padding: 0; cursor: pointer; font: inherit; font-size: 12px; color: var(--color-accent-700); margin-bottom: 6px; }
.md-back:hover { text-decoration: underline; }
.md-kind { font-size: 11px; letter-spacing: 0.1em; text-transform: uppercase; color: var(--color-neutral-600); margin: 0 0 6px; }
.md-title { font-family: var(--font-heading); font-weight: 400; font-size: 26px; line-height: 1.15; margin: 0; overflow-wrap: anywhere; }
.md-title-muted { color: var(--color-neutral-500); }
.md-notice { color: var(--color-accent-700); font-size: 13px; margin: var(--space-2) 0 0; }
.md-error { font-size: 13px; color: var(--color-accent-2-700); margin: 0; }
.md-muted { font-size: 13px; color: var(--color-neutral-500); margin: 0; }
.md-fields { display: grid; grid-template-columns: 120px 1fr; gap: var(--space-2) var(--space-3); margin: 0; align-items: center; }
.md-fields dt { font-size: 12px; color: var(--color-neutral-600); }
.md-fields dd { margin: 0; font-size: 14px; overflow-wrap: anywhere; }
.md-long { white-space: pre-wrap; }
.md-tags { display: flex; flex-wrap: wrap; gap: var(--space-1); }
.md-progress { display: flex; align-items: center; gap: var(--space-2); }
.md-progress-input { width: 80px; }
.md-total { font-size: 13px; color: var(--color-neutral-600); }
.md-sub { font-size: 12px; letter-spacing: 0.1em; text-transform: uppercase; color: var(--color-neutral-600); margin: 0 0 var(--space-2); }
.md-child-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: var(--space-1); }
.md-child {
  display: flex; gap: var(--space-3); width: 100%; text-align: left; cursor: pointer; padding: var(--space-2);
  background: none; border: 1px solid var(--color-divider); border-radius: var(--radius-md); font: inherit;
}
.md-child:hover { border-color: var(--color-accent); }
.md-child-name { flex: 1; min-width: 0; }
.md-foot { display: flex; gap: var(--space-2); margin-top: auto; padding-top: var(--space-3); border-top: 1px solid var(--color-divider); }
.md-delete { margin-left: auto; color: var(--color-accent-2-700); }
.md-retry { align-self: flex-start; }
</style>
