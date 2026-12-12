<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import FilterDropdown from './FilterDropdown.vue'
import { filterSummary, labelOptions, matchOptions, ratingSteps } from './logic'
import { emptyFilters } from './types'
import type { MediaFilters, MediaItem, MediaTypeInfo } from './types'

const props = defineProps<{ info: MediaTypeInfo; items: MediaItem[]; modelValue: MediaFilters }>()
const emit = defineEmits<{ 'update:modelValue': [MediaFilters] }>()

type OptionKey = 'status' | 'publicationStatus' | 'kind'
const OPTION_KEYS: OptionKey[] = ['status', 'publicationStatus', 'kind']
const LABEL_KEYS = ['fandoms', 'tags', 'genres']

/** Which dropdown is open (one at a time), and the search text inside label dropdowns. */
const openKey = ref<string | null>(null)
const query = ref('')

watch(
  () => props.info.type,
  () => {
    openKey.value = null
    query.value = ''
  },
)

function toggleOpen(key: string) {
  query.value = ''
  openKey.value = openKey.value === key ? null : key
}
function close(key: string) {
  if (openKey.value === key) {
    openKey.value = null
    query.value = ''
  }
}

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

const ratingChoices = computed(() => [
  { value: 'any', label: 'Any' },
  { value: 'unrated', label: 'Unrated' },
  ...steps.value.map((s) => ({ value: String(s), label: `≥ ${s}` })),
])
const animatedChoices: { value: MediaFilters['animated']; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'animated', label: 'Animated' },
  { value: 'live', label: 'Live action' },
]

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

function selected(group: 'options' | 'labels', key: string): string[] {
  return props.modelValue[group][key] ?? []
}

function onChecked(group: 'options' | 'labels', key: string, value: string, e: Event) {
  const on = (e.target as HTMLInputElement).checked
  const current = selected(group, key)
  const next = on ? [...current, value] : current.filter((v) => v !== value)
  update({ [group]: { ...props.modelValue[group], [key]: next } })
}

const ratingValue = computed(() => (props.modelValue.minRating === null ? 'any' : String(props.modelValue.minRating)))
const ratingSummary = computed(() => ratingChoices.value.find((c) => c.value === ratingValue.value)?.label ?? 'Any')
const animatedSummary = computed(() => animatedChoices.find((c) => c.value === props.modelValue.animated)?.label ?? 'All')

function pickRating(v: string) {
  update({ minRating: v === 'any' ? null : v === 'unrated' ? 'unrated' : Number(v) })
  close('rating')
}
function pickAnimated(v: MediaFilters['animated']) {
  update({ animated: v })
  close('animated')
}
</script>

<template>
  <div class="mf-row">
    <div class="field mf-search">
      <label for="mf-search" class="sr-only">Search</label>
      <input
        id="mf-search"
        class="input"
        :value="modelValue.search"
        placeholder="Search by name…"
        @input="update({ search: ($event.target as HTMLInputElement).value })"
      />
    </div>

    <FilterDropdown
      v-for="g in optionFilters"
      :key="g.key"
      :label="g.label"
      :summary="filterSummary(selected('options', g.key))"
      :active="selected('options', g.key).length > 0"
      :open="openKey === g.key"
      @toggle="toggleOpen(g.key)"
      @close="close(g.key)"
    >
      <label v-for="o in g.options" :key="o" class="mf-check">
        <input type="checkbox" :checked="selected('options', g.key).includes(o)" @change="onChecked('options', g.key, o, $event)" />
        {{ o }}
      </label>
    </FilterDropdown>

    <FilterDropdown
      v-for="g in labelFilters"
      :key="g.key"
      :label="g.label"
      :summary="g.options.length ? filterSummary(selected('labels', g.key)) : 'None yet'"
      :active="selected('labels', g.key).length > 0"
      :disabled="!g.options.length"
      :open="openKey === g.key && g.options.length > 0"
      @toggle="toggleOpen(g.key)"
      @close="close(g.key)"
    >
      <input v-model="query" class="input mf-query" :placeholder="`Search ${g.label.toLowerCase()}…`" />
      <div class="mf-list">
        <label v-for="o in matchOptions(g.options, query)" :key="o" class="mf-check">
          <input type="checkbox" :checked="selected('labels', g.key).includes(o)" @change="onChecked('labels', g.key, o, $event)" />
          {{ o }}
        </label>
        <p v-if="!matchOptions(g.options, query).length" class="mf-none">No matches</p>
      </div>
    </FilterDropdown>

    <FilterDropdown
      v-if="hasRating"
      label="Rating"
      :summary="ratingSummary"
      :active="modelValue.minRating != null"
      :open="openKey === 'rating'"
      @toggle="toggleOpen('rating')"
      @close="close('rating')"
    >
      <button
        v-for="c in ratingChoices"
        :key="c.value"
        type="button"
        class="mf-choice"
        :class="{ selected: c.value === ratingValue }"
        @click="pickRating(c.value)"
      >
        {{ c.label }}
      </button>
    </FilterDropdown>

    <FilterDropdown
      v-if="hasAnimated"
      label="Animation"
      :summary="animatedSummary"
      :active="modelValue.animated != null"
      :open="openKey === 'animated'"
      @toggle="toggleOpen('animated')"
      @close="close('animated')"
    >
      <button
        v-for="c in animatedChoices"
        :key="c.value"
        type="button"
        class="mf-choice"
        :class="{ selected: c.value === modelValue.animated }"
        @click="pickAnimated(c.value)"
      >
        {{ c.label }}
      </button>
    </FilterDropdown>

    <button class="btn btn-ghost" :disabled="!active" @click="emit('update:modelValue', emptyFilters())">
      Clear filters
    </button>
  </div>
</template>

<style scoped>
.mf-row { display: flex; align-items: center; gap: var(--space-2) var(--space-3); flex-wrap: wrap; margin-bottom: var(--space-4); }
.mf-search { width: 240px; margin: 0; }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
.mf-query { width: 100%; margin-bottom: var(--space-2); }
.mf-list { max-height: 260px; overflow-y: auto; display: flex; flex-direction: column; }
.mf-check { display: flex; align-items: center; gap: 8px; font-size: 13px; padding: 4px 2px; cursor: pointer; }
.mf-choice { display: block; width: 100%; text-align: left; font-size: 13px; padding: 6px 8px; background: none; border: none; cursor: pointer; border-radius: 4px; }
.mf-choice:hover { background: var(--color-surface); }
.mf-choice.selected { color: var(--color-accent-700); font-weight: 600; }
.mf-none { font-size: 13px; color: var(--color-neutral-500); margin: 4px 2px; }
</style>
