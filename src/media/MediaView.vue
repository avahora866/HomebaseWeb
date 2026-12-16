<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import AddMediaDialog from './AddMediaDialog.vue'
import MediaDrawer from './MediaDrawer.vue'
import MediaFilters from './MediaFilters.vue'
import UpdateRunPanel from './UpdateRunPanel.vue'
import UpdatedList from './UpdatedList.vue'
import { displayName, filterItems, sortItems } from './logic'
import { useMediaStore } from './store'
import { emptyFilters } from './types'
import type { MediaItem, MediaTypeKey } from './types'

type Sort = 'name' | 'rating' | 'logDate'

const SORT_LABEL: Record<string, string> = { name: 'Name', rating: 'Rating', logDate: 'Last checked' }
const ANIMATED_LABEL = { true: 'Animated', false: 'Live action' }

const store = useMediaStore()
const selectedType = ref<MediaTypeKey | null>(null)
const sort = ref<Sort>('name')
const adding = ref(false)
const selectedId = ref<number | null>(null)
/** The "Updated" list across all types is showing instead of one type. */
const showUpdated = ref(false)
/** Type of the item open from the Updated list (its drawer needs that type's rules). */
const updatedItemType = ref<MediaTypeKey | null>(null)
/** The item just added; its drawer shows the weekly-update notice. */
const newItemId = ref<number | null>(null)

const info = computed(() => (selectedType.value ? store.typeInfo(selectedType.value) : undefined))
const drawerInfo = computed(() =>
  showUpdated.value ? (updatedItemType.value ? store.typeInfo(updatedItemType.value) : undefined) : info.value,
)
const items = computed<MediaItem[] | undefined>(() => (selectedType.value ? store.itemsByType[selectedType.value] : undefined))

const filters = computed(() => {
  const t = selectedType.value
  return t ? store.filtersByType[t] ?? emptyFilters() : emptyFilters()
})
function setFilters(next: ReturnType<typeof emptyFilters>) {
  if (selectedType.value) store.filtersByType[selectedType.value] = next
}

const topLevelCount = computed(() => (items.value ?? []).filter((i) => i.parentId === null).length)
const shown = computed(() => sortItems(filterItems(items.value ?? [], filters.value), sort.value))

const sorts = computed(() => (info.value?.sorts ?? []).filter((s): s is Sort => s in SORT_LABEL))

const hasProgress = computed(() => info.value?.fields.some((f) => f.key === 'currentProgress') ?? false)
const extraColumns = computed(() =>
  (info.value?.filters ?? [])
    .filter((k) => k !== 'status' && k !== 'rating')
    .slice(0, 2)
    .map((key) => ({ key, label: [...info.value!.fields, ...info.value!.readOnly].find((f) => f.key === key)?.label ?? key })),
)

const showLoading = computed(() => !items.value && store.loading && !store.error)
const refreshing = computed(() => !!items.value && store.loading)

function stars(rating: number | null): string {
  if (rating === null) return '—'
  if (rating === 0) return '☆'
  return '★'.repeat(Math.floor(rating)) + (rating % 1 >= 0.5 ? '½' : '')
}

function cell(item: MediaItem, key: string): string {
  const v = (item as unknown as Record<string, unknown>)[key]
  if (key === 'animated') return typeof v === 'boolean' ? ANIMATED_LABEL[String(v) as 'true' | 'false'] : '—'
  if (Array.isArray(v)) return v.length ? v.join(', ') : '—'
  return v === null || v === undefined || v === '' ? '—' : String(v)
}

function progress(item: MediaItem): string {
  return `${item.currentProgress ?? '—'} / ${item.total ?? '—'}`
}

function openUpdated() {
  showUpdated.value = true
  selectedId.value = null
  updatedItemType.value = null
  void store.loadUpdated()
}

function openFromUpdated(item: MediaItem) {
  updatedItemType.value = item.mediaType
  selectedId.value = item.id
}

function open(type: MediaTypeKey) {
  showUpdated.value = false
  selectedType.value = type
  selectedId.value = null
  newItemId.value = null
  store.filtersByType[type] ??= emptyFilters()
  if (store.itemsByType[type]) store.clearError()
  void store.loadItems(type)
}

async function start() {
  void store.loadUpdated()
  await store.loadTypes()
  if (!selectedType.value && store.types.length) open(store.types[0]!.type)
}

function retry() {
  void start().then(() => {
    if (selectedType.value) void store.loadItems(selectedType.value, true)
  })
}

function refresh() {
  if (selectedType.value) void store.loadItems(selectedType.value, true)
}

/** Reload what a finished update covered, so new chapters show without a manual refresh. */
function onRunCompleted(type: MediaTypeKey | 'ALL' | null) {
  void store.loadUpdated()
  for (const t of Object.keys(store.itemsByType) as MediaTypeKey[]) {
    if (type === null || type === 'ALL' || type === t) void store.loadItems(t, true)
  }
}

function onCreated(item: MediaItem) {
  adding.value = false
  selectedId.value = item.id
  newItemId.value = item.id
}

watch(selectedId, (id) => {
  if (id !== newItemId.value) newItemId.value = null
})

watch(sorts, (s) => {
  if (s.length && !s.includes(sort.value)) sort.value = s[0]!
})

onMounted(start)
</script>

<template>
  <div class="media-wrap">
    <p class="fin-kicker">Media</p>
    <h1 class="fin-title">Media</h1>

    <div v-if="store.types.length" class="media-types">
      <button class="btn" :class="showUpdated ? 'btn-primary' : 'btn-secondary'" @click="openUpdated">
        Updated<span v-if="store.updated" class="media-badge">{{ store.updated.length }}</span>
      </button>
      <button
        v-for="t in store.types"
        :key="t.type"
        class="btn"
        :class="!showUpdated && t.type === selectedType ? 'btn-primary' : 'btn-secondary'"
        @click="open(t.type)"
      >
        {{ t.label }}
      </button>
    </div>

    <UpdateRunPanel v-if="store.types.length" :types="store.types" :selected-type="showUpdated ? null : selectedType" @completed="onRunCompleted" />

    <p v-if="store.error" class="media-error">
      {{ store.error }}
      <button class="btn btn-secondary" @click="retry">Retry</button>
    </p>

    <UpdatedList v-if="showUpdated" :selected-id="selectedId" @open="openFromUpdated" />

    <template v-else-if="info && items">
      <MediaFilters :info="info" :items="items" :model-value="filters" @update:model-value="setFilters" />

      <div class="media-bar">
        <span class="media-count">{{ shown.length }} of {{ topLevelCount }}</span>
        <span v-if="refreshing" class="media-hint">Refreshing…</span>
        <div class="field media-sort">
          <label for="media-sort">Sort</label>
          <select id="media-sort" class="input" v-model="sort">
            <option v-for="s in sorts" :key="s" :value="s">{{ SORT_LABEL[s] }}</option>
          </select>
        </div>
        <button class="btn btn-secondary" :disabled="store.loading" @click="refresh">Refresh</button>
        <button class="btn btn-primary" @click="adding = true">+ Add</button>
      </div>

      <table class="table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Status</th>
            <th>Rating</th>
            <th v-if="hasProgress">Progress</th>
            <th v-for="c in extraColumns" :key="c.key">{{ c.label }}</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="item in shown"
            :key="item.id"
            class="media-row"
            :class="{ selected: item.id === selectedId }"
            @click="selectedId = item.id"
          >
            <td :class="{ 'media-muted': !item.name }">{{ displayName(item) ?? '—' }}</td>
            <td>{{ item.status ?? '—' }}</td>
            <td>{{ stars(item.rating) }}</td>
            <td v-if="hasProgress">{{ progress(item) }}</td>
            <td v-for="c in extraColumns" :key="c.key">{{ cell(item, c.key) }}</td>
          </tr>
          <tr v-if="!shown.length">
            <td :colspan="3 + (hasProgress ? 1 : 0) + extraColumns.length" class="media-empty">Nothing matches.</td>
          </tr>
        </tbody>
      </table>
    </template>
    <p v-else-if="showLoading && !showUpdated" class="media-hint">{{ store.waking ? 'Waking Homebase up…' : 'Loading…' }}</p>

    <MediaDrawer
      v-if="selectedId !== null && drawerInfo"
      :id="selectedId"
      :info="drawerInfo"
      :notice="selectedId === newItemId ? 'The rest is filled in by the next weekly update.' : null"
      @close="selectedId = null"
    />
    <AddMediaDialog v-if="adding && info && !showUpdated" :info="info" @close="adding = false" @created="onCreated" />
  </div>
</template>

<style scoped>
.fin-kicker { font-family: var(--font-body); font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: var(--color-accent-700); margin: 0 0 var(--space-2); }
.fin-title { font-family: var(--font-heading); font-weight: 400; font-size: clamp(28px, 3.4vw, 44px); margin: 0 0 var(--space-6); }
.media-wrap { max-width: 1180px; margin: 0 auto; padding: var(--space-8) var(--space-6) var(--space-9); }
.media-badge { margin-left: 6px; font-size: 12px; padding: 0 6px; border-radius: 9px; background: color-mix(in srgb, currentColor 15%, transparent); }
.media-types { display: flex; gap: var(--space-2); flex-wrap: wrap; margin-bottom: var(--space-5); }
.media-bar { display: flex; align-items: flex-end; gap: var(--space-4); margin-bottom: var(--space-3); }
.media-count { font-size: 14px; color: var(--color-neutral-600); margin-right: auto; align-self: center; }
.media-sort { width: 160px; }
.media-hint { font-size: 13px; color: var(--color-neutral-500); align-self: center; }
.media-error { color: var(--color-accent-2-700); display: flex; align-items: center; gap: var(--space-3); }
.media-muted { color: var(--color-neutral-500); }
.media-row { cursor: pointer; }
.media-row.selected { background: color-mix(in srgb, var(--color-accent) 10%, transparent); }
.media-empty { text-align: center; color: var(--color-neutral-500); }
</style>
