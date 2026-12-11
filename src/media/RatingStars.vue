<script setup lang="ts">
import { starValue } from './logic'

const props = defineProps<{ modelValue: number | null; wholeStarsOnly: boolean; disabled?: boolean }>()
const emit = defineEmits<{ 'update:modelValue': [value: number | null] }>()

function fill(index: number): 'full' | 'half' | 'empty' {
  const v = props.modelValue ?? 0
  if (v >= index) return 'full'
  if (v >= index - 0.5) return 'half'
  return 'empty'
}

function pick(index: number, event: MouseEvent) {
  if (props.disabled) return
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()
  const value = starValue(index, event.clientX - rect.left < rect.width / 2, props.wholeStarsOnly)
  emit('update:modelValue', value === props.modelValue ? null : value)
}
</script>

<template>
  <span class="stars" :class="{ disabled }" role="group" aria-label="Rating">
    <button
      v-for="i in 5"
      :key="i"
      type="button"
      class="star"
      :class="fill(i)"
      :disabled="disabled"
      :aria-label="`${i} stars`"
      @click="pick(i, $event)"
    >★</button>
    <span class="stars-text">{{ modelValue === null ? 'Unrated' : modelValue }}</span>
  </span>
</template>

<style scoped>
.stars { display: inline-flex; align-items: center; gap: 2px; }
.star {
  background: none; border: none; padding: 0 1px; cursor: pointer; font-size: 22px; line-height: 1;
  color: var(--color-neutral-300);
}
.star.full { color: var(--color-accent); }
.star.half {
  background: linear-gradient(90deg, var(--color-accent) 50%, var(--color-neutral-300) 50%);
  -webkit-background-clip: text; background-clip: text; color: transparent;
}
.star:disabled { cursor: default; }
.stars.disabled { opacity: 0.6; }
.stars-text { margin-left: var(--space-2); font-size: 13px; color: var(--color-neutral-600); }
</style>
