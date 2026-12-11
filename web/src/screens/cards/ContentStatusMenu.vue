<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Card } from '../../utils/cardContent.ts'
import type { DeckStatus } from '../../utils/deckContent.ts'

type Target = 'archived' | 'withdrawn' | 'draft'

const props = defineProps<{
  kind: 'deck' | 'card'
  status: DeckStatus | Card['status']
  disabled: boolean
  position?: number
}>()
const emit = defineEmits<{ confirm: [status: Target, reason: string | null] }>()
const { t } = useI18n()
const open = ref(false)
const target = ref<Target>('archived')
const reason = ref('')
const trimmedReason = computed(() => reason.value.trim())
const valid = computed(() => target.value !== 'withdrawn'
  || (trimmedReason.value.length > 0 && [...trimmedReason.value].length <= 500))
const items = computed(() => {
  const statuses: Target[] = []
  if (['draft', 'published', 'active'].includes(props.status)) statuses.push('archived')
  if (['published', 'active', 'archived'].includes(props.status)) statuses.push('withdrawn')
  if (['archived', 'withdrawn'].includes(props.status)) statuses.push('draft')
  return statuses.map(status => ({
    label: t('lifecycle.action.' + status),
    onSelect: () => {
      target.value = status
      reason.value = ''
      open.value = true
    },
  }))
})

function confirm() {
  if (!valid.value || props.disabled) return
  open.value = false
  emit('confirm', target.value, target.value === 'withdrawn' ? trimmedReason.value : null)
}
</script>

<template>
  <UDropdownMenu :items="items">
    <UButton type="button" variant="outline" :disabled="disabled"
      :aria-label="t(kind === 'deck' ? 'lifecycle.deck' : 'lifecycle.cardAt', { position })">
      {{ t(kind === 'deck' ? 'lifecycle.deck' : 'lifecycle.card') }}
    </UButton>
  </UDropdownMenu>
  <UModal v-model:open="open" :title="t('lifecycle.action.' + target)"
    :description="t('lifecycle.impact.' + kind + '.' + target)">
    <template #body>
      <form class="grid gap-4" @submit.prevent="confirm">
        <label v-if="target === 'withdrawn'" class="grid gap-2">
          {{ t('lifecycle.reason') }}
          <textarea v-model="reason" class="rounded border border-default p-2" required rows="3" />
        </label>
        <div class="flex flex-wrap gap-2">
          <UButton type="submit" :color="target === 'withdrawn' ? 'error' : 'primary'"
            :disabled="disabled || !valid">{{ t('lifecycle.action.' + target) }}</UButton>
          <UButton type="button" variant="ghost" @click="open = false">{{ t('lifecycle.cancel') }}</UButton>
        </div>
      </form>
    </template>
  </UModal>
</template>
