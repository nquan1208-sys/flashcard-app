<script setup lang="ts">
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { downloadImage, ImageRequestError } from '../lib/adminMedia.ts'

const props = defineProps<{ source?: File | string | null; label: string }>()
const emit = defineEmits<{ authError: [status: number] }>()
const { t } = useI18n()
const src = ref('')
const loading = ref(false)
const failed = ref(false)
const retry = ref(0)

watch([() => props.source, retry], async ([source], _, onCleanup) => {
  src.value = ''
  failed.value = false
  loading.value = false
  if (!source) return

  const request = new AbortController()
  let objectUrl: string | undefined
  onCleanup(() => {
    request.abort()
    if (objectUrl) URL.revokeObjectURL(objectUrl)
  })

  try {
    loading.value = typeof source === 'string'
    const blob = typeof source === 'string' ? await downloadImage(source, request.signal) : source
    if (request.signal.aborted) return
    objectUrl = URL.createObjectURL(blob)
    src.value = objectUrl
  } catch (error) {
    if (request.signal.aborted) return
    if (error instanceof ImageRequestError && (error.status === 401 || error.status === 403)) {
      emit('authError', error.status)
    }
    failed.value = true
  } finally {
    if (!request.signal.aborted) loading.value = false
  }
}, { immediate: true })
</script>

<template>
  <img v-if="src && !failed" :src="src" :alt="label" class="max-h-48 max-w-full object-contain" @error="failed = true">
  <slot v-else name="fallback">
    <p v-if="loading" role="status">{{ t('media.loading') }}</p>
    <div v-else-if="failed">
      <p role="alert">{{ t('media.loadError') }}</p>
      <UButton v-if="typeof source === 'string'" type="button" variant="ghost" @click="retry++">{{ t('retry') }}</UButton>
    </div>
  </slot>
</template>
