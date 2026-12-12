<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'

const props = defineProps<{ label: string; summary: string; open: boolean; disabled?: boolean; active?: boolean }>()
const emit = defineEmits<{ toggle: []; close: [] }>()

const root = ref<HTMLElement | null>(null)

function onDocumentClick(e: MouseEvent) {
  if (root.value && !root.value.contains(e.target as Node)) emit('close')
}
function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') emit('close')
}

function listen(on: boolean) {
  if (on) {
    document.addEventListener('mousedown', onDocumentClick)
    document.addEventListener('keydown', onKey)
  } else {
    document.removeEventListener('mousedown', onDocumentClick)
    document.removeEventListener('keydown', onKey)
  }
}

watch(() => props.open, listen, { immediate: true })
// Focus the first text box (the search) when the popover opens.
watch(
  () => props.open,
  async (on) => {
    if (!on) return
    await nextTick()
    root.value?.querySelector<HTMLInputElement>('.fd-pop input[type="text"], .fd-pop input:not([type])')?.focus()
  },
)
onBeforeUnmount(() => listen(false))
</script>

<template>
  <div ref="root" class="fd">
    <button
      type="button"
      class="input fd-button"
      :class="{ 'fd-active': active }"
      :disabled="disabled"
      :aria-expanded="open"
      @click="emit('toggle')"
    >
      <span class="fd-label">{{ label }}:</span>
      <span class="fd-summary">{{ summary }}</span>
      <span class="fd-caret" aria-hidden="true">▾</span>
    </button>
    <div v-if="open" class="fd-pop" role="dialog" :aria-label="label">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.fd { position: relative; }
.fd-button { display: inline-flex; align-items: center; gap: 6px; cursor: pointer; white-space: nowrap; max-width: 240px; }
.fd-button:disabled { cursor: default; opacity: 0.6; }
.fd-label { color: var(--color-neutral-600); }
.fd-summary { overflow: hidden; text-overflow: ellipsis; }
.fd-active .fd-summary { color: var(--color-accent-700); font-weight: 600; }
.fd-caret { font-size: 11px; color: var(--color-neutral-500); }
.fd-pop {
  position: absolute; top: calc(100% + 4px); left: 0; z-index: 20; min-width: 220px; max-width: 320px;
  background: var(--color-bg); border: 1px solid var(--color-neutral-200); border-radius: 6px;
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.12); padding: var(--space-2, 8px);
}
</style>
