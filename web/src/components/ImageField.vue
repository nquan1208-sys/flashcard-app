<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ImageChoice } from '../lib/adminMedia.ts'
import { imageSchema } from '../utils/formValidation.ts'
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
  const result = imageSchema.safeParse(file)
  error.value = result.error?.issues[0]?.message ?? ''
  if (result.success) choice.value = result.data
}

function remove() {
  error.value = ''
  choice.value = null
}
</script>

<template>
  <div class="image-field">
    <label>
      {{ label }}
      <input type="file" class="admin-input" accept="image/jpeg,image/png,image/webp"
        :aria-describedby="hint" @change="select">
    </label>
    <small :id="hint">{{ t('media.hint') }}</small>
    <p v-if="error" role="alert">{{ t('media.' + error) }}</p>
    <AdminImage v-if="source" :source="source" :label="label" @auth-error="emit('authError', $event)" />
    <UButton v-if="source" class="button-outline justify-self-start" type="button" color="neutral" variant="outline"
      :aria-label="t('media.removeLabel', { label })" @click="remove">{{ t('media.remove') }}</UButton>
  </div>
</template>

<style scoped>
.image-field, label { display: grid; grid-template-columns: minmax(0, 1fr); gap: 6px; }
label { font-size: 13px; font-weight: 700; }
small { color: var(--muted); font-size: 12px; overflow-wrap: anywhere; }
.image-field :deep(img) { max-height: 110px; border-radius: 10px; }
</style>
