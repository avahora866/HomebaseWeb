<script setup lang="ts">
import { computed } from 'vue'
import { labelOptions, ratingSteps } from './logic'
import { emptyFilters } from './types'
import type { MediaFilters, MediaItem, MediaTypeInfo } from './types'

const props = defineProps<{ info: MediaTypeInfo; items: MediaItem[]; modelValue: MediaFilters }>()
const emit = defineEmits<{ 'update:modelValue': [MediaFilters] }>()

type OptionKey = 'status' | 'publicationStatus' | 'kind'
const OPTION_KEYS: OptionKey[] = ['status', 'publicationStatus', 'kind']
const LABEL_KEYS = ['fandoms', 'tags', 'genres']

function fieldLabel(key: string): string {
  return [...props.info.fields, ...props.info.readOnly].find((f) => f.key === key)?.label ?? key
}

const optionFilters = computed(() =>
  props.info.filters
    .filter((k): k is OptionKey => (OPTION_KEYS as string[]).includes(k))
    .map((key) => ({
      key,
      label: fieldLabel(key),
      options: key === 'status' ? props.info.statuses : key === 'publicationStatus' ? props.info.publicationStatuses : props.info.kinds,
    })),
)

const labelFilters = computed(() =>
  props.info.filters
    .filter((k) => LABEL_KEYS.includes(k))
    .map((key) => ({ key, label: fieldLabel(key), options: labelOptions(props.items, key) })),
)

const hasRating = computed(() => props.info.filters.includes('rating'))
const hasAnimated = computed(() => props.info.filters.includes('animated'))
const steps = computed(() => ratingSteps(props.info.wholeStarsOnly).filter((s) => s > 0))

const active = computed(() => {
  const f = props.modelValue
  return (
    f.search !== '' ||
    Object.values(f.options).some((v) => v.length) ||
    Object.values(f.labels).some((v) => v.length) ||
    f.minRating !== null ||
    f.animated !== 'all'
  )
})

function update(patch: Partial<MediaFilters>) {
  emit('update:modelValue', { ...props.modelValue, ...patch })
}

function toggle(group: 'options' | 'labels', key: string, value: string, on: boolean) {
  const current = props.modelValue[group][key] ?? []
  const next = on ? [...current, value] : current.filter((v) => v !== value)
  update({ [group]: { ...props.modelValue[group], [key]: next } })
}

function isChecked(group: 'options' | 'labels', key: string, value: string): boolean {
  return (props.modelValue[group][key] ?? []).includes(value)
}

const ratingValue = computed({
  get: () => (props.modelValue.minRating === null ? 'any' : String(props.modelValue.minRating)),
  set: (v: string) => update({ minRating: v === 'any' ? null : v === 'unrated' ? 'unrated' : Number(v) }),
})

function onChecked(group: 'options' | 'labels', key: string, value: string, e: Event) {
  toggle(group, key, value, (e.target as HTMLInputElement).checked)
}

</script>

<template>
  <div class="mf-panel">
    <div class="mf-row">
      <div class="field mf-search">
        <label for="mf-search">Search</label>
        <input
          id="mf-search"
          class="input"
          :value="modelValue.search"
          placeholder="Search by name…"
          @input="update({ search: ($event.target as HTMLInputElement).value })"
        />
      </div>
      <div v-if="hasRating" class="field mf-select">
        <label for="mf-rating">Rating</label>
        <select id="mf-rating" class="input" v-model="ratingValue">
          <option value="any">Any</option>
          <option value="unrated">Unrated</option>
          <option v-for="s in steps" :key="s" :value="String(s)">≥ {{ s }}</option>
        </select>
      </div>
      <div v-if="hasAnimated" class="field mf-select">
        <label for="mf-animated">Animation</label>
        <select
          id="mf-animated"
          class="input"
          :value="modelValue.animated"
          @change="update({ animated: ($event.target as HTMLSelectElement).value as MediaFilters['animated'] })"
        >
          <option value="all">All</option>
          <option value="animated">Animated</option>
          <option value="live">Live action</option>
        </select>
      </div>
      <button class="btn btn-ghost" :disabled="!active" @click="emit('update:modelValue', emptyFilters())">
        Clear filters
      </button>
    </div>

    <div v-for="g in optionFilters" :key="g.key" class="mf-group">
      <span class="mf-group-label">{{ g.label }}</span>
      <label v-for="o in g.options" :key="o" class="mf-check">
        <input type="checkbox" :checked="isChecked('options', g.key, o)" @change="onChecked('options', g.key, o, $event)" />
        {{ o }}
      </label>
    </div>

    <div v-for="g in labelFilters" :key="g.key" class="mf-group">
      <span class="mf-group-label">{{ g.label }}</span>
      <span v-if="!g.options.length" class="mf-none">None yet</span>
      <div v-else class="mf-scroll">
        <label v-for="o in g.options" :key="o" class="mf-check">
          <input type="checkbox" :checked="isChecked('labels', g.key, o)" @change="onChecked('labels', g.key, o, $event)" />
          {{ o }}
        </label>
      </div>
    </div>
  </div>
</template>

<style scoped>
.mf-panel { display: flex; flex-direction: column; gap: var(--space-3); margin-bottom: var(--space-4); }
.mf-row { display: flex; align-items: flex-end; gap: var(--space-4); flex-wrap: wrap; }
.mf-search { width: 260px; }
.mf-select { width: 160px; }
.mf-group { display: flex; align-items: baseline; gap: var(--space-3); flex-wrap: wrap; }
.mf-group-label { font-size: 11px; letter-spacing: 0.1em; text-transform: uppercase; color: var(--color-neutral-600); min-width: 110px; }
.mf-check { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; cursor: pointer; }
.mf-scroll { display: flex; flex-wrap: wrap; gap: var(--space-2) var(--space-3); max-height: 96px; overflow-y: auto; flex: 1; }
.mf-none { font-size: 13px; color: var(--color-neutral-500); }
</style>
