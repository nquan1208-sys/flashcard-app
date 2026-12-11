<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { maxImageBytes } from '../lib/adminMedia.ts'
import type { ImageChoice } from '../lib/adminMedia.ts'
import AdminImage from './AdminImage.vue'

const choice = defineModel<ImageChoice>()
const props = defineProps<{ saved?: string | null; label: string }>()
const emit = defineEmits<{ authError: [status: number] }>()
const { t } = useI18n()
const hint = useId()
const error = ref('')
const source = computed(() => choice.value === undefined ? props.saved : choice.value)

watch(() => props.saved, () => { error.value = '' })

function select(event: Event) {
  const input = event.currentTarget as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  error.value = file.size > maxImageBytes ? 'tooLarge' : file.size === 0 ? 'invalidImage' : ''
  if (!error.value) choice.value = file
}

function remove() {
  error.value = ''
  choice.value = null
}
</script>

<template>
  <div class="grid grid-cols-1 gap-2">
    <label class="grid grid-cols-1 gap-1">
      {{ label }}
      <input type="file" class="w-full min-w-0" accept="image/jpeg,image/png,image/webp"
        :aria-describedby="hint" @change="select">
    </label>
    <small :id="hint">{{ t('media.hint') }}</small>
    <p v-if="error" role="alert">{{ t('media.' + error) }}</p>
    <AdminImage v-if="source" :source="source" :label="label" @auth-error="emit('authError', $event)" />
    <UButton v-if="source" class="justify-self-start" type="button" variant="outline"
      :aria-label="t('media.removeLabel', { label })" @click="remove">{{ t('media.remove') }}</UButton>
  </div>
</template>
