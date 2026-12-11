<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { createItem } from './api'
import { useMediaStore } from './store'
import type { MediaItem, MediaTypeInfo } from './types'

const props = defineProps<{ info: MediaTypeInfo }>()
const emit = defineEmits<{ close: []; created: [item: MediaItem] }>()

const store = useMediaStore()
const value = ref('')
const status = ref(props.info.todoStatus)
const saving = ref(false)
const error = ref<string | null>(null)

const ADD_BY_LABEL: Record<string, string> = { link: 'Link', isbn: 'ISBN', name: 'Name' }
const addByLabel = computed(() => ADD_BY_LABEL[props.info.addBy] ?? props.info.addBy)

const valueInput = ref<HTMLInputElement | null>(null)
onMounted(() => valueInput.value?.focus())

const invalid = computed(() => !value.value.trim())

/** Closing mid-save would drop the `created` emit. */
function close() {
  if (!saving.value) emit('close')
}

async function save() {
  if (invalid.value || saving.value) return
  saving.value = true
  error.value = null
  try {
    const item = await createItem({
      mediaType: props.info.type,
      [props.info.addBy]: value.value.trim(),
      status: status.value,
    })
    store.addItem(item)
    emit('created', item)
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Failed to add'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="dialog-backdrop" @click="close" @keydown.esc="close">
    <div class="dialog" @click.stop>
      <div class="dialog-title">Add {{ info.label }}</div>
      <div class="dialog-body am-body">
        <div class="field">
          <label for="am-value">{{ addByLabel }}</label>
          <input id="am-value" class="input" ref="valueInput" v-model="value" @keydown.enter="save" />
        </div>
        <div class="field">
          <label for="am-status">Status</label>
          <select id="am-status" class="input" v-model="status">
            <option v-for="s in info.statuses" :key="s" :value="s">{{ s }}</option>
          </select>
        </div>
      </div>
      <p v-if="error" class="am-error">{{ error }}</p>
      <div class="dialog-actions">
        <button class="btn btn-ghost" :disabled="saving" @click="close">Cancel</button>
        <button class="btn btn-primary" :disabled="invalid || saving" @click="save">
          {{ saving ? 'Adding…' : 'Add' }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.am-body { display: flex; flex-direction: column; gap: var(--space-3); }
.am-error { font-size: 13px; color: var(--color-accent-2-700); margin: 0; }
</style>
