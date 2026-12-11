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
const savedPreview = ref<string>()
const previewRows = ref<Card[]>([])
const previewIndex = ref(0)
const previewDeckVersion = ref<number>()
const previewCover = ref<string | null>()
const savedFace = ref<InstanceType<typeof CardPreview>>()
const editorHeading = ref<HTMLElement>()
const previewHeading = ref<HTMLElement>()
const heading = ref<HTMLElement>()
let mounted = true
let opener: HTMLElement | null

const editableDeck = computed(() => list.value?.deck_status === 'draft' || list.value?.deck_status === 'published')
const editableRows = computed(() => list.value?.rows.filter(canEditCard) ?? [])
const busy = computed(() => loading.value || saving.value || props.disabled)
const frontImage = computed(() => frontChoice.value === undefined ? editor.value?.card?.front_asset_id : frontChoice.value)
const backImage = computed(() => backChoice.value === undefined ? editor.value?.card?.back_asset_id : backChoice.value)
const previewCard = computed(() => previewRows.value[previewIndex.value])
const publishingDeck = computed(() => savedPreview.value === 'deck' && list.value?.deck_status === 'draft')
const publishingCard = computed(() => savedPreview.value !== 'deck' && previewCard.value && canApproveCard(previewCard.value))
const incompleteTranslations = computed(() => previewRows.value.some(({ content }) =>
  !!content.back_text?.trim() !== !!content.back_text_en?.trim()))

function canEditCard(card: Card) {
  return card.status === 'draft' || card.status === 'active'
}

function canApproveCard(card: Card) {
  return list.value?.deck_status === 'published' && canEditCard(card)
    && (card.has_pending_revision || (card.status === 'draft' && card.has_current_revision))
}

function returnFocus() {
  const target = opener?.isConnected ? opener : heading.value
  void nextTick(() => target?.focus())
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
  if (savedPreview.value) closePreview()
  conflict.value = false
  clearFeedback()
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
  savedPreview.value = undefined
  editor.value = { card, version: card?.row_version ?? list.value.deck_version }
  kind.value = card?.kind ?? 'vocabulary'
  fields.value = cardForm(card?.content)
  frontChoice.value = undefined
  backChoice.value = undefined
  draftPreview.value = false
  clearFeedback()
  void nextTick(() => editorHeading.value?.focus())
}

function closeEditor() {
  editor.value = undefined
  clearFeedback()
  returnFocus()
}

async function openPreview(event: Event, cardId?: string) {
  if (busy.value) return
  opener = event.currentTarget as HTMLElement
  if (!await load() || !mounted || !list.value) return
  clearFeedback()
  previewRows.value = cardId
    ? list.value.rows.filter(card => card.id === cardId)
    : list.value.rows.filter(canEditCard)
  previewIndex.value = 0
  previewDeckVersion.value = list.value.deck_version
  previewCover.value = list.value.cover_asset_id
  savedPreview.value = cardId ?? 'deck'
  savedFace.value?.resetFace()
  void nextTick(() => previewHeading.value?.focus())
}

function changePreview(step: number) {
  previewIndex.value += step
  savedFace.value?.resetFace()
}

function closePreview() {
  savedPreview.value = undefined
  returnFocus()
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
        editor.value = undefined
        notice.value = 'saved'
      } else if (publishing) {
        if (action === 'admin_publish_deck') emit('deckStatus', 'published')
        notice.value = action === 'admin_publish_deck' ? 'deckPublished' : 'cardPublished'
        closePreview()
      } else if (changingStatus) {
        if (action === 'admin_set_deck_status') emit('deckStatus', payload.p_status as DeckStatus)
        notice.value = 'statusChanged'
        if (savedPreview.value) closePreview()
      } else {
        notice.value = 'moved'
      }
      await load()
    }
  } catch (failure) {
    if (!mounted) return
    if (failure instanceof ImageRequestError) {
      if (!handleAuth(failure.status)) imageError.value = failure.code
    } else {
      error.value = changingStatus ? 'statusError' : publishing ? 'publishError' : 'saveError'
    }
  } finally {
    if (mounted) {
      saving.value = false
      if (action === 'admin_save_card' && !editor.value) returnFocus()
    }
  }
}

function changeStatus(status: 'archived' | 'withdrawn' | 'draft', reason: string | null, card?: Card) {
  if (!list.value || busy.value || conflict.value || editor.value) return
  clearFeedback()
  const args = { p_status: status, p_reason: reason }
  if (card) {
    void mutate('admin_set_card_status', { ...args, p_card_id: card.id, p_expected_version: card.row_version })
  } else {
    const version = list.value.deck_version
    void mutate('admin_set_deck_status', { ...args, p_expected_version: version }, version)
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
  <section class="card-panel" aria-labelledby="cards-heading">
    <div class="actions">
      <h2 id="cards-heading" ref="heading" tabindex="-1">{{ t('cards.title') }}</h2>
      <div class="actions" v-if="list && !loadError">
        <ContentStatusMenu kind="deck" :status="list.deck_status" :disabled="busy || conflict || !!editor"
          @confirm="changeStatus" />
        <UButton type="button" variant="outline" :disabled="busy || !!editor" @click="openPreview($event)">
          {{ t(list.deck_status === 'draft' ? 'cards.reviewDeck' : 'cards.previewDeck') }}
        </UButton>
        <UButton v-if="editableDeck" type="button" :disabled="busy || conflict || !!editor" @click="openEditor($event)">
          {{ t('cards.add') }}
        </UButton>
      </div>
    </div>

    <p v-if="loading" role="status">{{ t('content.loading') }}</p>
    <p v-if="loadError" role="alert">{{ t('cards.loadError') }}</p>
    <p v-if="error" role="alert" id="card-error">
      {{ t('cards.' + error, errorField ? { limit: fieldLimit(errorField) } : {}) }}
    </p>
    <p v-if="notice" role="status">{{ t('cards.' + notice) }}</p>
    <UButton v-if="loadError || conflict" type="button" variant="outline" :disabled="busy" @click="reload">
      {{ t(loadError ? 'retry' : 'content.reload') }}
    </UButton>

    <form v-if="editor" class="section" @submit.prevent="save">
      <h3 ref="editorHeading" tabindex="-1">{{ t(editor.card ? 'cards.edit' : 'cards.add') }}</h3>
      <fieldset class="fields" :disabled="busy">
        <label>{{ t('cards.kind') }}
          <select v-model="kind" :disabled="editor.card?.has_current_revision">
            <option value="vocabulary">{{ t('cards.vocabulary') }}</option>
            <option value="general">{{ t('cards.general') }}</option>
          </select>
        </label>
        <label v-for="field in cardFields" :key="field">
          {{ t('cards.' + field) }}
          <textarea v-model="fields[field]" :rows="fieldLimit(field) === 500 ? 2 : 3"
            :lang="field.endsWith('_en') ? 'en' : ['back_text', 'example_translation', 'content_note'].includes(field) ? 'vi' : field !== 'front_text' || kind === 'vocabulary' ? 'ja' : undefined"
            :aria-invalid="errorField === field || undefined" :aria-describedby="errorField === field ? 'card-error' : undefined" />
        </label>
        <ImageField v-model="frontChoice" :saved="editor.card?.front_asset_id" :label="t('media.front')" @auth-error="handleAuth" />
        <ImageField v-model="backChoice" :saved="editor.card?.back_asset_id" :label="t('media.back')" @auth-error="handleAuth" />
      </fieldset>
      <p v-if="imageError" role="alert">{{ t('media.' + imageError) }}</p>
      <div class="actions">
        <UButton type="submit" :loading="saving" :disabled="busy || conflict || loadError || !editableDeck || error === 'editorConflict'">
          {{ t('cards.saveDraft') }}
        </UButton>
        <UButton type="button" variant="outline" :aria-expanded="draftPreview" aria-controls="draft-card-preview"
          @click="draftPreview = !draftPreview">{{ t(draftPreview ? 'cards.hidePreview' : 'cards.previewDraft') }}</UButton>
        <UButton type="button" variant="ghost" :disabled="saving" @click="closeEditor">{{ t('cards.closeEditor') }}</UButton>
      </div>
      <div v-show="draftPreview" id="draft-card-preview">
        <CardPreview v-if="draftPreview" :content="fields" :kind="kind"
          :front-image="frontImage" :back-image="backImage" @auth-error="handleAuth" />
      </div>
    </form>

    <section v-if="savedPreview && !loadError" class="section">
      <div class="actions">
        <h3 ref="previewHeading" tabindex="-1">{{ t(savedPreview === 'deck' ? 'cards.previewDeck' : 'cards.previewCard') }}</h3>
        <UButton type="button" variant="ghost" :disabled="saving" @click="closePreview">{{ t('cards.closePreview') }}</UButton>
      </div>
      <p v-if="publishingDeck && previewRows.length">{{ t('cards.publishSet', { count: previewRows.length }) }}</p>
      <p v-if="publishingCard">{{ t('cards.publishRevision') }}</p>
      <p v-if="(publishingDeck || publishingCard) && incompleteTranslations">{{ t('cards.incompleteTranslations') }}</p>
      <AdminImage v-if="publishingDeck && previewCover" :source="previewCover" :label="t('media.cover')" @auth-error="handleAuth" />
      <p v-if="!previewCard">{{ t('cards.emptyPreview') }}</p>
      <template v-else>
        <CardPreview ref="savedFace" :content="previewCard.content" :kind="previewCard.kind"
          :front-image="previewCard.front_asset_id" :back-image="previewCard.back_asset_id" @auth-error="handleAuth" />
        <div v-if="savedPreview === 'deck'" class="actions">
          <UButton type="button" variant="outline" :disabled="previewIndex === 0" @click="changePreview(-1)">
            {{ t('cards.previousCard') }}
          </UButton>
          <p role="status">{{ t('cards.position', { position: previewIndex + 1, count: previewRows.length }) }}</p>
          <UButton type="button" variant="outline" :disabled="previewIndex + 1 === previewRows.length" @click="changePreview(1)">
            {{ t('cards.nextCard') }}
          </UButton>
        </div>
      </template>
      <p v-if="imageError" role="alert">{{ t('media.' + imageError) }}</p>
      <UButton v-if="(publishingDeck || publishingCard) && previewCard" type="button"
        :loading="saving" :disabled="busy || conflict" @click="publish">
        {{ t(publishingDeck ? 'cards.publishDeck' : 'cards.publishCard') }}
      </UButton>
    </section>

    <template v-if="list && !loadError">
      <p v-if="!list.rows.length">{{ t('cards.empty') }}</p>
      <ol v-else class="card-list">
        <li v-for="(card, index) in list.rows" :key="card.id">
          <div class="card-summary">
            <strong :lang="card.kind === 'vocabulary' ? 'ja' : undefined">
              {{ card.content.front_text || t(card.front_asset_id ? 'cards.imageCard' : 'cards.emptyFront') }}
            </strong>
            <span v-if="card.content.reading" lang="ja">{{ card.content.reading }}</span>
            <span>{{ previewText(card.content, 'back_text', locale === 'en' ? 'en' : 'vi').text }}</span>
            <small>{{ t('cards.' + card.kind) }} · {{ t(card.status === 'active' ? 'cards.active' : 'content.statuses.' + card.status) }}</small>
          </div>
          <div class="actions">
            <ContentStatusMenu v-if="editableDeck" kind="card" :status="card.status" :position="index + 1"
              :disabled="busy || conflict || !!editor" @confirm="(status, reason) => changeStatus(status, reason, card)" />
            <UButton type="button" variant="outline"
              :aria-label="t(canApproveCard(card) ? 'cards.reviewCardAt' : 'cards.previewAt', { position: index + 1 })"
              :disabled="busy || !!editor" @click="openPreview($event, card.id)">
              {{ t(canApproveCard(card) ? 'cards.reviewCard' : 'cards.previewCard') }}
            </UButton>
            <template v-if="editableDeck && canEditCard(card)">
              <UButton type="button" variant="outline" :aria-label="t('cards.editAt', { position: index + 1 })"
                :disabled="busy || conflict || (!!editor && (editor.card?.id !== card.id || error !== 'editorConflict'))"
                @click="openEditor($event, card)">{{ t(error === 'editorConflict' && editor?.card?.id === card.id ? 'cards.openLatest' : 'cards.edit') }}</UButton>
              <UButton type="button" variant="ghost" :aria-label="t('cards.upAt', { position: index + 1 })"
                :disabled="busy || conflict || !!editor || editableRows[0]?.id === card.id"
                @click="move(card, -1)">{{ t('cards.up') }}</UButton>
              <UButton type="button" variant="ghost" :aria-label="t('cards.downAt', { position: index + 1 })"
                :disabled="busy || conflict || !!editor || editableRows.at(-1)?.id === card.id"
                @click="move(card, 1)">{{ t('cards.down') }}</UButton>
            </template>
          </div>
        </li>
      </ol>
    </template>
  </section>
</template>

<style scoped src="./card-manager.css"></style>
