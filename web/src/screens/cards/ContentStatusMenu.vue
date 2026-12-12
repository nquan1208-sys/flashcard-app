<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Card } from '../../utils/cardContent.ts'
import type { DeckStatus } from '../../utils/deckContent.ts'

type Target = 'archived' | 'withdrawn' | 'draft'

const props = defineProps<{
  kind: 'deck' | 'card'
  status: DeckStatus | Card['status']
  disabled: boolean
  position?: number
  error: string
  commit: (status: Target, reason: string | null) => Promise<boolean>
}>()
const emit = defineEmits<{ focusFallback: [] }>()
const { t } = useI18n()
const open = ref(false)
const target = ref<Target>('archived')
const reason = ref('')
const pending = ref(false)
const failed = ref(false)
const menuTrigger = ref<{ $el: HTMLElement }>()
let opener: HTMLElement | undefined
const trimmedReason = computed(() => reason.value.trim())
const valid = computed(() => target.value !== 'withdrawn'
  || (trimmedReason.value.length > 0 && [...trimmedReason.value].length <= 500))
const targets = computed(() => {
  const statuses: Target[] = []
  if (['draft', 'published', 'active'].includes(props.status)) statuses.push('archived')
  if (['published', 'active', 'archived'].includes(props.status)) statuses.push('withdrawn')
  if (['archived', 'withdrawn'].includes(props.status)) {
    if (props.kind === 'deck') statuses.unshift('draft')
    else statuses.push('draft')
  }
  return statuses
})
const items = computed(() => targets.value.map(status => ({
  label: t('lifecycle.action.' + status),
  onSelect: () => start(status, menuTrigger.value?.$el),
})))

function start(status: Target, trigger?: HTMLElement) {
  opener = trigger
  target.value = status
  reason.value = ''
  failed.value = false
  open.value = true
}

function restoreFocus(event: Event) {
  event.preventDefault()
  const origin = opener
  void nextTick(() => {
    if (origin?.isConnected && !origin.matches(':disabled')) origin.focus()
    else emit('focusFallback')
  })
}

function dismiss(value: boolean) {
  if (!value && !pending.value) open.value = false
}

async function confirm() {
  if (!valid.value || props.disabled || pending.value) return
  pending.value = true
  failed.value = false
  try {
    if (await props.commit(target.value, target.value === 'withdrawn' ? trimmedReason.value : null)) open.value = false
    else failed.value = true
  } finally {
    pending.value = false
  }
}
</script>

<template>
  <template v-if="kind === 'deck'">
    <UButton v-for="status in targets" :key="status" type="button"
      :color="status === 'withdrawn' ? 'error' : 'neutral'" variant="outline" :disabled="disabled"
      class="button-outline" :class="{ 'button-danger': status === 'withdrawn' }"
      @click="start(status, $event.currentTarget as HTMLElement)">
      {{ t('lifecycle.deckAction.' + status) }}
    </UButton>
  </template>
  <UDropdownMenu v-else :items="items">
    <UButton ref="menuTrigger" type="button" color="neutral" variant="outline" class="button-row" :disabled="disabled"
      :aria-label="t('lifecycle.cardAt', { position })">
      {{ t('lifecycle.card') }}
    </UButton>
  </UDropdownMenu>
  <UModal :open="open" class="admin-dialog" :title="t('lifecycle.action.' + target)"
    :description="t('lifecycle.impact.' + kind + '.' + target)" :dismissible="!pending"
    :close="!pending && { 'aria-label': t('close') }" :ui="{ overlay: 'admin-dialog-overlay' }"
    :content="{ onCloseAutoFocus: restoreFocus }" @update:open="dismiss">
    <template #body>
      <form class="grid gap-4" @submit.prevent="confirm">
        <label v-if="target === 'withdrawn'" class="grid gap-2">
          {{ t('lifecycle.reason') }}
          <UTextarea v-model="reason" class="w-full" :ui="{ base: 'admin-input' }" required :rows="3" :disabled="pending" />
        </label>
        <p v-if="failed" class="form-error" role="alert">{{ error }}</p>
        <div class="admin-dialog-actions">
          <UButton type="button" color="neutral" variant="outline" class="button-outline" :disabled="pending" @click="dismiss(false)">
            {{ t('lifecycle.cancel') }}
          </UButton>
          <UButton type="submit" :color="target === 'withdrawn' ? 'error' : 'primary'"
            :class="target === 'withdrawn' ? 'button-outline button-danger' : 'button-primary'"
            :loading="pending" :disabled="disabled || !valid">{{ t('lifecycle.action.' + target) }}</UButton>
        </div>
      </form>
    </template>
  </UModal>
</template>
