<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import AdminImage from '../../components/AdminImage.vue'
import ImageField from '../../components/ImageField.vue'
import { ImageRequestError, uploadImage } from '../../lib/adminMedia.ts'
import type { ImageChoice } from '../../lib/adminMedia.ts'
import { supabase } from '../../lib/supabase.ts'
import CardPreview from './CardPreview.vue'
import ContentStatusMenu from './ContentStatusMenu.vue'
import { cardFields, cardForm, fieldLimit, previewText, validateCard } from '../../utils/cardContent.ts'
import type { Card, CardField, CardKind, CardList } from '../../utils/cardContent.ts'
import type { DeckStatus } from '../../utils/deckContent.ts'

const props = defineProps<{ deckId: string; disabled: boolean; metadataSaves: number }>()
const emit = defineEmits<{
  authError: [status: number]
  deckVersion: [before: number, after: number]
  deckStatus: [status: DeckStatus]
  focusFallback: []
}>()
const { t, locale } = useI18n()
const list = ref<CardList>()
const loading = ref(true)
const loadError = ref(false)
const saving = ref(false)
const conflict = ref(false)
const notice = ref('')
const error = ref('')
const imageError = ref('')
const frontChoice = ref<ImageChoice>()
const backChoice = ref<ImageChoice>()
const errorField = ref<CardField>()
const editor = ref<{ card?: Card; version: number }>()
const kind = ref<CardKind>('vocabulary')
const fields = ref(cardForm())
const draftPreview = ref(false)
const pairedFields = ['front_text', 'reading', 'example_text', 'example_reading']
const savedPreview = ref<string>()
const reviewing = ref(false)
const previewRows = ref<Card[]>([])
const previewIndex = ref(0)
const previewDeckVersion = ref<number>()
const previewCover = ref<string | null>()
const savedFace = ref<InstanceType<typeof CardPreview>>()
const heading = ref<HTMLElement>()
let mounted = true
let opener: HTMLElement | null
let deckPreview = false

const editableDeck = computed(() => list.value?.deck_status === 'draft' || list.value?.deck_status === 'published')
const editableRows = computed(() => list.value?.rows.filter(canEditCard) ?? [])
const latestEditableCard = computed(() => editableDeck.value
  ? editableRows.value.find(card => card.id === editor.value?.card?.id) : undefined)
const busy = computed(() => loading.value || saving.value || props.disabled)
const frontImage = computed(() => frontChoice.value === undefined ? editor.value?.card?.front_asset_id : frontChoice.value)
const backImage = computed(() => backChoice.value === undefined ? editor.value?.card?.back_asset_id : backChoice.value)
const previewCard = computed(() => previewRows.value[previewIndex.value])
const publishingDeck = computed(() => reviewing.value && savedPreview.value === 'deck' && list.value?.deck_status === 'draft')
const publishingCard = computed(() => reviewing.value && savedPreview.value !== 'deck' && previewCard.value && canApproveCard(previewCard.value))
const incompleteTranslations = computed(() => previewRows.value.some(({ content }) =>
  !!content.back_text?.trim() !== !!content.back_text_en?.trim()))
const errorMessage = computed(() => error.value ? t('cards.' + error.value, errorField.value ? { limit: fieldLimit(errorField.value) } : {}) : '')
const statusBlocked = computed(() => busy.value || loadError.value || conflict.value || !!editor.value)
const statusError = computed(() => errorMessage.value || t('cards.statusError'))

function canEditCard(card: Card) {
  return card.status === 'draft' || card.status === 'active'
}

function canApproveCard(card: Card) {
  return list.value?.deck_status === 'published' && canEditCard(card)
    && (card.has_pending_revision || (card.status === 'draft' && card.has_current_revision))
}

function returnFocus(event: Event) {
  event.preventDefault()
  if (editor.value || savedPreview.value) return
  const origin = opener
  void nextTick(() => {
    if (origin?.isConnected && !origin.matches(':disabled')) origin.focus()
    else if (deckPreview) emit('focusFallback')
    else heading.value?.focus()
  })
}

function clearFeedback() {
  imageError.value = ''
  error.value = ''
  errorField.value = undefined
  notice.value = ''
}

function handleAuth(status: number) {
  if (status !== 401 && status !== 403) return false
  emit('authError', status)
  return true
}

async function load() {
  loading.value = true
  loadError.value = false
  try {
    const result = await supabase.rpc('admin_list_cards', { p_deck_id: props.deckId })
    if (!mounted || handleAuth(result.status)) return false
    if (result.error) throw result.error
    list.value = result.data as CardList
    emit('deckStatus', list.value.deck_status)
    return true
  } catch {
    if (mounted) loadError.value = true
    return false
  } finally {
    if (mounted) loading.value = false
  }
}

onMounted(load)
onUnmounted(() => { mounted = false })
watch(() => props.metadataSaves, () => {
  if (!saving.value && !loading.value) void load()
})

async function reload() {
  if (busy.value) return
  if (!await load() || !list.value) return
  conflict.value = false
  clearFeedback()
  if (savedPreview.value) setPreview(savedPreview.value, previewCard.value?.id)
  if (!editor.value) return
  const card = editor.value.card
  if (!card) {
    editor.value.version = list.value.deck_version
  } else if (!list.value.rows.some(row => row.id === card.id && row.row_version === card.row_version)) {
    error.value = 'editorConflict'
  }
}

function openEditor(event: Event, card?: Card) {
  if (!list.value || busy.value) return
  opener = event.currentTarget as HTMLElement
  deckPreview = false
  setEditor(list.value.deck_version, card)
}

function setEditor(deckVersion: number, card?: Card) {
  savedPreview.value = undefined
  editor.value = { card, version: card?.row_version ?? deckVersion }
  kind.value = card?.kind ?? 'vocabulary'
  fields.value = cardForm(card?.content)
  frontChoice.value = undefined
  backChoice.value = undefined
  draftPreview.value = false
  clearFeedback()
}

function openLatestCard() {
  if (list.value && latestEditableCard.value) setEditor(list.value.deck_version, latestEditableCard.value)
}

function closeEditor() {
  if (saving.value) return
  editor.value = undefined
  if (!conflict.value) clearFeedback()
}

function setPreview(target: string, selectedId?: string) {
  if (!list.value) return
  previewRows.value = target === 'deck'
    ? list.value.rows.filter(canEditCard)
    : list.value.rows.filter(card => card.id === target)
  previewIndex.value = Math.max(0, previewRows.value.findIndex(card => card.id === selectedId))
  previewDeckVersion.value = list.value.deck_version
  previewCover.value = list.value.cover_asset_id
  savedFace.value?.resetFace()
}

async function openPreview(event: Event, cardId?: string, review = false) {
  if (busy.value) return
  opener = event.currentTarget as HTMLElement
  deckPreview = !cardId
  if (!await load() || !mounted || !list.value) return
  if (!conflict.value) clearFeedback()
  reviewing.value = review
  setPreview(cardId ?? 'deck')
  savedPreview.value = cardId ?? 'deck'
}

function changePreview(index: number) {
  previewIndex.value = index
  savedFace.value?.resetFace()
}

function closePreview() {
  if (saving.value) return
  savedPreview.value = undefined
  if (!conflict.value) clearFeedback()
}

async function mutate(
  action: 'admin_save_card' | 'admin_move_card' | 'admin_publish_deck' | 'admin_publish_card'
    | 'admin_set_deck_status' | 'admin_set_card_status',
  args: Record<string, unknown> | (() => Promise<Record<string, unknown>>),
  deckVersion?: number,
) {
  const publishing = action === 'admin_publish_deck' || action === 'admin_publish_card'
  const changingStatus = action === 'admin_set_deck_status' || action === 'admin_set_card_status'
  saving.value = true
  try {
    const payload = typeof args === 'function' ? await args() : args
    if (!mounted) return
    const result = await supabase.rpc(action, { p_deck_id: props.deckId, ...payload })
    if (!mounted || handleAuth(result.status)) return
    if (result.status === 409) {
      conflict.value = true
      error.value = 'conflict'
    } else if (result.error?.message === 'Image is unavailable') {
      imageError.value = 'unavailableImage'
    } else if (result.error) {
      const field = result.error.details as CardField
      if (result.status === 400 && cardFields.includes(field)) {
        errorField.value = field
        error.value = result.error.message
      } else {
        error.value = result.status === 404 ? 'missing' : changingStatus ? 'statusError' : publishing
          ? (result.status === 400 ? 'invalidPublication' : 'publishError')
          : (result.status === 400 ? 'invalid' : 'saveError')
      }
    } else {
      if (deckVersion !== undefined) emit('deckVersion', deckVersion, deckVersion + 1)
      if (action === 'admin_save_card') {
        notice.value = 'saved'
      } else if (publishing) {
        if (action === 'admin_publish_deck') emit('deckStatus', 'published')
        notice.value = action === 'admin_publish_deck' ? 'deckPublished' : 'cardPublished'
      } else if (changingStatus) {
        if (action === 'admin_set_deck_status') emit('deckStatus', payload.p_status as DeckStatus)
        notice.value = 'statusChanged'
      } else {
        notice.value = 'moved'
      }
      await load()
      if (action === 'admin_save_card') editor.value = undefined
      if (publishing) savedPreview.value = undefined
      return true
    }
  } catch (failure) {
    if (!mounted) return
    if (failure instanceof ImageRequestError) {
      if (!handleAuth(failure.status)) imageError.value = failure.code
    } else {
      error.value = changingStatus ? 'statusError' : publishing ? 'publishError' : 'saveError'
    }
  } finally {
    if (mounted) saving.value = false
  }
  return false
}

async function changeStatus(status: 'archived' | 'withdrawn' | 'draft', reason: string | null, card?: Card) {
  if (!list.value || statusBlocked.value) return false
  clearFeedback()
  const args = { p_status: status, p_reason: reason }
  if (card) {
    return !!await mutate('admin_set_card_status', { ...args, p_card_id: card.id, p_expected_version: card.row_version })
  } else {
    const version = list.value.deck_version
    return !!await mutate('admin_set_deck_status', { ...args, p_expected_version: version }, version)
  }
}

function save() {
  if (!editor.value || !editableDeck.value || busy.value || conflict.value || error.value === 'editorConflict') return
  clearFeedback()
  const { card, version } = editor.value
  const validation = validateCard(fields.value, kind.value, { front: !!frontImage.value, back: !!backImage.value })
  if (validation) {
    error.value = validation.message
    errorField.value = validation.field
    return
  }
  void mutate('admin_save_card', async () => {
    const front = await uploadImage(frontChoice.value)
    const back = await uploadImage(backChoice.value)
    return {
      p_card_id: card?.id ?? null,
      p_expected_version: version,
      p_kind: kind.value,
      p_content: { ...fields.value, front_asset_id: front, back_asset_id: back },
    }
  }, card ? undefined : version)
}

function move(card: Card, direction: number) {
  if (!list.value || !editableDeck.value || busy.value || conflict.value || editor.value) return
  clearFeedback()
  savedPreview.value = undefined
  const version = list.value.deck_version
  void mutate('admin_move_card', {
    p_card_id: card.id, p_direction: direction, p_expected_version: version,
  }, version)
}

function publish() {
  if (busy.value || conflict.value || editor.value) return
  clearFeedback()
  const version = previewDeckVersion.value
  if (publishingDeck.value && version !== undefined && previewRows.value.length) {
    void mutate('admin_publish_deck', {
      p_expected_version: version,
      p_cards: previewRows.value.map(({ id, row_version }) => ({ id, row_version })),
    }, version)
  } else if (publishingCard.value && previewCard.value) {
    const { id, row_version } = previewCard.value
    void mutate('admin_publish_card', { p_card_id: id, p_expected_version: row_version })
  }
}
</script>

<template>
  <slot name="summary" :busy="busy" :status-blocked="statusBlocked" :status-error="statusError"
    :open-preview="openPreview" :change-status="changeStatus" />
  <section class="card-panel" aria-labelledby="cards-heading">
    <div class="panel-head actions">
      <h2 id="cards-heading" ref="heading" tabindex="-1">{{ t('cards.title') }}</h2>
      <UButton v-if="editableDeck && !loadError" type="button" class="button-primary"
        :disabled="statusBlocked" @click="openEditor($event)">
        <span aria-hidden="true">＋</span>{{ t('cards.add') }}
      </UButton>
    </div>

    <div v-if="loading || loadError || error || notice || conflict" class="panel-feedback">
      <p v-if="loading" role="status">{{ t('content.loading') }}</p>
      <p v-if="loadError" role="alert">{{ t('cards.loadError') }}</p>
      <p v-if="error && !editor && !savedPreview" role="alert">{{ errorMessage }}</p>
      <p v-if="notice" role="status">{{ t('cards.' + notice) }}</p>
      <UButton v-if="loadError || conflict" type="button" variant="outline" :disabled="busy" @click="reload">
        {{ t(loadError ? 'retry' : 'content.reload') }}
      </UButton>
    </div>

    <template v-if="list && !loadError">
      <p v-if="!list.rows.length" class="panel-feedback">{{ t('cards.empty') }}</p>
      <div v-else class="table-scroll" tabindex="0" role="region" aria-labelledby="cards-heading">
        <table>
          <thead>
            <tr>
              <th scope="col">{{ t('cards.front_text') }}</th>
              <th scope="col">{{ t('cards.answer') }}</th>
              <th scope="col">{{ t('content.status') }}</th>
              <th scope="col">{{ t('cards.order') }}</th>
              <th scope="col">{{ t('content.actions') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(card, index) in list.rows" :key="card.id">
              <th scope="row">
                <div class="card-summary">
                  <div class="card-thumb" aria-hidden="true">
                    <AdminImage :source="card.front_asset_id" label="" @auth-error="handleAuth">
                      <template #fallback>{{ index + 1 }}</template>
                    </AdminImage>
                  </div>
                  <div>
                    <strong :lang="card.kind === 'vocabulary' && card.content.front_text ? 'ja' : undefined">
                      {{ card.content.front_text || t(card.front_asset_id ? 'cards.imageCard' : 'cards.emptyFront') }}
                    </strong>
                    <small v-if="card.content.reading" lang="ja">{{ card.content.reading }}</small>
                  </div>
                </div>
              </th>
              <td class="card-answer">{{ previewText(card.content, 'back_text', locale === 'en' ? 'en' : 'vi').text }}</td>
              <td>
                <UBadge color="neutral" variant="soft" class="status-badge" :class="card.status">
                  {{ t(card.status === 'active' ? 'cards.active' : 'content.statuses.' + card.status) }}
                </UBadge>
              </td>
              <td>
                <div class="row-actions">
                  <UButton type="button" color="neutral" variant="outline" class="button-row move-button" :aria-label="t('cards.upAt', { position: index + 1 })"
                    :disabled="statusBlocked || !editableDeck || !canEditCard(card) || editableRows[0]?.id === card.id"
                    @click="move(card, -1)">↑</UButton>
                  <UButton type="button" color="neutral" variant="outline" class="button-row move-button" :aria-label="t('cards.downAt', { position: index + 1 })"
                    :disabled="statusBlocked || !editableDeck || !canEditCard(card) || editableRows.at(-1)?.id === card.id"
                    @click="move(card, 1)">↓</UButton>
                </div>
              </td>
              <td>
                <div class="row-actions">
                  <UButton type="button" color="neutral" variant="outline" class="button-row" :aria-label="t('cards.previewAt', { position: index + 1 })"
                    :disabled="busy" @click="openPreview($event, card.id)">{{ t('cards.previewRow') }}</UButton>
                  <UButton v-if="editableDeck && canEditCard(card)" type="button" color="neutral" variant="outline" class="button-row"
                    :aria-label="t('cards.editAt', { position: index + 1 })" :disabled="statusBlocked"
                    @click="openEditor($event, card)">{{ t('cards.editRow') }}</UButton>
                  <UButton v-if="canApproveCard(card)" type="button" color="neutral" variant="outline" class="button-row"
                    :aria-label="t('cards.reviewCardAt', { position: index + 1 })" :disabled="statusBlocked"
                    @click="openPreview($event, card.id, true)">{{ t('cards.reviewRow') }}</UButton>
                  <ContentStatusMenu v-if="editableDeck" kind="card" :status="card.status" :position="index + 1"
                    :disabled="statusBlocked" :error="statusError" :commit="(status, reason) => changeStatus(status, reason, card)"
                    @focus-fallback="heading?.focus()" />
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </section>

  <UModal :open="!!editor" :title="t(editor?.card ? 'cards.edit' : 'cards.add')" :dismissible="!saving"
    :close="!saving && { 'aria-label': t('close') }" :ui="{ overlay: 'admin-dialog-overlay' }"
    :content="{ onCloseAutoFocus: returnFocus }" class="admin-dialog" @update:open="open => { if (!open) closeEditor() }">
    <template #body>
      <form v-if="editor" class="dialog-section" @submit.prevent="save">
        <fieldset class="fields" :disabled="busy">
          <label class="full">{{ t('cards.kind') }}
            <select v-model="kind" class="admin-input" :disabled="editor.card?.has_current_revision">
              <option value="vocabulary">{{ t('cards.vocabulary') }}</option>
              <option value="general">{{ t('cards.general') }}</option>
            </select>
          </label>
          <label v-for="field in cardFields" :key="field" :class="{ full: !pairedFields.includes(field) }">
            {{ t('cards.' + field) }}
            <UTextarea v-model="fields[field]" :name="field" :rows="pairedFields.includes(field) ? 1 : 2"
              :ui="{ base: pairedFields.includes(field) ? 'admin-input compact-textarea' : 'admin-input' }"
              :lang="field.endsWith('_en') ? 'en' : ['back_text', 'example_translation', 'content_note'].includes(field) ? 'vi' : field !== 'front_text' || kind === 'vocabulary' ? 'ja' : undefined"
              :aria-invalid="errorField === field || undefined" :aria-describedby="errorField === field ? 'card-error' : undefined" />
          </label>
          <ImageField v-model="frontChoice" class="full" :saved="editor.card?.front_asset_id" :label="t('media.front')" @auth-error="handleAuth" />
          <ImageField v-model="backChoice" class="full" :saved="editor.card?.back_asset_id" :label="t('media.back')" @auth-error="handleAuth" />
        </fieldset>
        <div>
          <UButton type="button" color="neutral" variant="soft" class="button-soft" :aria-expanded="draftPreview"
            aria-controls="draft-card-preview" @click="draftPreview = !draftPreview">
            {{ t(draftPreview ? 'cards.hidePreview' : 'cards.previewDraft') }}
          </UButton>
        </div>
        <div v-show="draftPreview" id="draft-card-preview">
          <CardPreview v-if="draftPreview" :content="fields" :kind="kind"
            :front-image="frontImage" :back-image="backImage" @auth-error="handleAuth" />
        </div>
        <p v-if="error" id="card-error" class="form-error" role="alert">{{ errorMessage }}</p>
        <p v-if="imageError" class="form-error" role="alert">{{ t('media.' + imageError) }}</p>
        <p v-if="loadError" class="form-error" role="alert">{{ t('cards.loadError') }}</p>
        <div class="admin-dialog-actions">
          <UButton v-if="conflict || loadError" type="button" variant="outline" :disabled="busy" @click="reload">
            {{ t(loadError ? 'retry' : 'content.reload') }}
          </UButton>
          <UButton v-if="error === 'editorConflict' && latestEditableCard"
            type="button" variant="outline" :disabled="busy" @click="openLatestCard">{{ t('cards.openLatest') }}</UButton>
          <UButton type="button" color="neutral" variant="outline" class="button-outline" :disabled="saving" @click="closeEditor">{{ t('lifecycle.cancel') }}</UButton>
          <UButton type="submit" class="button-primary" :loading="saving"
            :disabled="busy || conflict || loadError || !editableDeck || error === 'editorConflict'">
            {{ t('cards.saveDraft') }}
          </UButton>
        </div>
      </form>
    </template>
  </UModal>

  <UModal :open="!!savedPreview"
    :title="t(savedPreview === 'deck' ? (reviewing ? 'cards.publishDeckAction' : 'cards.previewDeck') : (reviewing ? 'cards.reviewCard' : 'cards.previewCard'))"
    :dismissible="!saving" :close="!saving && { 'aria-label': t('close') }" :content="{ onCloseAutoFocus: returnFocus }"
    :ui="{ overlay: 'admin-dialog-overlay' }"
    class="admin-dialog" @update:open="open => { if (!open) closePreview() }">
    <template #body>
      <div class="dialog-section">
        <p v-if="publishingDeck && previewRows.length">{{ t('cards.publishSet', { count: previewRows.length }) }}</p>
        <p v-if="publishingCard">{{ t('cards.publishRevision') }}</p>
        <p v-if="(publishingDeck || publishingCard) && incompleteTranslations">{{ t('cards.incompleteTranslations') }}</p>
        <div v-if="savedPreview === 'deck' && previewCover" class="preview-cover">
          <AdminImage :source="previewCover" :label="t('media.cover')" @auth-error="handleAuth" />
        </div>
        <p v-if="!previewCard">{{ t('cards.emptyPreview') }}</p>
        <template v-else>
          <label v-if="savedPreview === 'deck' && previewRows.length > 1">
            {{ t('cards.choosePreview') }}
            <select class="admin-input" :value="previewIndex" :disabled="busy" @change="changePreview(Number(($event.target as HTMLSelectElement).value))">
              <option v-for="(card, index) in previewRows" :key="card.id" :value="index">
                {{ index + 1 }}. {{ card.content.front_text || t(card.front_asset_id ? 'cards.imageCard' : 'cards.emptyFront') }} · {{ t(card.status === 'active' ? 'cards.active' : 'content.statuses.' + card.status) }}
              </option>
            </select>
          </label>
          <CardPreview ref="savedFace" :content="previewCard.content" :kind="previewCard.kind"
            :front-image="previewCard.front_asset_id" :back-image="previewCard.back_asset_id" @auth-error="handleAuth" />
        </template>
        <p v-if="error" class="form-error" role="alert">{{ errorMessage }}</p>
        <p v-if="imageError" class="form-error" role="alert">{{ t('media.' + imageError) }}</p>
        <p v-if="loadError" class="form-error" role="alert">{{ t('cards.loadError') }}</p>
        <div class="admin-dialog-actions">
          <UButton v-if="loadError || conflict" type="button" variant="outline" :disabled="busy" @click="reload">
            {{ t(loadError ? 'retry' : 'content.reload') }}
          </UButton>
          <UButton type="button" color="neutral" variant="outline" class="button-outline" :disabled="saving" @click="closePreview">
            {{ t(reviewing ? 'lifecycle.cancel' : 'cards.closePreview') }}
          </UButton>
          <UButton v-if="(publishingDeck || publishingCard) && previewCard" type="button" class="button-primary"
            :loading="saving" :disabled="busy || conflict || loadError" @click="publish">
            {{ t(publishingDeck ? 'cards.publishDeck' : 'cards.publishCard') }}
          </UButton>
        </div>
      </div>
    </template>
  </UModal>
</template>

<style scoped src="./card-manager.css"></style>
