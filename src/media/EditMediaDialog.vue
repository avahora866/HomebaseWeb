<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { patchItem } from './api'
import RatingStars from './RatingStars.vue'
import { buildPatch, labelOptions } from './logic'
import { useMediaStore } from './store'
import type { FieldInfo, MediaItem, MediaTypeInfo } from './types'

const props = defineProps<{ item: MediaItem; info: MediaTypeInfo }>()
const emit = defineEmits<{ close: []; saved: [item: MediaItem] }>()

const store = useMediaStore()
const original = props.item as unknown as Record<string, unknown>

function initial(f: FieldInfo): unknown {
  const v = original[f.key]
  if (f.input === 'labels') return Array.isArray(v) ? [...(v as string[])] : []
  return v ?? (f.input === 'boolean' ? null : f.input === 'rating' ? null : '')
}

const draft = reactive<Record<string, unknown>>(Object.fromEntries(props.info.fields.map((f) => [f.key, initial(f)])))
const labelDraft = reactive<Record<string, string>>({})
const saving = ref(false)
const error = ref<string | null>(null)

const optionsFor = computed<Record<string, string[]>>(() => ({
  status: props.info.statuses,
  publicationStatus: props.info.publicationStatuses,
  kind: props.info.kinds,
}))

function labels(key: string): string[] {
  return draft[key] as string[]
}
function addLabel(key: string) {
  const value = (labelDraft[key] ?? '').trim()
  labelDraft[key] = ''
  if (value && !labels(key).some((l) => l.toLowerCase() === value.toLowerCase())) draft[key] = [...labels(key), value]
}
function removeLabel(key: string, value: string) {
  draft[key] = labels(key).filter((l) => l !== value)
}
function datalistOptions(key: string): string[] {
  return labelOptions(store.itemsByType[props.info.type] ?? [], key)
}

/** Closing mid-save would drop the `saved` emit, leaving the drawer stale. */
function close() {
  if (!saving.value) emit('close')
}

async function save() {
  if (saving.value) return
  for (const f of props.info.fields) if (f.input === 'labels' && labelDraft[f.key]?.trim()) addLabel(f.key)
  const patch = buildPatch(props.item, draft, props.info.fields)
  if (!Object.keys(patch).length) {
    emit('close')
    return
  }
  saving.value = true
  error.value = null
  try {
    const updated = await patchItem(props.item.id, patch)
    store.replaceItem(updated)
    emit('saved', updated)
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Failed to save'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="dialog-backdrop" @click="close" @keydown.esc="close">
    <div class="dialog" @click.stop>
      <div class="dialog-title">Edit {{ info.label }}</div>
      <div class="dialog-body em-body">
        <div v-for="f in info.fields" :key="f.key" class="field">
          <label :for="`em-${f.key}`">{{ f.label }}</label>

          <textarea v-if="f.input === 'longtext'" :id="`em-${f.key}`" class="input" rows="4" v-model="draft[f.key] as string" />
          <input
            v-else-if="f.input === 'number'"
            :id="`em-${f.key}`" class="input" type="number" min="0" step="1" v-model="draft[f.key] as string"
          />
          <input v-else-if="f.input === 'date'" :id="`em-${f.key}`" class="input" type="date" v-model="draft[f.key] as string" />
          <input
            v-else-if="f.input === 'boolean'"
            :id="`em-${f.key}`" type="checkbox"
            :checked="draft[f.key] === true"
            @change="draft[f.key] = ($event.target as HTMLInputElement).checked"
          />
          <RatingStars
            v-else-if="f.input === 'rating'"
            :model-value="draft[f.key] as number | null"
            :whole-stars-only="info.wholeStarsOnly"
            @update:model-value="draft[f.key] = $event"
          />
          <select v-else-if="f.input in optionsFor" :id="`em-${f.key}`" class="input" v-model="draft[f.key] as string">
            <option value="">None</option>
            <option v-for="o in optionsFor[f.input]" :key="o" :value="o">{{ o }}</option>
          </select>
          <div v-else-if="f.input === 'labels'" class="em-labels">
            <div class="em-chips">
              <span v-for="l in labels(f.key)" :key="l" class="tag tag-neutral">
                {{ l }}
                <button type="button" class="em-x" :aria-label="`Remove ${l}`" @click="removeLabel(f.key, l)">×</button>
              </span>
            </div>
            <input
              :id="`em-${f.key}`" class="input" :list="`em-list-${f.key}`" placeholder="Type and press Enter"
              v-model="labelDraft[f.key]" @keydown.enter.prevent="addLabel(f.key)"
            />
            <datalist :id="`em-list-${f.key}`">
              <option v-for="o in datalistOptions(f.key)" :key="o" :value="o" />
            </datalist>
          </div>
          <input v-else :id="`em-${f.key}`" class="input" :type="f.input === 'url' ? 'url' : 'text'" v-model="draft[f.key] as string" />
        </div>
      </div>
      <p v-if="error" class="em-error">{{ error }}</p>
      <div class="dialog-actions">
        <button class="btn btn-ghost" :disabled="saving" @click="close">Cancel</button>
        <button class="btn btn-primary" :disabled="saving" @click="save">{{ saving ? 'Saving…' : 'Save' }}</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.em-body { display: flex; flex-direction: column; gap: var(--space-3); max-height: 70vh; overflow-y: auto; }
.em-error { font-size: 13px; color: var(--color-accent-2-700); margin: 0; }
.em-labels { display: flex; flex-direction: column; gap: var(--space-2); }
.em-chips { display: flex; flex-wrap: wrap; gap: var(--space-1); }
.em-x { background: none; border: none; cursor: pointer; padding: 0 0 0 4px; color: inherit; }
</style>
